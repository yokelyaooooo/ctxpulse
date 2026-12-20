import { formatTokens, formatUsd } from "../tokens.js";
import type { ScanReport } from "../types.js";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function gradeColor(total: number): string {
  if (total >= 80) return "#2dd4bf";
  if (total >= 55) return "#f5a524";
  return "#fb4f59";
}

/**
 * Generates a crisp 1200x630 shareable vector SVG Health Card (for X/Twitter, GitHub README, PRs).
 */
export function renderSvgCard(report: ScanReport): string {
  const accent = gradeColor(report.score.total);
  const topBurners = report.tokenSources.filter((t) => t.alwaysOn && t.tokens > 0).slice(0, 5);
  const maxTok = Math.max(1, topBurners[0]?.tokens ?? 1);

  const r = 74;
  const circ = 2 * Math.PI * r;
  const dash = ((report.score.total / 100) * circ).toFixed(1);

  const burnerBars = topBurners
    .map((item, idx) => {
      const y = 326 + idx * 46;
      const w = Math.max(14, Math.round((item.tokens / maxTok) * 340));
      const fill = item.tokens >= 5000 ? "#fb4f59" : item.tokens >= 2000 ? "#f5a524" : "#2dd4bf";
      const label = item.label.length > 26 ? `${item.label.slice(0, 25)}…` : item.label;
      return `
      <g>
        <text x="640" y="${y}" fill="#cdd6e3" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="13">${esc(label)}</text>
        <rect x="862" y="${y - 12}" width="206" height="14" rx="4" fill="#151b26"/>
        <rect x="862" y="${y - 12}" width="${Math.min(206, Math.round((w / 340) * 206))}" height="14" rx="4" fill="${fill}"/>
        <text x="1136" y="${y}" text-anchor="end" fill="#f3f6fa" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="14" font-weight="600">${formatTokens(item.tokens)}</text>
      </g>`;
    })
    .join("");

  const pillarRows = report.score.pillars
    .map((p, idx) => {
      const x = 64 + idx * 136;
      const pct = Math.max(0, Math.min(1, p.score / p.maxScore));
      const col = pct >= 0.8 ? "#2dd4bf" : pct >= 0.5 ? "#f5a524" : "#fb4f59";
      return `
      <g>
        <text x="${x}" y="472" fill="#7d8da6" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11">${esc(p.label.split(" ")[0]!.toUpperCase())}</text>
        <rect x="${x}" y="484" width="114" height="7" rx="3.5" fill="#18202c"/>
        <rect x="${x}" y="484" width="${Math.round(pct * 114)}" height="7" rx="3.5" fill="${col}"/>
        <text x="${x}" y="512" fill="#eef2f7" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="16" font-weight="700">${p.score}<tspan fill="#5d6c83" font-weight="400">/${p.maxScore}</tspan></text>
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="ctxpulse Health Card">
  <defs>
    <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#131924" stroke-width="1"/>
    </pattern>
    <radialGradient id="glow" cx="18%" cy="28%" r="48%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="pulseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#2dd4bf" stop-opacity="0.1"/>
      <stop offset="50%" stop-color="${accent}" stop-opacity="1"/>
      <stop offset="100%" stop-color="#f5a524" stop-opacity="0.2"/>
    </linearGradient>
  </defs>

  <rect width="1200" height="630" fill="#070a0f"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="24" y="24" width="1152" height="582" rx="22" fill="none" stroke="#1d2635" stroke-width="1.5"/>

  <!-- Header -->
  <text x="64" y="84" fill="#2dd4bf" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="24" font-weight="700" letter-spacing="-0.5">ctxpulse</text>
  <polyline points="200,76 232,76 244,58 258,94 272,66 284,76 330,76" fill="none" stroke="url(#pulseGrad)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="944" y="56" width="192" height="34" rx="17" fill="#0f1520" stroke="#223044"/>
  <text x="1040" y="78" text-anchor="middle" fill="#b7c3d6" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="13">${esc(report.targetLabel)}${report.demoMode ? " · DEMO" : ""}</text>

  <!-- Left: Score Ring -->
  <g transform="translate(152,250)">
    <circle r="${r}" fill="#0c111a" stroke="#192231" stroke-width="14"/>
    <circle r="${r}" fill="none" stroke="${accent}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${dash} ${circ.toFixed(1)}" transform="rotate(-90)"/>
    <text y="6" text-anchor="middle" fill="#f8fafc" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="56" font-weight="800">${esc(report.score.grade)}</text>
    <text y="34" text-anchor="middle" fill="#8fa0b9" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="15">${report.score.total} / 100</text>
  </g>

  <text x="276" y="210" fill="#8fa0b9" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="13" letter-spacing="1.4">ALWAYS-ON CONTEXT TAX</text>
  <text x="276" y="264" fill="#f8fafc" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="54" font-weight="800">${formatTokens(report.cost.alwaysOnTokens)}<tspan fill="#7a8ca6" font-size="24" font-weight="500"> tok/turn</tspan></text>
  <text x="276" y="302" fill="${accent}" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="18" font-weight="600">${report.cost.contextPercent}% of ${Math.round(report.cost.model.contextWindow / 1000)}K window · ${formatUsd(report.cost.monthlyColdCost)}/mo cold</text>
  <text x="276" y="338" fill="#8c9cb5" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="16">${esc(report.score.verdict)}</text>

  <!-- Summary chips -->
  <g transform="translate(64,378)">
    <rect width="122" height="52" rx="10" fill="#180d10" stroke="#4d1f26"/>
    <text x="16" y="22" fill="#fb8a90" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11">CRITICAL</text>
    <text x="16" y="42" fill="#fb4f59" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="20" font-weight="700">${report.summary.criticalCount}</text>

    <rect x="134" width="122" height="52" rx="10" fill="#181209" stroke="#4d3516"/>
    <text x="150" y="22" fill="#f7ca7b" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11">HIGH</text>
    <text x="150" y="42" fill="#f5a524" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="20" font-weight="700">${report.summary.highCount}</text>

    <rect x="268" width="122" height="52" rx="10" fill="#0d141d" stroke="#223247"/>
    <text x="284" y="22" fill="#9fb2cc" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11">MCP SRV</text>
    <text x="284" y="42" fill="#f1f5f9" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="20" font-weight="700">${report.summary.activeMcpServers}</text>

    <rect x="402" width="122" height="52" rx="10" fill="#0a1816" stroke="#1b433f"/>
    <text x="418" y="22" fill="#7ce9dc" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11">SAVABLE</text>
    <text x="418" y="42" fill="#2dd4bf" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="20" font-weight="700">${formatTokens(report.cost.estimatedWasteTokens)}</text>
  </g>

  ${pillarRows}

  <!-- Divider -->
  <line x1="612" y1="150" x2="612" y2="530" stroke="#1a2230" stroke-width="1"/>

  <!-- Right Panel: Top Burners -->
  <text x="640" y="278" fill="#8fa0b9" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="13" letter-spacing="1.4">TOP ALWAYS-ON BURNERS</text>
  <text x="1136" y="278" text-anchor="end" fill="#5e6f87" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12">TOKENS / TURN</text>
  ${burnerBars || `<text x="640" y="340" fill="#2dd4bf" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="16">No always-on bloat detected.</text>`}

  <!-- Footer -->
  <line x1="64" y1="548" x2="1136" y2="548" stroke="#161e2b" stroke-width="1"/>
  <text x="64" y="582" fill="#6f819b" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="14">Run locally · zero API keys · 0 runtime deps →  <tspan fill="#2dd4bf">npx ctxpulse</tspan></text>
  <text x="1136" y="582" text-anchor="end" fill="#55657d" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="13">github.com/yokelyaooooo/ctxpulse · v${esc(report.version)}</text>
</svg>
`;
}

/**
 * Generates a compact shield badge SVG for embedding in repository READMEs.
 */
export function renderSvgBadge(report: ScanReport): string {
  const accent = gradeColor(report.score.total);
  const leftText = "ctxpulse";
  const rightText = `${report.score.grade} · ${report.score.total}/100 · ${formatTokens(report.cost.alwaysOnTokens)} tok`;
  const leftW = 74;
  const rightW = Math.max(150, Math.round(rightText.length * 7.1 + 22));
  const totalW = leftW + rightW;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="24" viewBox="0 0 ${totalW} 24" role="img" aria-label="${leftText}: ${esc(rightText)}">
  <rect width="${totalW}" height="24" rx="5" fill="#0d121a"/>
  <rect x="${leftW}" width="${rightW}" height="24" rx="5" fill="${accent}"/>
  <rect x="${leftW}" width="8" height="24" fill="${accent}"/>
  <text x="${leftW / 2}" y="16" text-anchor="middle" fill="#e6edf6" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" font-weight="700">${leftText}</text>
  <text x="${leftW + rightW / 2}" y="16" text-anchor="middle" fill="#070a0f" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" font-weight="700">${esc(rightText)}</text>
</svg>
`;
}
