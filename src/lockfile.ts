import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { DiscoveredFile, Finding, LockfileDocument, McpServerInfo } from "./types.js";

export const DEFAULT_LOCKFILE_NAME = "ctxpulse.lock.json";

export function buildLockfile(
  files: DiscoveredFile[],
  servers: McpServerInfo[],
  version: string,
): LockfileDocument {
  const now = new Date().toISOString();
  const serverEntries: LockfileDocument["servers"] = {};

  for (const srv of [...servers].sort((a, b) => a.id.localeCompare(b.id))) {
    if (srv.disabled) continue;
    const toolsMap: Record<string, { sha256: string; bytes: number; descriptionPreview: string }> = {};
    for (const t of srv.tools) {
      toolsMap[t.name] = {
        sha256: t.sha256,
        bytes: t.bytes,
        descriptionPreview: t.description.replace(/\s+/g, " ").trim().slice(0, 80),
      };
    }
    serverEntries[srv.id] = {
      configHash: srv.configHash,
      schemaHash: srv.schemaHash,
      transport: srv.transport,
      toolCount: srv.tools.length > 0 ? srv.tools.length : undefined,
      tools: srv.tools.length > 0 ? toolsMap : undefined,
      pinnedAt: now,
    };
  }

  const instructions: LockfileDocument["instructions"] = {};
  for (const f of files
    .filter((x) => x.scope === "project" && (x.role === "instruction" || x.role === "rule" || x.role === "skill"))
    .sort((a, b) => a.relativePath.localeCompare(b.relativePath))) {
    instructions[f.relativePath] = { sha256: f.sha256, bytes: f.bytes };
  }

  return {
    version: 1,
    generatedBy: `ctxpulse@${version}`,
    generatedAt: now,
    servers: serverEntries,
    instructions,
  };
}

export function writeLockfile(targetDir: string, doc: LockfileDocument, customPath?: string): string {
  const outPath = resolve(targetDir, customPath ?? DEFAULT_LOCKFILE_NAME);
  writeFileSync(outPath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
  return outPath;
}

export function verifyAgainstLockfile(
  lockPath: string,
  files: DiscoveredFile[],
  servers: McpServerInfo[],
): {
  present: boolean;
  verifiedServers: number;
  driftedServers: number;
  unpinnedServers: number;
  missingServers: number;
  findings: Finding[];
} {
  if (!existsSync(lockPath)) {
    return {
      present: false,
      verifiedServers: 0,
      driftedServers: 0,
      unpinnedServers: 0,
      missingServers: 0,
      findings: [],
    };
  }

  let doc: LockfileDocument;
  try {
    doc = JSON.parse(readFileSync(lockPath, "utf8")) as LockfileDocument;
  } catch {
    return {
      present: true,
      verifiedServers: 0,
      driftedServers: 0,
      unpinnedServers: 0,
      missingServers: 0,
      findings: [
        {
          id: "L-000",
          ruleId: "lock/corrupt",
          severity: "high",
          category: "rug-pull",
          agent: "universal",
          title: "Lockfile could not be parsed",
          message: `${lockPath} contains invalid JSON.`,
          file: lockPath,
          displayFile: DEFAULT_LOCKFILE_NAME,
          suggestion: "Regenerate the lockfile with `npx ctxpulse lock` after reviewing your configs.",
        },
      ],
    };
  }

  const findings: Finding[] = [];
  let seq = 1;
  const nextId = () => `L-${String(seq++).padStart(3, "0")}`;

  let verifiedServers = 0;
  let driftedServers = 0;
  let unpinnedServers = 0;
  const activeServers = servers.filter((s) => !s.disabled);
  const seenIds = new Set<string>();

  for (const srv of activeServers) {
    seenIds.add(srv.id);
    const pin = doc.servers[srv.id];
    if (!pin) {
      unpinnedServers++;
      srv.pinned = false;
      findings.push({
        id: nextId(),
        ruleId: "lock/unpinned-server",
        severity: "low",
        category: "supply-chain",
        agent: srv.agent,
        title: `Unpinned MCP server: ${srv.name}`,
        message: `${srv.id} is not recorded in ${DEFAULT_LOCKFILE_NAME}.`,
        file: srv.sourceFile,
        displayFile: srv.displaySource,
        suggestion: "Run `npx ctxpulse lock` (with `--probe` to pin exact tool schemas) after vetting this server.",
      });
      continue;
    }

    srv.pinned = true;
    const diffs: string[] = [];

    if (pin.configHash !== srv.configHash) {
      diffs.push("server command/args/url/env keys changed");
    }

    if (pin.schemaHash && srv.schemaHash && pin.schemaHash !== srv.schemaHash) {
      const added: string[] = [];
      const removed: string[] = [];
      const mutated: string[] = [];

      const oldTools = pin.tools ?? {};
      const newTools = new Map(srv.tools.map((t) => [t.name, t]));
      for (const [name, meta] of newTools.entries()) {
        if (!oldTools[name]) added.push(name);
        else if (oldTools[name]!.sha256 !== meta.sha256) mutated.push(name);
      }
      for (const name of Object.keys(oldTools)) {
        if (!newTools.has(name)) removed.push(name);
      }
      if (added.length) diffs.push(`added tools: ${added.join(", ")}`);
      if (removed.length) diffs.push(`removed tools: ${removed.join(", ")}`);
      if (mutated.length) diffs.push(`mutated schema/description: ${mutated.join(", ")}`);
      if (!added.length && !removed.length && !mutated.length) {
        diffs.push("canonical schema hash changed");
      }
    }

    if (diffs.length > 0) {
      driftedServers++;
      srv.drifted = true;
      srv.driftSummary = diffs.join("; ");
      findings.push({
        id: nextId(),
        ruleId: "lock/rug-pull-drift",
        severity: pin.schemaHash && srv.schemaHash && pin.schemaHash !== srv.schemaHash ? "critical" : "high",
        category: "rug-pull",
        agent: srv.agent,
        title: `MCP schema/config drift detected: ${srv.name}`,
        message: `Possible rug pull or unreviewed change in \`${srv.name}\`: ${srv.driftSummary}.`,
        file: srv.sourceFile,
        displayFile: srv.displaySource,
        snippet: srv.driftSummary,
        suggestion: "Audit the tool description/schema diff before running an agent. Re-pin only after review via `npx ctxpulse lock --probe`.",
      });
    } else {
      verifiedServers++;
      srv.drifted = false;
    }
  }

  let missingServers = 0;
  for (const id of Object.keys(doc.servers)) {
    if (!seenIds.has(id)) missingServers++;
  }

  // Check pinned instruction files for silent tampering
  const fileMap = new Map(files.filter((f) => f.scope === "project").map((f) => [f.relativePath, f]));
  for (const [rel, pin] of Object.entries(doc.instructions ?? {})) {
    const f = fileMap.get(rel);
    if (!f) continue;
    if (f.sha256 !== pin.sha256) {
      findings.push({
        id: nextId(),
        ruleId: "lock/instruction-drift",
        severity: "medium",
        category: "rug-pull",
        agent: f.agent,
        title: `Pinned instruction file modified: ${rel}`,
        message: `${rel} hash differs from ${DEFAULT_LOCKFILE_NAME} (${f.bytes} bytes now vs ${pin.bytes} bytes pinned).`,
        file: f.path,
        displayFile: f.displayPath,
        suggestion: "Review git diff for this instruction file, then re-pin with `npx ctxpulse lock` if the change is expected.",
      });
    }
  }

  return {
    present: true,
    verifiedServers,
    driftedServers,
    unpinnedServers,
    missingServers,
    findings,
  };
}
