import { basename, join, resolve } from "node:path";
import { createDemoWorkspace } from "./demo.js";
import { discoverFiles, extractMcpServers } from "./discovery.js";
import { analyzeDriftAndHygiene } from "./drift.js";
import { applySafeFixes, writeGitHubActionWorkflow } from "./fix.js";
import { buildLockfile, DEFAULT_LOCKFILE_NAME, verifyAgainstLockfile, writeLockfile } from "./lockfile.js";
import { probeMcpServers } from "./probe.js";
import { renderHtml } from "./reporters/html.js";
import { renderMarkdown } from "./reporters/markdown.js";
import { renderSarif } from "./reporters/sarif.js";
import { renderSvgBadge, renderSvgCard } from "./reporters/svg.js";
import { renderTerminal } from "./reporters/terminal.js";
import { computeCostEstimate, computeHealthScore } from "./score.js";
import { scanSecurity } from "./security.js";
import type { DiscoveredFile, Finding, McpServerInfo, ScanOptions, ScanReport, TokenSourceItem } from "./types.js";

export const VERSION = "0.1.0";

export async function runScanInternal(options: ScanOptions): Promise<{
  report: ScanReport;
  files: DiscoveredFile[];
  servers: McpServerInfo[];
  cleanup?: () => void;
}> {
  const start = performance.now();
  let targetDir = resolve(options.targetDir);
  let includeGlobal = options.includeGlobal ?? true;
  let cleanup: (() => void) | undefined;

  if (options.demoMode) {
    const demo = createDemoWorkspace();
    targetDir = demo.dir;
    includeGlobal = false;
    cleanup = demo.cleanup;
  }

  const files = discoverFiles(targetDir, {
    includeGlobal,
    maxWalkDepth: options.maxWalkDepth ?? 3,
  });

  const servers = extractMcpServers(files);

  if (options.probe && !options.demoMode) {
    await probeMcpServers(servers, options.probeTimeoutMs ?? 8000);
  }

  const secFindings = scanSecurity(files, servers);
  const hygiene = analyzeDriftAndHygiene(targetDir, files, servers);

  const lockPath = resolve(targetDir, options.lockfilePath ?? DEFAULT_LOCKFILE_NAME);
  const lockCheck = verifyAgainstLockfile(lockPath, files, servers);

  const findings: Finding[] = [...secFindings, ...hygiene.findings, ...lockCheck.findings];

  // Build unified token breakdown items
  const serverNameCounts = new Map<string, number>();
  for (const s of servers) {
    if (s.disabled || s.alwaysOnTokens <= 0) continue;
    const key = s.name.toLowerCase();
    serverNameCounts.set(key, (serverNameCounts.get(key) ?? 0) + 1);
  }
  const tokenSources: TokenSourceItem[] = [];
  for (const s of servers) {
    if (s.disabled || s.alwaysOnTokens <= 0) continue;
    const isDupName = (serverNameCounts.get(s.name.toLowerCase()) ?? 0) > 1;
    tokenSources.push({
      id: `mcp:${s.id}`,
      kind: "mcp",
      label: isDupName ? `mcp:${s.name} (${s.agent})` : `mcp:${s.name}`,
      agent: s.agent,
      scope: s.scope,
      file: s.displaySource,
      tokens: s.alwaysOnTokens,
      alwaysOn: true,
      bytes: s.schemaBytes,
      estimated: s.probeStatus !== "probed",
      detail: s.estimateBasis ?? `${s.toolCount} tools`,
    });
  }

  for (const f of files) {
    if (f.alwaysOnTokens > 0) {
      tokenSources.push({
        id: `file:${f.displayPath}`,
        kind: f.role === "skill" ? "skill-frontmatter" : f.role === "subagent" ? "subagent" : f.role === "rule" ? "rule" : "instruction",
        label: f.displayPath,
        agent: f.agent,
        scope: f.scope,
        file: f.displayPath,
        tokens: f.alwaysOnTokens,
        alwaysOn: true,
        bytes: f.bytes,
        estimated: false,
        detail: f.role === "skill" ? `frontmatter index (${f.onDemandTokens} tok body on-demand)` : `${f.lines} lines · always loaded`,
      });
    } else if (f.onDemandTokens > 0 && f.role === "skill") {
      tokenSources.push({
        id: `ondemand:${f.displayPath}`,
        kind: "skill-body",
        label: f.displayPath,
        agent: f.agent,
        scope: f.scope,
        file: f.displayPath,
        tokens: f.onDemandTokens,
        alwaysOn: false,
        bytes: f.bytes,
        estimated: false,
        detail: `on-demand skill body`,
      });
    }
  }
  tokenSources.sort((a, b) => b.tokens - a.tokens);

  const cost = computeCostEstimate(files, servers, hygiene.duplicates, {
    modelId: options.modelId,
    turnsPerDay: options.turnsPerDay ?? 40,
    workDaysPerMonth: options.workDaysPerMonth ?? 22,
    readSessions: options.readSessions ?? false,
  });

  const score = computeHealthScore(findings, cost, lockCheck.driftedServers);
  const agentsDetected = [...new Set([...files.map((f) => f.agent), ...servers.map((s) => s.agent)])].sort();

  const summary = {
    totalFiles: files.length,
    totalMcpServers: servers.length,
    activeMcpServers: servers.filter((s) => !s.disabled).length,
    totalEstimatedTools: servers.filter((s) => !s.disabled).reduce((sum, s) => sum + s.toolCount, 0),
    criticalCount: findings.filter((f) => f.severity === "critical").length,
    highCount: findings.filter((f) => f.severity === "high").length,
    mediumCount: findings.filter((f) => f.severity === "medium").length,
    lowCount: findings.filter((f) => f.severity === "low").length,
    infoCount: findings.filter((f) => f.severity === "info").length,
    secretCount: findings.filter((f) => f.category === "secret").length,
    injectionCount: findings.filter((f) => f.category === "injection" || f.category === "exfiltration").length,
    unicodeCount: findings.filter((f) => f.category === "unicode").length,
    driftCount: findings.filter((f) => f.category === "drift" || f.category === "dead-path" || f.category === "duplication").length,
    rugPullCount: findings.filter((f) => f.category === "rug-pull").length,
  };

  const report: ScanReport = {
    tool: "ctxpulse",
    version: VERSION,
    generatedAt: new Date().toISOString(),
    targetDir: options.demoMode ? "demo://acme-commerce-web" : targetDir,
    targetLabel: options.demoMode ? "acme-commerce-web" : basename(targetDir) || targetDir,
    demoMode: Boolean(options.demoMode),
    includeGlobal,
    probed: Boolean(options.probe && !options.demoMode),
    durationMs: Math.max(1, Math.round(performance.now() - start)),
    agentsDetected,
    files: files.map(({ content: _omit, ...meta }) => meta),
    mcpServers: servers,
    findings,
    duplicates: hygiene.duplicates,
    conflicts: hygiene.conflicts,
    toolOverlaps: hygiene.toolOverlaps,
    tokenSources,
    cost,
    score,
    summary,
    lockfileStatus: lockCheck.present
      ? {
          path: join(options.demoMode ? "acme-commerce-web" : targetDir, options.lockfilePath ?? DEFAULT_LOCKFILE_NAME),
          present: true,
          verifiedServers: lockCheck.verifiedServers,
          driftedServers: lockCheck.driftedServers,
          unpinnedServers: lockCheck.unpinnedServers,
          missingServers: lockCheck.missingServers,
        }
      : undefined,
  };

  return { report, files, servers, cleanup };
}

export async function scan(options: ScanOptions): Promise<ScanReport> {
  const { report, cleanup } = await runScanInternal(options);
  cleanup?.();
  return report;
}

export {
  applySafeFixes,
  buildLockfile,
  DEFAULT_LOCKFILE_NAME,
  renderHtml,
  renderMarkdown,
  renderSarif,
  renderSvgBadge,
  renderSvgCard,
  renderTerminal,
  verifyAgainstLockfile,
  writeGitHubActionWorkflow,
  writeLockfile,
};
export type * from "./types.js";
