import { formatTokens, formatUsd } from "../tokens.js";
import type { ScanReport } from "../types.js";

export function renderMarkdown(report: ScanReport): string {
  const lines: string[] = [];
  const icon = report.score.total >= 80 ? "🟢" : report.score.total >= 55 ? "🟡" : "🔴";

  lines.push(`## ${icon} ctxpulse Audit — Grade **${report.score.grade}** (${report.score.total}/100)`);
  lines.push("");
  lines.push(
    `> **Always-on context tax:** \`${formatTokens(report.cost.alwaysOnTokens)} tokens/turn\` (${report.cost.contextPercent}% of ${Math.round(report.cost.model.contextWindow / 1000)}K ${report.cost.model.label}) · **Est. monthly:** ${formatUsd(report.cost.monthlyColdCost)} cold / ${formatUsd(report.cost.monthlyWarmCost)} cached`,
  );
  lines.push("");
  lines.push("| Pillar | Score | Summary |");
  lines.push("| :--- | :---: | :--- |");
  for (const p of report.score.pillars) {
    lines.push(`| ${p.label} | **${p.score}/${p.maxScore}** | ${p.summary} |`);
  }
  lines.push("");

  const top = report.tokenSources.filter((t) => t.alwaysOn && t.tokens > 0).slice(0, 8);
  if (top.length > 0) {
    lines.push("### Top Always-On Token Burners");
    lines.push("");
    lines.push("| Source | Kind | Agent | Tokens / Turn | Mode |");
    lines.push("| :--- | :--- | :--- | :---: | :---: |");
    for (const t of top) {
      lines.push(`| \`${t.label}\` | ${t.kind} | ${t.agent} | **${formatTokens(t.tokens)}** | ${t.estimated ? "est" : "exact"} |`);
    }
    lines.push("");
  }

  lines.push(`### Findings (${report.findings.length})`);
  lines.push("");
  if (report.findings.length === 0) {
    lines.push("✅ No secrets, prompt injections, supply-chain issues, or rule drift detected.");
  } else {
    lines.push("<details open>");
    lines.push(`<summary><strong>${report.summary.criticalCount} critical · ${report.summary.highCount} high · ${report.summary.mediumCount} medium · ${report.summary.lowCount} low</strong></summary>`);
    lines.push("");
    lines.push("| Severity | Rule | Location | Issue |");
    lines.push("| :---: | :--- | :--- | :--- |");
    for (const f of report.findings.slice(0, 30)) {
      const loc = f.line ? `${f.displayFile}:${f.line}` : f.displayFile;
      lines.push(`| \`${f.severity.toUpperCase()}\` | \`${f.ruleId}\` | \`${loc}\` | ${f.title.replace(/\|/g, "\\|")} |`);
    }
    lines.push("");
    lines.push("</details>");
  }
  lines.push("");
  lines.push(`_Generated locally by [ctxpulse](https://github.com/yokelyaooooo/ctxpulse) v${report.version} in ${report.durationMs}ms._`);
  return `${lines.join("\n")}\n`;
}
