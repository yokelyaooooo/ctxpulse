import { AGENT_LABELS } from "../catalog.js";
import { formatTokens, formatUsd } from "../tokens.js";
import type { Finding, ScanReport, Severity } from "../types.js";

interface Palette {
  reset: string;
  bold: string;
  dim: string;
  teal: string;
  amber: string;
  red: string;
  orange: string;
  blue: string;
  gray: string;
  white: string;
  bgRed: string;
  bgAmber: string;
  bgTeal: string;
}

function makePalette(useColor: boolean): Palette {
  if (!useColor) {
    return {
      reset: "",
      bold: "",
      dim: "",
      teal: "",
      amber: "",
      red: "",
      orange: "",
      blue: "",
      gray: "",
      white: "",
      bgRed: "",
      bgAmber: "",
      bgTeal: "",
    };
  }
  return {
    reset: "\x1b[0m",
    bold: "\x1b[1m",
    dim: "\x1b[2m",
    teal: "\x1b[38;2;45;212;191m",
    amber: "\x1b[38;2;245;165;36m",
    red: "\x1b[38;2;251;79;89m",
    orange: "\x1b[38;2;251;146;60m",
    blue: "\x1b[38;2;96;165;250m",
    gray: "\x1b[38;2;130;146;170m",
    white: "\x1b[38;2;238;242;247m",
    bgRed: "\x1b[48;2;120;24;34m\x1b[38;2;255;230;232m",
    bgAmber: "\x1b[48;2;110;66;12m\x1b[38;2;255;241;204m",
    bgTeal: "\x1b[48;2;14;72;66m\x1b[38;2;212;255;248m",
  };
}

function bar(ratio: number, width: number, fillChar = "█", emptyChar = "░"): string {
  const clamped = Math.max(0, Math.min(1, ratio));
  const filled = Math.round(clamped * width);
  return fillChar.repeat(filled) + emptyChar.repeat(Math.max(0, width - filled));
}

function sevTag(sev: Severity, c: Palette): string {
  switch (sev) {
    case "critical":
      return `${c.bold}${c.red}CRIT${c.reset}`;
    case "high":
      return `${c.bold}${c.orange}HIGH${c.reset}`;
    case "medium":
      return `${c.amber}MED ${c.reset}`;
    case "low":
      return `${c.blue}LOW ${c.reset}`;
    case "info":
      return `${c.gray}INFO${c.reset}`;
  }
}

export function renderTerminal(
  report: ScanReport,
  options: { color?: boolean; savedArtifacts?: string[]; maxFindings?: number } = {},
): string {
  const useColor = options.color ?? (Boolean(process.stdout.isTTY) && !process.env.NO_COLOR);
  const c = makePalette(useColor);
  const lines: string[] = [];

  const gradeBadgeBg =
    report.score.total >= 80 ? c.bgTeal : report.score.total >= 55 ? c.bgAmber : c.bgRed;
  const scoreColor =
    report.score.total >= 80 ? c.teal : report.score.total >= 55 ? c.amber : c.red;

  lines.push("");
  lines.push(
    `  ${c.teal}${c.bold}ctxpulse${c.reset} ${c.gray}───╱╲──╱╲───${c.reset}  ${c.dim}v${report.version} · ${report.targetLabel}${report.demoMode ? " · DEMO" : ""}${c.reset}`,
  );
  lines.push(
    `  ${c.gray}Agents: ${report.agentsDetected.length ? report.agentsDetected.map((a) => AGENT_LABELS[a]).join(", ") : "None detected"} · ${report.summary.totalFiles} files · ${report.summary.activeMcpServers} active MCP · ${report.durationMs}ms${c.reset}`,
  );
  lines.push("");

  // Health Score Banner + 4 Pillars
  lines.push(
    `  ${gradeBadgeBg} ${c.bold} GRADE ${report.score.grade.padEnd(2)} · ${String(report.score.total).padStart(3)}/100 ${c.reset}  ${c.bold}${c.white}${report.score.verdict}${c.reset}`,
  );
  lines.push("");
  for (const p of report.score.pillars) {
    const ratio = p.score / p.maxScore;
    const pColor = ratio >= 0.8 ? c.teal : ratio >= 0.5 ? c.amber : c.red;
    lines.push(
      `    ${c.white}${p.label.padEnd(20)}${c.reset} ${pColor}${bar(ratio, 18)}${c.reset} ${pColor}${String(p.score).padStart(2)}/${String(p.maxScore).padEnd(2)}${c.reset}  ${c.dim}${p.summary}${c.reset}`,
    );
  }
  lines.push("");

  // Context Tax Meter
  const ctxRatio = Math.min(1, report.cost.contextPercent / 100);
  const ctxColor = report.cost.contextPercent > 20 ? c.red : report.cost.contextPercent > 10 ? c.amber : c.teal;
  const winLabel = `${Math.round(report.cost.model.contextWindow / 1000)}K`;
  lines.push(`  ${c.bold}${c.white}ALWAYS-ON CONTEXT TAX${c.reset}  ${c.dim}(loaded before you type "hello")${c.reset}`);
  lines.push(
    `    ${ctxColor}${bar(ctxRatio, 32)}${c.reset}  ${c.bold}${ctxColor}${formatTokens(report.cost.alwaysOnTokens)} tokens${c.reset}  ${c.gray}(${report.cost.contextPercent}% of ${winLabel} ${report.cost.model.label})${c.reset}`,
  );
  lines.push(
    `    ${c.gray}Monthly (${report.cost.monthlyTurns} turns):${c.reset}  ${c.amber}${c.bold}${formatUsd(report.cost.monthlyColdCost)}${c.reset} ${c.dim}cold${c.reset}  ·  ${c.white}${formatUsd(report.cost.monthlyWarmCost)}${c.reset} ${c.dim}cached (85% hit)${c.reset}  ·  ${c.teal}Est. recoverable: ${formatTokens(report.cost.estimatedWasteTokens)} tok/turn${c.reset}`,
  );
  if (report.cost.observedSessionSummary) {
    const s = report.cost.observedSessionSummary;
    lines.push(
      `    ${c.dim}Local session history (${s.sessionsScanned} logs): avg ${formatTokens(s.avgPromptTokensPerTurn)} prompt tok/turn${c.reset}`,
    );
  }
  lines.push("");

  // Top Token Burners
  const topSources = report.tokenSources.filter((t) => t.alwaysOn && t.tokens > 0).slice(0, 8);
  if (topSources.length > 0) {
    const maxTok = topSources[0]!.tokens;
    lines.push(`  ${c.bold}${c.white}TOP ALWAYS-ON BURNERS${c.reset}`);
    for (const item of topSources) {
      const badge = item.kind === "mcp" ? (item.estimated ? `${c.amber}EST ${c.reset}` : `${c.teal}LIVE${c.reset}`) : `${c.blue}FILE${c.reset}`;
      const bColor = item.tokens >= 5000 ? c.red : item.tokens >= 2000 ? c.amber : c.teal;
      const lbl = item.label.length > 30 ? `${item.label.slice(0, 29)}…` : item.label;
      lines.push(
        `    ${badge}  ${c.white}${lbl.padEnd(30)}${c.reset} ${bColor}${bar(item.tokens / maxTok, 16)}${c.reset} ${c.bold}${formatTokens(item.tokens).padStart(6)}${c.reset} ${c.dim}tok${c.reset}`,
      );
    }
    lines.push("");
  }

  // Findings Summary
  const maxShow = options.maxFindings ?? 12;
  const { criticalCount, highCount, mediumCount, lowCount } = report.summary;
  lines.push(
    `  ${c.bold}${c.white}FINDINGS${c.reset}  ${c.red}${criticalCount} crit${c.reset} · ${c.orange}${highCount} high${c.reset} · ${c.amber}${mediumCount} med${c.reset} · ${c.blue}${lowCount} low${c.reset}`,
  );
  if (report.findings.length === 0) {
    lines.push(`    ${c.teal}✓ No secrets, injections, supply-chain risks, or rule drift detected.${c.reset}`);
  } else {
    const sevOrder: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
    const sorted = [...report.findings].sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);
    for (const f of sorted.slice(0, maxShow) as Finding[]) {
      const loc = f.line ? `${f.displayFile}:${f.line}` : f.displayFile;
      lines.push(`    ${sevTag(f.severity, c)}  ${c.bold}${c.white}${f.title}${c.reset}`);
      lines.push(`          ${c.dim}${loc}${f.snippet ? `  →  ${f.snippet.slice(0, 74)}` : ""}${c.reset}`);
    }
    if (sorted.length > maxShow) {
      lines.push(`    ${c.dim}… +${sorted.length - maxShow} more findings (open HTML report or pass --all / --json)${c.reset}`);
    }
  }

  // Quick Next Steps
  lines.push("");
  lines.push(`  ${c.bold}${c.white}NEXT ACTIONS${c.reset}`);
  if (report.summary.unicodeCount > 0) {
    lines.push(`    ${c.teal}$${c.reset} npx ctxpulse --fix           ${c.dim}# strip hidden Unicode safely (with backup)${c.reset}`);
  }
  lines.push(`    ${c.teal}$${c.reset} npx ctxpulse lock --probe    ${c.dim}# pin exact MCP tool schemas against rug pulls${c.reset}`);
  lines.push(`    ${c.teal}$${c.reset} npx ctxpulse --html r.html   ${c.dim}# interactive What-If Token Diet dashboard${c.reset}`);

  if (options.savedArtifacts && options.savedArtifacts.length > 0) {
    lines.push("");
    lines.push(`  ${scoreColor}Saved:${c.reset} ${options.savedArtifacts.join("  ·  ")}`);
  }
  lines.push("");

  return lines.join("\n");
}
