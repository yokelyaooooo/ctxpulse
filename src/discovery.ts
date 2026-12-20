import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, relative, resolve } from "node:path";
import { estimateMcpServerTokens } from "./catalog.js";
import { parseFrontmatter, parseJsonc, parseToml } from "./parsers.js";
import { canonicalJson, countLines, estimateTokens, sha256 } from "./tokens.js";
import type { AgentId, DiscoveredFile, FileRole, McpServerInfo, McpTransport, ScopeKind } from "./types.js";

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "out",
  ".next",
  ".nuxt",
  "__pycache__",
  ".venv",
  "venv",
  "target",
  "vendor",
  ".cache",
  "coverage",
  ".ctxpulse-backup",
]);

const MAX_FILE_BYTES = 512 * 1024; // 512 KB cap to keep scans instant and safe

interface RawFileCandidate {
  path: string;
  agent: AgentId;
  scope: ScopeKind;
  role: FileRole;
  alwaysOn: boolean;
}

function toPosix(p: string): string {
  return p.replace(/\\/g, "/");
}

function displayHomePath(fullPath: string): string {
  const home = homedir();
  const normFull = resolve(fullPath);
  const normHome = resolve(home);
  if (normFull.toLowerCase().startsWith(normHome.toLowerCase())) {
    return `~${toPosix(normFull.slice(normHome.length))}`;
  }
  return toPosix(normFull);
}

function safeReadText(filePath: string): string | null {
  try {
    const st = statSync(filePath);
    if (!st.isFile() || st.size > MAX_FILE_BYTES) return null;
    return readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

function walkFiles(dir: string, maxDepth: number, filter: (fullPath: string, name: string) => boolean): string[] {
  const results: string[] = [];
  if (!existsSync(dir)) return results;

  const visit = (cur: string, depth: number) => {
    if (depth > maxDepth) return;
    let entries;
    try {
      entries = readdirSync(cur, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(cur, entry.name);
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) {
          visit(full, depth + 1);
        }
      } else if (entry.isFile()) {
        if (filter(full, entry.name)) {
          results.push(full);
        }
      }
    }
  };

  visit(dir, 0);
  return results;
}

function inferAlwaysOnFromRule(filePath: string, frontmatter: Record<string, unknown>, defaultAlwaysOn: boolean): boolean {
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".mdc") || lower.includes("cursor/rules") || lower.includes("cursor\\rules")) {
    if (typeof frontmatter.alwaysApply === "boolean") return frontmatter.alwaysApply;
    if (frontmatter.globs && String(frontmatter.globs).trim().length > 0) return false;
    return true;
  }
  if (lower.endsWith(".instructions.md")) {
    const applyTo = String(frontmatter.applyTo ?? "").trim();
    if (!applyTo || applyTo === "**" || applyTo === "**/*") return true;
    return false;
  }
  if (frontmatter.alwaysApply === false) return false;
  if (frontmatter.alwaysApply === true) return true;
  return defaultAlwaysOn;
}

function buildDiscoveredFile(candidate: RawFileCandidate, targetDir: string): DiscoveredFile | null {
  const content = safeReadText(candidate.path);
  if (content === null) return null;

  const bytes = Buffer.byteLength(content, "utf8");
  const lines = countLines(content);
  const hash = sha256(content);
  const fullTokens = estimateTokens(content);

  let frontmatter: Record<string, unknown> | undefined;
  let alwaysOn = candidate.alwaysOn;
  let alwaysOnTokens = 0;
  let onDemandTokens = 0;

  if (candidate.role === "skill") {
    const parsed = parseFrontmatter(content);
    frontmatter = parsed.data;
    // Skills inject frontmatter name + description into the always-on tool/skill index;
    // full SKILL.md body loads on-demand.
    const fmSummary = [parsed.data.name, parsed.data.description].filter(Boolean).join(": ");
    alwaysOnTokens = fmSummary ? Math.max(12, estimateTokens(fmSummary) + 8) : 16;
    onDemandTokens = Math.max(0, fullTokens - alwaysOnTokens);
    alwaysOn = false;
  } else if (candidate.role === "rule" || candidate.role === "instruction") {
    const parsed = parseFrontmatter(content);
    frontmatter = Object.keys(parsed.data).length > 0 ? parsed.data : undefined;
    alwaysOn = inferAlwaysOnFromRule(candidate.path, parsed.data, candidate.alwaysOn);
    alwaysOnTokens = alwaysOn ? fullTokens : 0;
    onDemandTokens = alwaysOn ? 0 : fullTokens;
  } else if (candidate.role === "command" || candidate.role === "subagent") {
    const parsed = parseFrontmatter(content);
    frontmatter = Object.keys(parsed.data).length > 0 ? parsed.data : undefined;
    const fmDesc = String(parsed.data.description ?? "");
    alwaysOnTokens = candidate.role === "subagent" && fmDesc ? estimateTokens(fmDesc) + 6 : 0;
    onDemandTokens = Math.max(0, fullTokens - alwaysOnTokens);
    alwaysOn = false;
  } else {
    // mcp-config & settings are parsed separately for schema token tax
    alwaysOnTokens = 0;
    onDemandTokens = 0;
    alwaysOn = false;
  }

  const rel = candidate.scope === "project" ? toPosix(relative(targetDir, candidate.path)) : displayHomePath(candidate.path);
  const displayPath = candidate.scope === "project" ? rel : displayHomePath(candidate.path);

  return {
    path: resolve(candidate.path),
    relativePath: rel,
    displayPath,
    agent: candidate.agent,
    scope: candidate.scope,
    role: candidate.role,
    alwaysOn,
    bytes,
    lines,
    tokens: fullTokens,
    alwaysOnTokens,
    onDemandTokens,
    sha256: hash,
    frontmatter,
    content,
  };
}

function addIfExists(map: Map<string, RawFileCandidate>, candidate: RawFileCandidate): void {
  const full = resolve(candidate.path);
  if (existsSync(full) && !map.has(full)) {
    try {
      if (statSync(full).isFile()) {
        map.set(full, { ...candidate, path: full });
      }
    } catch {
      // ignore inaccessible files
    }
  }
}

export function discoverFiles(
  targetDir: string,
  options: { includeGlobal: boolean; maxWalkDepth: number },
): DiscoveredFile[] {
  const root = resolve(targetDir);
  const map = new Map<string, RawFileCandidate>();

  // 1. Direct well-known project root files
  const directProjectFiles: Array<[string, AgentId, FileRole, boolean]> = [
    ["CLAUDE.md", "claude-code", "instruction", true],
    ["CLAUDE.local.md", "claude-code", "instruction", true],
    [".claude/CLAUDE.md", "claude-code", "instruction", true],
    [".claude/settings.json", "claude-code", "settings", false],
    [".claude/settings.local.json", "claude-code", "settings", false],
    [".mcp.json", "claude-code", "mcp-config", false],
    ["AGENTS.md", "universal", "instruction", true],
    ["AGENTS.override.md", "codex", "instruction", true],
    [".codex/config.toml", "codex", "mcp-config", false],
    [".codex/instructions.md", "codex", "instruction", true],
    ["GEMINI.md", "gemini-cli", "instruction", true],
    [".gemini/settings.json", "gemini-cli", "mcp-config", false],
    [".cursorrules", "cursor", "rule", true],
    [".cursor/mcp.json", "cursor", "mcp-config", false],
    [".windsurfrules", "windsurf", "rule", true],
    [".windsurf/mcp_config.json", "windsurf", "mcp-config", false],
    [".github/copilot-instructions.md", "copilot", "instruction", true],
    [".vscode/mcp.json", "copilot", "mcp-config", false],
    [".clinerules", "cline", "rule", true],
    [".roomodes", "cline", "settings", false],
    [".roo/mcp.json", "cline", "mcp-config", false],
    ["opencode.json", "opencode", "mcp-config", false],
    ["opencode.jsonc", "opencode", "mcp-config", false],
    [".aider.conf.yml", "aider", "settings", false],
    ["CONVENTIONS.md", "aider", "instruction", true],
    [".continue/config.json", "continue", "mcp-config", false],
    [".continue/config.yaml", "continue", "settings", false],
    [".kiro/settings/mcp.json", "kiro", "mcp-config", false],
  ];

  for (const [rel, agent, role, alwaysOn] of directProjectFiles) {
    addIfExists(map, { path: join(root, rel), agent, scope: "project", role, alwaysOn });
  }

  // 2. Project subdirectories for rules, skills, commands, subagents
  const projectGlobs: Array<[string, AgentId, FileRole, boolean, (name: string) => boolean]> = [
    [".cursor/rules", "cursor", "rule", true, (n) => n.endsWith(".mdc") || n.endsWith(".md")],
    [".windsurf/rules", "windsurf", "rule", true, (n) => n.endsWith(".md")],
    [".github/instructions", "copilot", "rule", true, (n) => n.endsWith(".md")],
    [".clinerules", "cline", "rule", true, (n) => n.endsWith(".md")],
    [".continue/rules", "continue", "rule", true, (n) => n.endsWith(".md")],
    [".kiro/steering", "kiro", "rule", true, (n) => n.endsWith(".md")],
    [".agents/rules", "antigravity", "rule", true, (n) => n.endsWith(".md")],
    [".agents/workflows", "antigravity", "command", false, (n) => n.endsWith(".md")],
    [".claude/commands", "claude-code", "command", false, (n) => n.endsWith(".md")],
    [".claude/agents", "claude-code", "subagent", false, (n) => n.endsWith(".md")],
    [".claude/skills", "claude-code", "skill", false, (n) => n === "SKILL.md"],
    [".codex/skills", "codex", "skill", false, (n) => n === "SKILL.md"],
    [".gemini/skills", "gemini-cli", "skill", false, (n) => n === "SKILL.md"],
    [".agents/skills", "antigravity", "skill", false, (n) => n === "SKILL.md"],
    [".opencode", "opencode", "rule", false, (n) => n.endsWith(".md")],
  ];

  for (const [sub, agent, role, alwaysOn, pred] of projectGlobs) {
    const dir = join(root, sub);
    if (!existsSync(dir)) continue;
    try {
      if (!statSync(dir).isDirectory()) continue;
    } catch {
      continue;
    }
    for (const f of walkFiles(dir, 4, (_full, name) => pred(name))) {
      addIfExists(map, { path: f, agent, scope: "project", role, alwaysOn });
    }
  }

  // 3. Nested CLAUDE.md / AGENTS.md / GEMINI.md / .mcp.json in monorepo packages
  if (options.maxWalkDepth > 0) {
    const nestedNames = new Map<string, [AgentId, FileRole]>([
      ["CLAUDE.md", ["claude-code", "instruction"]],
      ["AGENTS.md", ["universal", "instruction"]],
      ["GEMINI.md", ["gemini-cli", "instruction"]],
      [".mcp.json", ["claude-code", "mcp-config"]],
    ]);
    for (const f of walkFiles(root, options.maxWalkDepth, (_full, name) => nestedNames.has(name))) {
      const info = nestedNames.get(basename(f))!;
      addIfExists(map, { path: f, agent: info[0], scope: "project", role: info[1], alwaysOn: info[1] === "instruction" });
    }
  }

  // 4. Global user configs (skipped in CI mode unless explicitly opted in)
  if (options.includeGlobal) {
    const home = homedir();
    const appData = process.env.APPDATA || join(home, "AppData", "Roaming");
    const claudeDesktopCandidates =
      process.platform === "win32"
        ? [join(appData, "Claude", "claude_desktop_config.json")]
        : process.platform === "darwin"
          ? [join(home, "Library", "Application Support", "Claude", "claude_desktop_config.json")]
          : [join(home, ".config", "Claude", "claude_desktop_config.json")];

    const globalDirect: Array<[string, AgentId, FileRole, boolean]> = [
      [join(home, ".claude.json"), "claude-code", "mcp-config", false],
      [join(home, ".claude", "CLAUDE.md"), "claude-code", "instruction", true],
      [join(home, ".claude", "settings.json"), "claude-code", "settings", false],
      [join(home, ".codex", "config.toml"), "codex", "mcp-config", false],
      [join(home, ".codex", "AGENTS.md"), "codex", "instruction", true],
      [join(home, ".gemini", "settings.json"), "gemini-cli", "mcp-config", false],
      [join(home, ".gemini", "GEMINI.md"), "gemini-cli", "instruction", true],
      [join(home, ".gemini", "antigravity", "mcp_config.json"), "antigravity", "mcp-config", false],
      [join(home, ".cursor", "mcp.json"), "cursor", "mcp-config", false],
      [join(home, ".codeium", "windsurf", "mcp_config.json"), "windsurf", "mcp-config", false],
      [join(home, ".copilot", "mcp-config.json"), "copilot", "mcp-config", false],
      [join(home, ".config", "opencode", "opencode.json"), "opencode", "mcp-config", false],
      [join(home, ".config", "opencode", "opencode.jsonc"), "opencode", "mcp-config", false],
    ];
    for (const c of claudeDesktopCandidates) {
      globalDirect.push([c, "claude-desktop", "mcp-config", false]);
    }
    for (const [p, agent, role, alwaysOn] of globalDirect) {
      addIfExists(map, { path: p, agent, scope: "global", role, alwaysOn });
    }

    const globalSkillDirs: Array<[string, AgentId, FileRole]> = [
      [join(home, ".claude", "skills"), "claude-code", "skill"],
      [join(home, ".claude", "agents"), "claude-code", "subagent"],
      [join(home, ".codex", "skills"), "codex", "skill"],
      [join(home, ".gemini", "skills"), "gemini-cli", "skill"],
      [join(home, ".agents", "skills"), "antigravity", "skill"],
    ];
    for (const [dir, agent, role] of globalSkillDirs) {
      const pred = role === "skill" ? (n: string) => n === "SKILL.md" : (n: string) => n.endsWith(".md");
      for (const f of walkFiles(dir, 3, (_full, name) => pred(name))) {
        addIfExists(map, { path: f, agent, scope: "global", role, alwaysOn: false });
      }
    }
  }

  const out: DiscoveredFile[] = [];
  for (const candidate of map.values()) {
    const file = buildDiscoveredFile(candidate, root);
    if (file) out.push(file);
  }
  return out;
}

function isVersionPinned(command?: string, args?: string[]): boolean {
  if (!command) return true;
  const cmdBase = basename(command).toLowerCase();
  const list = args ?? [];
  const joined = [command, ...list].join(" ");

  if (/^npx(\.cmd|\.exe)?$/.test(cmdBase) || /^bunx(\.cmd|\.exe)?$/.test(cmdBase) || cmdBase === "dlx") {
    const pkg = list.find((a) => !a.startsWith("-"));
    if (!pkg) return true;
    if (pkg.endsWith("@latest") || pkg.endsWith("@next") || pkg.endsWith("@canary")) return false;
    // Scoped package @scope/pkg@1.2.3 has 2 @ chars; unscoped pkg@1.2.3 has 1 @ at index > 0
    if (pkg.startsWith("@")) {
      const secondAt = pkg.indexOf("@", 1);
      return secondAt > 0 && /\d/.test(pkg.slice(secondAt + 1));
    }
    const at = pkg.indexOf("@");
    return at > 0 && /\d/.test(pkg.slice(at + 1));
  }

  if (/^uvx(\.exe)?$/.test(cmdBase)) {
    const pkg = list.find((a) => !a.startsWith("-"));
    if (!pkg) return true;
    return pkg.includes("==") || /@\d/.test(pkg);
  }

  if (/^npm(\.cmd)?$/.test(cmdBase) && /\bexec\b/.test(joined)) {
    return /@\d+\.\d+/.test(joined);
  }

  return true;
}

function normalizeServerEntry(
  name: string,
  raw: Record<string, unknown>,
  file: DiscoveredFile,
): McpServerInfo {
  const command = typeof raw.command === "string" ? raw.command : Array.isArray(raw.command) ? String(raw.command[0] ?? "") : undefined;
  let args: string[] | undefined;
  if (Array.isArray(raw.args)) {
    args = raw.args.map((a) => String(a));
  } else if (Array.isArray(raw.command) && raw.command.length > 1) {
    args = raw.command.slice(1).map((a) => String(a));
  }

  const url =
    typeof raw.url === "string"
      ? raw.url
      : typeof raw.serverUrl === "string"
        ? raw.serverUrl
        : typeof raw.httpUrl === "string"
          ? raw.httpUrl
          : undefined;

  let transport: McpTransport = "unknown";
  if (raw.type === "sse" || (url && /\/sse(\b|$|\?)/i.test(url))) {
    transport = "sse";
  } else if (url || raw.type === "http" || raw.type === "streamable-http" || raw.type === "remote") {
    transport = "http";
  } else if (command || raw.type === "stdio" || raw.type === "local") {
    transport = "stdio";
  }

  // SECURITY: retain ONLY env variable names, never raw secret values!
  const envObj = (raw.env && typeof raw.env === "object" ? raw.env : raw.environment && typeof raw.environment === "object" ? raw.environment : undefined) as Record<string, unknown> | undefined;
  const envKeys = envObj ? Object.keys(envObj).sort() : [];

  const disabled = Boolean(raw.disabled === true || raw.enabled === false);
  const autoApproved = Boolean(
    raw.autoApprove === true ||
      (Array.isArray(raw.autoApprove) && raw.autoApprove.length > 0) ||
      (Array.isArray(raw.alwaysAllow) && raw.alwaysAllow.length > 0),
  );

  const est = estimateMcpServerTokens(name, command, args, url);
  const id = `${file.agent}:${file.scope}:${name}`;
  const safeConfigSignature = {
    name,
    transport,
    command: command ?? null,
    args: args ?? [],
    url: url ?? null,
    envKeys,
    disabled,
  };

  return {
    id,
    name,
    agent: file.agent,
    scope: file.scope,
    sourceFile: file.path,
    displaySource: file.displayPath,
    transport,
    command,
    args,
    url,
    envKeys,
    disabled,
    alwaysOnTokens: disabled ? 0 : est.tokens,
    schemaBytes: disabled ? 0 : est.bytes,
    toolCount: disabled ? 0 : est.toolCount,
    tools: [],
    probeStatus: "estimated",
    estimateBasis: est.basis,
    configHash: sha256(canonicalJson(safeConfigSignature)),
    isPinnedVersion: transport === "stdio" ? isVersionPinned(command, args) : true,
    autoApproved,
  };
}

export function extractMcpServers(files: DiscoveredFile[]): McpServerInfo[] {
  const servers: McpServerInfo[] = [];
  const seen = new Set<string>();

  const pushServersFromMap = (obj: unknown, file: DiscoveredFile) => {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return;
    for (const [name, entry] of Object.entries(obj as Record<string, unknown>)) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const server = normalizeServerEntry(name, entry as Record<string, unknown>, file);
      const dedupeKey = `${file.path}::${name}`;
      if (!seen.has(dedupeKey)) {
        seen.add(dedupeKey);
        servers.push(server);
      }
    }
  };

  for (const file of files) {
    if (file.role !== "mcp-config" && file.role !== "settings") continue;
    const lower = file.path.toLowerCase();

    if (lower.endsWith(".toml")) {
      const parsed = parseToml(file.content);
      pushServersFromMap(parsed.mcp_servers, file);
      pushServersFromMap(parsed.mcpServers, file);
      continue;
    }

    if (lower.endsWith(".json") || lower.endsWith(".jsonc")) {
      const parsed = parseJsonc<Record<string, unknown>>(file.content);
      if (!parsed) continue;
      pushServersFromMap(parsed.mcpServers, file);
      pushServersFromMap(parsed.servers, file);
      if (file.agent === "opencode") {
        pushServersFromMap(parsed.mcp, file);
      }
      // Claude Code ~/.claude.json also stores per-project mcpServers inside projects.<path>.mcpServers
      if (parsed.projects && typeof parsed.projects === "object") {
        for (const projCfg of Object.values(parsed.projects as Record<string, unknown>)) {
          if (projCfg && typeof projCfg === "object") {
            pushServersFromMap((projCfg as Record<string, unknown>).mcpServers, file);
          }
        }
      }
    }
  }

  return servers;
}
