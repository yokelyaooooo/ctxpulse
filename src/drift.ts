import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseJsonc } from "./parsers.js";
import { estimateTokens, formatTokens, lineNumberAt } from "./tokens.js";
import type { ConflictPair, DiscoveredFile, DuplicateBlock, Finding, McpServerInfo, ToolOverlap } from "./types.js";

interface TopicRule {
  topic: string;
  options: Array<{ value: string; regex: RegExp }>;
  suggestion: string;
}

const CONFLICT_TOPICS: TopicRule[] = [
  {
    topic: "Package manager",
    options: [
      { value: "pnpm", regex: /\b(?:use|prefer|always\s+run|run\s+with)\s+pnpm\b|\bpnpm\s+(?:install|run|test|build)\b/i },
      { value: "npm", regex: /\b(?:use|prefer|always\s+run|run\s+with)\s+npm\b|\bnpm\s+(?:install|ci|run|test)\b/i },
      { value: "yarn", regex: /\b(?:use|prefer|always\s+run|run\s+with)\s+yarn\b|\byarn\s+(?:install|add|test|build)\b/i },
      { value: "bun", regex: /\b(?:use|prefer|always\s+run|run\s+with)\s+bun\b|\bbun\s+(?:install|run|test)\b/i },
    ],
    suggestion: "Standardize on one package manager across all instruction files (e.g. put it once in AGENTS.md and import it).",
  },
  {
    topic: "Indentation style",
    options: [
      { value: "tabs", regex: /\b(?:use|indent\s+with)\s+tabs\b|\btab\s+indentation\b/i },
      { value: "spaces", regex: /\b(?:use|indent\s+with)\s+(?:2|4|two|four)?\s*spaces\b|\bspace\s+indentation\b/i },
    ],
    suggestion: "Align indentation rules across instruction files (or delegate formatting to Prettier/Biome/ESLint).",
  },
  {
    topic: "Semicolons",
    options: [
      { value: "always use semicolons", regex: /\b(?:always\s+use|require|include)\s+semicolons\b/i },
      { value: "no semicolons", regex: /\b(?:no|never\s+use|omit|avoid)\s+semicolons\b/i },
    ],
    suggestion: "Pick one semicolon policy (or remove formatting trivia from rules and enforce via formatter).",
  },
  {
    topic: "Git auto-commit",
    options: [
      { value: "never commit automatically", regex: /\b(?:never|do\s+not|don't)\s+(?:auto[- ])?commit\b/i },
      { value: "always commit changes", regex: /\b(?:always|automatically)\s+(?:git\s+)?commit\b/i },
    ],
    suggestion: "Resolve the git commit policy conflict so agents know whether to wait for approval before committing.",
  },
  {
    topic: "Test runner",
    options: [
      { value: "vitest", regex: /\b(?:use|prefer|run)\s+vitest\b/i },
      { value: "jest", regex: /\b(?:use|prefer|run)\s+jest\b/i },
      { value: "mocha", regex: /\b(?:use|prefer|run)\s+mocha\b/i },
    ],
    suggestion: "Specify the single active test runner matching package.json scripts.",
  },
  {
    topic: "Response language",
    options: [
      { value: "English", regex: /\b(?:always\s+respond|always\s+reply|respond\s+only|reply\s+in)\s+(?:in\s+)?english\b/i },
      { value: "Chinese", regex: /始终(?:使用|用)中文回复|请用中文回答|\balways\s+(?:respond|reply)\s+in\s+chinese\b/i },
      { value: "Japanese", regex: /日本語で回答|\balways\s+(?:respond|reply)\s+in\s+japanese\b/i },
    ],
    suggestion: "Keep one unambiguous language directive to stop agents from flipping languages across tools.",
  },
];

function isRuleDoc(f: DiscoveredFile): boolean {
  return f.role === "instruction" || f.role === "rule";
}

function readPackageScripts(targetDir: string): Set<string> | null {
  const pkgPath = join(resolve(targetDir), "package.json");
  if (!existsSync(pkgPath)) return null;
  try {
    const parsed = parseJsonc<Record<string, unknown>>(readFileSync(pkgPath, "utf8"));
    const scripts = parsed?.scripts;
    if (!scripts || typeof scripts !== "object") return new Set();
    return new Set(Object.keys(scripts as Record<string, unknown>));
  } catch {
    return null;
  }
}

export function analyzeDriftAndHygiene(
  targetDir: string,
  files: DiscoveredFile[],
  servers: McpServerInfo[],
): {
  findings: Finding[];
  duplicates: DuplicateBlock[];
  conflicts: ConflictPair[];
  toolOverlaps: ToolOverlap[];
} {
  const findings: Finding[] = [];
  const duplicates: DuplicateBlock[] = [];
  const conflicts: ConflictPair[] = [];
  const toolOverlaps: ToolOverlap[] = [];
  let seq = 1;
  const nextId = () => `H-${String(seq++).padStart(3, "0")}`;

  const ruleFiles = files.filter(isRuleDoc);
  const projectRuleFiles = ruleFiles.filter((f) => f.scope === "project");
  const scripts = readPackageScripts(targetDir);

  // 1. Oversized always-on files & missing SKILL.md frontmatter
  for (const file of files) {
    if (file.alwaysOn && file.alwaysOnTokens >= 5000) {
      findings.push({
        id: nextId(),
        ruleId: "bloat/oversized-instruction",
        severity: "high",
        category: "bloat",
        agent: file.agent,
        title: `Heavily bloated always-on file (${formatTokens(file.alwaysOnTokens)} tok)`,
        message: `${file.displayPath} loads ${formatTokens(file.alwaysOnTokens)} tokens into every turn (~${file.lines} lines).`,
        file: file.path,
        displayFile: file.displayPath,
        suggestion: "Move deep reference guides into on-demand SKILL.md files or scoped `.mdc` rules so core rules stay under 1,500 tokens.",
      });
    } else if (file.alwaysOn && file.alwaysOnTokens >= 2000) {
      findings.push({
        id: nextId(),
        ruleId: "bloat/large-instruction",
        severity: "medium",
        category: "bloat",
        agent: file.agent,
        title: `Large always-on instruction file (${formatTokens(file.alwaysOnTokens)} tok)`,
        message: `${file.displayPath} consumes ${formatTokens(file.alwaysOnTokens)} tokens on every session start.`,
        file: file.path,
        displayFile: file.displayPath,
        suggestion: "Trim verbose examples and stale guidance; target 500–1,500 tokens for root instruction files.",
      });
    }

    if (file.role === "skill" && !file.frontmatter?.description) {
      findings.push({
        id: nextId(),
        ruleId: "drift/skill-missing-description",
        severity: "low",
        category: "drift",
        agent: file.agent,
        title: `SKILL.md missing frontmatter description`,
        message: `${file.displayPath} lacks a \`description\` field in YAML frontmatter, so agents may fail to trigger it reliably.`,
        file: file.path,
        displayFile: file.displayPath,
        suggestion: "Add `name:` and `description:` YAML frontmatter at the top of SKILL.md.",
      });
    }
  }

  // 2. Check separate CLAUDE.md + AGENTS.md without @AGENTS.md import
  const rootClaude = projectRuleFiles.find((f) => f.relativePath === "CLAUDE.md");
  const rootAgents = projectRuleFiles.find((f) => f.relativePath === "AGENTS.md");
  if (rootClaude && rootAgents && !/@AGENTS\.md\b/.test(rootClaude.content)) {
    findings.push({
      id: nextId(),
      ruleId: "drift/unlinked-claude-agents",
      severity: "low",
      category: "drift",
      agent: "claude-code",
      title: "CLAUDE.md and AGENTS.md maintained separately",
      message: "Both `CLAUDE.md` and `AGENTS.md` exist at repo root without `@AGENTS.md` import, inviting silent rule drift.",
      file: rootClaude.path,
      displayFile: rootClaude.displayPath,
      compareFile: rootAgents.path,
      compareDisplayFile: rootAgents.displayPath,
      suggestion: "Put shared rules in `AGENTS.md` and make line 1 of `CLAUDE.md` be `@AGENTS.md`, keeping only Claude-specific overrides below it.",
    });
  }

  // 3. Cross-file duplicated paragraphs / line blocks (burning 2x+ tokens)
  const chunkMap = new Map<string, { text: string; lines: number; files: Map<string, DiscoveredFile> }>();
  for (const file of projectRuleFiles) {
    const rawLines = file.content
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith("---"));

    // 3-line normalized sliding window to detect copied policy paragraphs
    for (let i = 0; i <= rawLines.length - 3; i++) {
      const slice = rawLines.slice(i, i + 3);
      const joined = slice.join(" ").toLowerCase().replace(/\s+/g, " ");
      if (joined.length < 90) continue;
      const existing = chunkMap.get(joined);
      if (existing) {
        existing.files.set(file.path, file);
      } else {
        chunkMap.set(joined, {
          text: slice.join(" "),
          lines: 3,
          files: new Map([[file.path, file]]),
        });
      }
    }
  }

  const reportedPairs = new Set<string>();
  for (const block of chunkMap.values()) {
    if (block.files.size < 2) continue;
    const list = [...block.files.values()];
    const pairKey = list.map((f) => f.relativePath).sort().join("|");
    // Limit noise: report strongest block per file combination
    if (reportedPairs.has(pairKey)) continue;
    reportedPairs.add(pairKey);

    const wasted = estimateTokens(block.text) * (list.length - 1);
    duplicates.push({
      files: list.map((f) => f.path),
      displayFiles: list.map((f) => f.displayPath),
      preview: block.text.slice(0, 140),
      lines: block.lines,
      wastedTokens: wasted,
    });

    findings.push({
      id: nextId(),
      ruleId: "dup/cross-file-instructions",
      severity: "medium",
      category: "duplication",
      agent: list[0]!.agent,
      title: `Duplicated instructions across ${list.length} agent files`,
      message: `${list.map((f) => f.displayPath).join(" & ")} repeat the same policy block (~${wasted} wasted tokens).`,
      file: list[0]!.path,
      displayFile: list[0]!.displayPath,
      compareFile: list[1]!.path,
      compareDisplayFile: list[1]!.displayPath,
      snippet: block.text.slice(0, 120),
      suggestion: "Consolidate shared rules in `AGENTS.md` and reference or generate tool-specific wrappers from that single source.",
    });
  }

  // 4. Contradictory instructions inside or across project rule files
  for (const topic of CONFLICT_TOPICS) {
    const sightings: Array<{ file: DiscoveredFile; value: string; line: number }> = [];
    for (const file of projectRuleFiles) {
      for (const opt of topic.options) {
        opt.regex.lastIndex = 0;
        const m = opt.regex.exec(file.content);
        if (m) {
          sightings.push({
            file,
            value: opt.value,
            line: lineNumberAt(file.content, m.index),
          });
        }
      }
    }
    const distinctValues = new Set(sightings.map((s) => s.value));
    if (distinctValues.size >= 2) {
      const first = sightings[0]!;
      const second = sightings.find((s) => s.value !== first.value)!;
      conflicts.push({
        topic: topic.topic,
        fileA: first.file.path,
        displayFileA: first.file.displayPath,
        valueA: first.value,
        lineA: first.line,
        fileB: second.file.path,
        displayFileB: second.file.displayPath,
        valueB: second.value,
        lineB: second.line,
        suggestion: topic.suggestion,
      });

      findings.push({
        id: nextId(),
        ruleId: `drift/conflict-${topic.topic.toLowerCase().replace(/\s+/g, "-")}`,
        severity: "high",
        category: "drift",
        agent: first.file.agent,
        title: `Conflicting rule: ${topic.topic} (${first.value} vs ${second.value})`,
        message: `${first.file.displayPath}:${first.line} says "${first.value}", while ${second.file.displayPath}:${second.line} says "${second.value}".`,
        file: first.file.path,
        displayFile: first.file.displayPath,
        line: first.line,
        compareFile: second.file.path,
        compareDisplayFile: second.file.displayPath,
        compareSnippet: `${second.file.displayPath}:${second.line} → ${second.value}`,
        suggestion: topic.suggestion,
      });
    }
  }

  // 5. Broken local file path references & stale package.json scripts
  const pathRefRegex = /(?:^|[\s(`])(@?(?:\.\/)?(?:src|lib|app|packages|scripts|docs|test|tests|config|\.github|\.claude|\.cursor)\/[A-Za-z0-9._/-]+\.[A-Za-z0-9]{1,8}|@AGENTS\.md|@CLAUDE\.md|@GEMINI\.md)\b/g;
  const scriptRefRegex = /\b(?:npm\s+run|pnpm(?:\s+run)?|yarn(?:\s+run)?|bun\s+run)\s+([a-z][a-z0-9:_-]{1,40})\b/g;
  const builtInPkgCmds = new Set([
    "install",
    "ci",
    "test",
    "start",
    "build",
    "exec",
    "dlx",
    "add",
    "remove",
    "update",
    "audit",
    "publish",
    "run",
    "create",
    "dev",
    "init",
    "version",
    "outdated",
    "list",
    "ls",
    "why",
    "pack",
    "link",
  ]);

  for (const file of projectRuleFiles) {
    // Broken paths
    const seenPaths = new Set<string>();
    pathRefRegex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pathRefRegex.exec(file.content)) !== null) {
      const rawRef = m[1]!;
      if (rawRef.includes("*") || rawRef.includes("example") || rawRef.includes("foo") || rawRef.includes("...")) continue;
      const cleanRef = rawRef.replace(/^@/, "").replace(/[),.;:]+$/, "");
      if (seenPaths.has(cleanRef)) continue;
      seenPaths.add(cleanRef);

      const candidateRoot = resolve(targetDir, cleanRef);
      const candidateRel = resolve(dirname(file.path), cleanRef);
      if (!existsSync(candidateRoot) && !existsSync(candidateRel)) {
        const line = lineNumberAt(file.content, m.index);
        findings.push({
          id: nextId(),
          ruleId: "drift/dead-path-reference",
          severity: "medium",
          category: "dead-path",
          agent: file.agent,
          title: `Broken path reference: ${cleanRef}`,
          message: `${file.displayPath}:${line} references \`${cleanRef}\`, which does not exist in this repository.`,
          file: file.path,
          displayFile: file.displayPath,
          line,
          snippet: rawRef,
          suggestion: "Update or remove this stale path reference so agents do not hallucinate missing modules.",
        });
      }
    }

    // Stale package.json script references
    if (scripts && scripts.size > 0) {
      const seenScripts = new Set<string>();
      scriptRefRegex.lastIndex = 0;
      let sm: RegExpExecArray | null;
      while ((sm = scriptRefRegex.exec(file.content)) !== null) {
        const scriptName = sm[1]!;
        if (builtInPkgCmds.has(scriptName) || seenScripts.has(scriptName)) continue;
        // Skip "pnpm foo" shorthand if it's obviously a prose word
        const fullMatch = sm[0]!;
        if (!fullMatch.includes("run ") && !scriptName.includes(":") && !scriptName.includes("-")) continue;
        if (!scripts.has(scriptName)) {
          seenScripts.add(scriptName);
          const line = lineNumberAt(file.content, sm.index);
          findings.push({
            id: nextId(),
            ruleId: "drift/stale-script",
            severity: "medium",
            category: "drift",
            agent: file.agent,
            title: `Stale script reference: ${fullMatch}`,
            message: `${file.displayPath}:${line} instructs agents to run \`${scriptName}\`, which is not defined in package.json.`,
            file: file.path,
            displayFile: file.displayPath,
            line,
            snippet: fullMatch,
            suggestion: "Update the command to match an active script in package.json or remove the obsolete instruction.",
          });
        }
      }
    }
  }

  // 6. Overlapping MCP tools across active probed servers
  const activeServers = servers.filter((s) => !s.disabled && s.tools.length > 0);
  const tokenizeName = (n: string) =>
    new Set(
      n
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length > 2),
    );

  for (let i = 0; i < activeServers.length; i++) {
    for (let j = i + 1; j < activeServers.length; j++) {
      const a = activeServers[i]!;
      const b = activeServers[j]!;
      for (const ta of a.tools) {
        const wa = tokenizeName(ta.name);
        for (const tb of b.tools) {
          if (ta.name.toLowerCase() === tb.name.toLowerCase()) {
            toolOverlaps.push({
              toolA: ta.name,
              serverA: a.name,
              toolB: tb.name,
              serverB: b.name,
              similarity: 1,
              reason: "Identical tool name exposed by two active MCP servers",
            });
            continue;
          }
          const wb = tokenizeName(tb.name);
          if (wa.size < 2 || wb.size < 2) continue;
          let inter = 0;
          for (const w of wa) if (wb.has(w)) inter++;
          const union = wa.size + wb.size - inter;
          const sim = union > 0 ? inter / union : 0;
          if (sim >= 0.75) {
            toolOverlaps.push({
              toolA: ta.name,
              serverA: a.name,
              toolB: tb.name,
              serverB: b.name,
              similarity: Number(sim.toFixed(2)),
              reason: "High tool-name overlap (potential redundant schema tax)",
            });
          }
        }
      }
    }
  }

  if (toolOverlaps.length > 0) {
    findings.push({
      id: nextId(),
      ruleId: "bloat/duplicate-mcp-tools",
      severity: "low",
      category: "bloat",
      agent: "universal",
      title: `${toolOverlaps.length} overlapping tool pair(s) across MCP servers`,
      message: `Duplicate/similar tools (${toolOverlaps[0]!.serverA}:${toolOverlaps[0]!.toolA} ↔ ${toolOverlaps[0]!.serverB}:${toolOverlaps[0]!.toolB}) inflate context and confuse tool selection.`,
      file: activeServers[0]!.sourceFile,
      displayFile: activeServers[0]!.displaySource,
      suggestion: "Disable redundant MCP servers or keep only one server per capability domain.",
    });
  }

  // 7. Duplicate MCP server names configured across multiple agents
  const byName = new Map<string, McpServerInfo[]>();
  for (const s of servers.filter((x) => !x.disabled)) {
    const key = s.name.toLowerCase();
    const arr = byName.get(key) ?? [];
    arr.push(s);
    byName.set(key, arr);
  }
  for (const [name, list] of byName.entries()) {
    if (list.length > 1) {
      findings.push({
        id: nextId(),
        ruleId: "drift/duplicate-mcp-config",
        severity: "info",
        category: "drift",
        agent: list[0]!.agent,
        title: `MCP server "${name}" defined in ${list.length} configs`,
        message: `Configured across ${list.map((s) => `${s.displaySource} (${s.agent})`).join(", ")}.`,
        file: list[0]!.sourceFile,
        displayFile: list[0]!.displaySource,
        suggestion: "Verify env vars and pinned versions stay consistent across every client config.",
      });
    }
  }

  return { findings, duplicates, conflicts, toolOverlaps };
}
