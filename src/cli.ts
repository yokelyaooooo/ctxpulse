#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { MODEL_PRICING } from "./catalog.js";
import {
  applySafeFixes,
  buildLockfile,
  DEFAULT_LOCKFILE_NAME,
  renderHtml,
  renderMarkdown,
  renderSarif,
  renderSvgBadge,
  renderSvgCard,
  renderTerminal,
  runScanInternal,
  VERSION,
  writeGitHubActionWorkflow,
  writeLockfile,
} from "./index.js";
import type { Severity } from "./types.js";

const SEV_RANK: Record<Severity, number> = {
  info: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

function printHelp(): void {
  const models = Object.keys(MODEL_PRICING).join(", ");
  console.log(`
ctxpulse v${VERSION} — The vitals & security X-ray for your AI coding agents

Usage:
  npx ctxpulse [dir] [options]
  npx ctxpulse lock [dir] [--probe]
  npx ctxpulse verify [dir] [--probe]
  npx ctxpulse init-ci [dir]

Commands:
  scan (default)        Audit context token tax, secrets, injections, rule drift & MCP risk
  lock                  Pin MCP configs, tool schemas (with --probe), and rules to ${DEFAULT_LOCKFILE_NAME}
  verify                Verify live MCP servers & rules against ${DEFAULT_LOCKFILE_NAME} (exit 1 on drift)
  init-ci               Generate .github/workflows/ctxpulse.yml with SARIF Code Scanning upload

Options:
  --demo                Run on a built-in realistic showcase workspace (safe synthetic data)
  --probe               Perform live MCP tools/list handshake for exact schema bytes & hashes
  --timeout <ms>        Timeout per MCP server during --probe (default: 8000)
  --no-global           Scan project directory only (default when --ci is set)
  --global              Include global user configs (~/.claude.json, ~/.codex, ~/.cursor, ...)
  --model <id>          Pricing model (${models})
  --turns <n>           Estimated turns per workday (default: 40)
  --days <n>            Workdays per month (default: 22)
  --sessions            Summarize local ~/.claude/projects usage JSONL metadata (opt-in)
  --ci                  CI mode (project-only by default, plain output, no auto-fix)
  --fail-on <sev>       Exit 1 if any finding >= severity (critical|high|medium|low)
  --all                 Show all findings in terminal output
  --no-color            Disable ANSI colors
  --fix                 Strip hidden Unicode / Tag characters safely (creates backups first)
  --dry-run             Preview --fix actions without modifying files
  --json [file]         Output JSON report (to file, or stdout if no file path given)
  --html <file>         Write self-contained interactive HTML dashboard
  --svg <file>          Write 1200x630 shareable vector SVG health card
  --badge <file>        Write compact README shield SVG badge
  --sarif <file>        Write SARIF 2.1.0 report for GitHub Code Scanning
  --markdown <file>     Write Markdown summary (great for PR comments)
  -v, --version         Print version
  -h, --help            Show this help
`);
}

function isFlagValue(arg: string | undefined): arg is string {
  return Boolean(arg && !arg.startsWith("-"));
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  let command: "scan" | "lock" | "verify" | "init-ci" = "scan";
  let targetDir = process.cwd();
  let dirExplicit = false;

  let demoMode = false;
  let probe = false;
  let timeoutMs = 8000;
  let ciMode = false;
  let includeGlobal: boolean | undefined;
  let modelId: string | undefined;
  let turnsPerDay = 40;
  let workDaysPerMonth = 22;
  let readSessions = false;
  let failOn: Severity | undefined;
  let showAll = false;
  let noColor = false;
  let doFix = false;
  let dryRun = false;
  let jsonOut: string | true | undefined;
  let htmlOut: string | undefined;
  let svgOut: string | undefined;
  let badgeOut: string | undefined;
  let sarifOut: string | undefined;
  let mdOut: string | undefined;
  let lockfilePath: string | undefined;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "-h" || a === "--help") {
      printHelp();
      return;
    }
    if (a === "-v" || a === "--version") {
      console.log(VERSION);
      return;
    }
    if (i === 0 && (a === "scan" || a === "lock" || a === "verify" || a === "init-ci")) {
      command = a;
      continue;
    }
    if (a === "--demo") demoMode = true;
    else if (a === "--probe") probe = true;
    else if (a === "--timeout" && isFlagValue(argv[i + 1])) timeoutMs = Math.max(500, Number(argv[++i]) || 8000);
    else if (a === "--ci") ciMode = true;
    else if (a === "--global") includeGlobal = true;
    else if (a === "--no-global") includeGlobal = false;
    else if (a === "--model" && isFlagValue(argv[i + 1])) modelId = argv[++i];
    else if (a === "--turns" && isFlagValue(argv[i + 1])) turnsPerDay = Math.max(1, Number(argv[++i]) || 40);
    else if (a === "--days" && isFlagValue(argv[i + 1])) workDaysPerMonth = Math.max(1, Number(argv[++i]) || 22);
    else if (a === "--sessions") readSessions = true;
    else if (a === "--fail-on" && isFlagValue(argv[i + 1])) {
      const val = argv[++i]!.toLowerCase();
      if (val in SEV_RANK) failOn = val as Severity;
      else {
        console.error(`Invalid --fail-on value: ${val}. Expected critical|high|medium|low|info.`);
        process.exit(2);
      }
    } else if (a === "--all") showAll = true;
    else if (a === "--no-color") noColor = true;
    else if (a === "--fix") doFix = true;
    else if (a === "--dry-run") dryRun = true;
    else if (a === "--lockfile" && isFlagValue(argv[i + 1])) lockfilePath = argv[++i];
    else if (a === "--json") {
      if (isFlagValue(argv[i + 1]) && !argv[i + 1]!.includes(" ")) {
        jsonOut = argv[++i];
      } else {
        jsonOut = true;
      }
    } else if (a === "--html" && isFlagValue(argv[i + 1])) htmlOut = argv[++i];
    else if (a === "--svg" && isFlagValue(argv[i + 1])) svgOut = argv[++i];
    else if (a === "--badge" && isFlagValue(argv[i + 1])) badgeOut = argv[++i];
    else if (a === "--sarif" && isFlagValue(argv[i + 1])) sarifOut = argv[++i];
    else if (a === "--markdown" && isFlagValue(argv[i + 1])) mdOut = argv[++i];
    else if (!a.startsWith("-") && !dirExplicit) {
      targetDir = resolve(a);
      dirExplicit = true;
    } else {
      console.error(`Unknown option: ${a}\nRun 'ctxpulse --help' for usage.`);
      process.exit(2);
    }
  }

  if (command === "init-ci") {
    const wfPath = writeGitHubActionWorkflow(targetDir);
    console.log(`Created GitHub Actions workflow: ${wfPath}`);
    return;
  }

  const effectiveGlobal = includeGlobal ?? !ciMode;

  const { report, files, servers, cleanup } = await runScanInternal({
    targetDir,
    includeGlobal: effectiveGlobal,
    probe,
    probeTimeoutMs: timeoutMs,
    modelId,
    turnsPerDay,
    workDaysPerMonth,
    readSessions,
    demoMode,
    lockfilePath,
  });

  try {
    if (command === "lock") {
      if (demoMode) {
        console.error("Cannot write lockfile in --demo mode (workspace is temporary).");
        process.exit(2);
      }
      const doc = buildLockfile(files, servers, VERSION);
      const written = writeLockfile(targetDir, doc, lockfilePath);
      console.log(
        `Pinned ${Object.keys(doc.servers).length} MCP server(s) and ${Object.keys(doc.instructions).length} instruction file(s) → ${written}`,
      );
      if (!probe) {
        console.log("Tip: add --probe to pin exact SHA-256 tool schemas against rug-pull mutations.");
      }
      return;
    }

    if (command === "verify") {
      const status = report.lockfileStatus;
      if (!status?.present) {
        console.error(`No ${lockfilePath ?? DEFAULT_LOCKFILE_NAME} found in ${targetDir}. Run 'ctxpulse lock' first.`);
        process.exit(1);
      }
      console.log(
        renderTerminal(report, {
          color: !noColor && !ciMode && Boolean(process.stdout.isTTY) && !process.env.NO_COLOR,
          maxFindings: showAll ? 200 : 20,
        }),
      );
      if (status.driftedServers > 0 || report.summary.rugPullCount > 0) {
        console.error(`Verification FAILED: ${status.driftedServers} drifted server(s), ${report.summary.rugPullCount} lockfile drift finding(s).`);
        process.exit(1);
      }
      console.log(`Verification PASSED: ${status.verifiedServers} server(s) match lockfile.`);
      return;
    }

    const savedArtifacts: string[] = [];

    if (doFix && !demoMode) {
      const actions = applySafeFixes(targetDir, report.findings, dryRun);
      for (const act of actions) {
        savedArtifacts.push(`${act.applied ? "FIXED" : "DRY-RUN"} ${act.displayFile} (${act.removedChars} chars)`);
      }
    }

    if (htmlOut) {
      const p = resolve(htmlOut);
      writeFileSync(p, renderHtml(report), "utf8");
      savedArtifacts.push(htmlOut);
    }
    if (svgOut) {
      const p = resolve(svgOut);
      writeFileSync(p, renderSvgCard(report), "utf8");
      savedArtifacts.push(svgOut);
    }
    if (badgeOut) {
      const p = resolve(badgeOut);
      writeFileSync(p, renderSvgBadge(report), "utf8");
      savedArtifacts.push(badgeOut);
    }
    if (sarifOut) {
      const p = resolve(sarifOut);
      writeFileSync(p, renderSarif(report), "utf8");
      savedArtifacts.push(sarifOut);
    }
    if (mdOut) {
      const p = resolve(mdOut);
      writeFileSync(p, renderMarkdown(report), "utf8");
      savedArtifacts.push(mdOut);
    }

    if (typeof jsonOut === "string") {
      const p = resolve(jsonOut);
      writeFileSync(p, `${JSON.stringify(report, null, 2)}\n`, "utf8");
      savedArtifacts.push(jsonOut);
    }

    if (jsonOut === true) {
      process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    } else {
      const useColor = !noColor && !ciMode && Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
      process.stdout.write(
        renderTerminal(report, {
          color: useColor,
          savedArtifacts,
          maxFindings: showAll ? 500 : 12,
        }),
      );
    }

    if (failOn) {
      const threshold = SEV_RANK[failOn];
      const failing = report.findings.filter((f) => SEV_RANK[f.severity] >= threshold);
      if (failing.length > 0) {
        process.stderr.write(
          `\nctxpulse --fail-on ${failOn}: ${failing.length} finding(s) exceeded threshold.\n`,
        );
        process.exit(1);
      }
    }
  } finally {
    cleanup?.();
  }
}

main().catch((err) => {
  console.error("ctxpulse error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
