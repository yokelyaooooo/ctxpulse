import { MODEL_PRICING } from "../catalog.js";
import type { ScanReport } from "../types.js";

function safeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderHtml(report: ScanReport): string {
  const payload = safeJsonForScript({
    report,
    models: Object.values(MODEL_PRICING),
  });

  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>ctxpulse — ${escHtml(report.targetLabel)} (${report.score.grade} · ${report.score.total}/100)</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,700;12..96,800&family=IBM+Plex+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />
<style>
  :root {
    --font-display: "Bricolage Grotesque", ui-sans-serif, system-ui, -apple-system, sans-serif;
    --font-mono: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

    --bg: #06090e;
    --bg-grid: rgba(45, 212, 191, 0.035);
    --surface: #0b1018;
    --surface-2: #101723;
    --surface-3: #161f2f;
    --line: #1d2738;
    --line-strong: #2c3b54;
    --ink: #eef2f7;
    --ink-2: #b2bfd2;
    --ink-3: #71829c;

    --teal: #2dd4bf;
    --teal-soft: rgba(45, 212, 191, 0.13);
    --amber: #f5a524;
    --amber-soft: rgba(245, 165, 36, 0.13);
    --red: #fb4f59;
    --red-soft: rgba(251, 79, 89, 0.14);
    --orange: #fb923c;
    --orange-soft: rgba(251, 146, 60, 0.14);
    --blue: #60a5fa;
    --blue-soft: rgba(96, 165, 250, 0.14);
    --shadow: 0 24px 60px rgba(0, 0, 0, 0.48);
  }

  [data-theme="light"] {
    --bg: #f4f1ea;
    --bg-grid: rgba(20, 25, 35, 0.045);
    --surface: #fcfbf8;
    --surface-2: #f1ede4;
    --surface-3: #e7e1d5;
    --line: #d6cfc2;
    --line-strong: #b9b09f;
    --ink: #131822;
    --ink-2: #414c5e;
    --ink-3: #6c7585;

    --teal: #0f766e;
    --teal-soft: rgba(15, 118, 110, 0.1);
    --amber: #b45309;
    --amber-soft: rgba(180, 83, 9, 0.1);
    --red: #be123c;
    --red-soft: rgba(190, 18, 60, 0.1);
    --orange: #c2410c;
    --orange-soft: rgba(194, 65, 12, 0.1);
    --blue: #1d4ed8;
    --blue-soft: rgba(29, 78, 216, 0.1);
    --shadow: 0 18px 40px rgba(20, 25, 35, 0.08);
  }

  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: var(--bg); color: var(--ink); font-family: var(--font-display); }
  body {
    min-height: 100vh;
    background-image:
      linear-gradient(var(--bg-grid) 1px, transparent 1px),
      linear-gradient(90deg, var(--bg-grid) 1px, transparent 1px),
      radial-gradient(ellipse 68% 44% at 14% 0%, rgba(45, 212, 191, 0.10), transparent 70%),
      radial-gradient(ellipse 52% 38% at 90% 10%, rgba(245, 165, 36, 0.07), transparent 68%);
    background-size: 36px 36px, 36px 36px, 100% 100%, 100% 100%;
    padding-bottom: 64px;
  }

  .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
  .shell { max-width: 1320px; margin: 0 auto; padding: 24px 28px; }

  /* Topbar */
  .topbar {
    display: flex; align-items: center; justify-content: space-between; gap: 16px;
    padding: 14px 20px; border: 1px solid var(--line); border-radius: 16px;
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    backdrop-filter: blur(14px);
    position: sticky; top: 14px; z-index: 40;
    box-shadow: var(--shadow);
  }
  .brand { display: flex; align-items: center; gap: 12px; }
  .brand-mark {
    font-family: var(--font-mono); font-weight: 700; font-size: 20px; letter-spacing: -0.04em;
    color: var(--teal); display: flex; align-items: center; gap: 8px;
  }
  .ecg-svg { width: 88px; height: 26px; overflow: visible; }
  .ecg-line {
    fill: none; stroke: var(--teal); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round;
    stroke-dasharray: 220; stroke-dashoffset: 220;
    animation: ecgDraw 2.6s ease-in-out infinite;
  }
  @keyframes ecgDraw {
    0% { stroke-dashoffset: 220; opacity: 0.35; }
    55% { stroke-dashoffset: 0; opacity: 1; }
    100% { stroke-dashoffset: -220; opacity: 0.35; }
  }
  .pill {
    font-family: var(--font-mono); font-size: 11px; padding: 4px 10px; border-radius: 999px;
    border: 1px solid var(--line-strong); color: var(--ink-2); background: var(--surface-2);
    display: inline-flex; align-items: center; gap: 6px;
  }
  .pill.demo { border-color: var(--amber); color: var(--amber); background: var(--amber-soft); }
  .topbar-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .btn {
    font-family: var(--font-mono); font-size: 12px; font-weight: 500;
    padding: 7px 12px; border-radius: 9px; border: 1px solid var(--line-strong);
    background: var(--surface-2); color: var(--ink); cursor: pointer;
    transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
  }
  .btn:hover { border-color: var(--teal); background: var(--surface-3); transform: translateY(-1px); }
  .btn.primary { background: var(--teal); color: #051311; border-color: var(--teal); font-weight: 700; }
  .btn.primary:hover { filter: brightness(1.08); }

  /* Hero Grid */
  .hero {
    display: grid; grid-template-columns: 360px 1fr; gap: 20px; margin-top: 22px;
    animation: rise 0.5s ease both;
  }
  @keyframes rise {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .card {
    background: var(--surface); border: 1px solid var(--line); border-radius: 18px;
    padding: 22px; box-shadow: var(--shadow);
  }
  .eyebrow {
    font-family: var(--font-mono); font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase;
    color: var(--ink-3); display: flex; align-items: center; justify-content: space-between; gap: 12px;
  }
  .eyebrow .sim-controls, .eyebrow .no-caps { text-transform: none; letter-spacing: 0; }

  .score-hero { display: flex; flex-direction: column; justify-content: space-between; gap: 18px; }
  .ring-row { display: flex; align-items: center; gap: 20px; margin-top: 6px; }
  .ring-wrap { position: relative; width: 132px; height: 132px; flex-shrink: 0; }
  .ring-center {
    position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
  }
  .grade-letter { font-size: 46px; font-weight: 800; line-height: 1; letter-spacing: -0.04em; }
  .grade-num { font-family: var(--font-mono); font-size: 12px; color: var(--ink-3); margin-top: 4px; }
  .verdict { font-size: 18px; font-weight: 700; line-height: 1.25; }
  .verdict-sub { font-size: 13px; color: var(--ink-2); margin-top: 6px; line-height: 1.45; }

  .pillars { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .pillar {
    padding: 10px 12px; border-radius: 11px; background: var(--surface-2); border: 1px solid var(--line);
  }
  .pillar-top { display: flex; justify-content: space-between; align-items: baseline; font-family: var(--font-mono); font-size: 11px; color: var(--ink-3); }
  .pillar-val { font-size: 14px; font-weight: 700; color: var(--ink); }
  .bar-track { height: 6px; border-radius: 99px; background: var(--surface-3); overflow: hidden; margin-top: 7px; }
  .bar-fill { height: 100%; border-radius: 99px; transition: width 0.35s cubic-bezier(.22,1,.36,1), background 0.25s; }

  /* Tax Panel */
  .tax-top { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; flex-wrap: wrap; margin-top: 10px; }
  .big-tokens { font-size: 56px; font-weight: 800; line-height: 0.95; letter-spacing: -0.04em; }
  .big-unit { font-family: var(--font-mono); font-size: 16px; color: var(--ink-3); font-weight: 500; margin-left: 6px; }
  .delta-chip {
    display: inline-flex; align-items: center; gap: 6px;
    font-family: var(--font-mono); font-size: 12px; font-weight: 600;
    padding: 5px 10px; border-radius: 999px; background: var(--teal-soft); color: var(--teal);
    border: 1px solid color-mix(in srgb, var(--teal) 40%, transparent);
    margin-left: 12px; vertical-align: middle;
  }
  .delta-chip.hidden { display: none; }
  .sim-controls { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
  select, input[type="range"], input[type="search"] {
    font-family: var(--font-mono); font-size: 12px; background: var(--surface-2); color: var(--ink);
    border: 1px solid var(--line-strong); border-radius: 8px; padding: 6px 10px;
  }
  input[type="range"] { padding: 0; accent-color: var(--teal); width: 110px; }
  input[type="search"] { width: 220px; }

  .ctx-meter { margin-top: 18px; }
  .meter-track {
    height: 16px; border-radius: 8px; background: var(--surface-3); border: 1px solid var(--line);
    overflow: hidden; display: flex;
  }
  .meter-seg { height: 100%; transition: width 0.35s cubic-bezier(.22,1,.36,1); position: relative; }
  .meter-legend {
    display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;
    margin-top: 10px; font-family: var(--font-mono); font-size: 12px; color: var(--ink-2);
  }
  .dot { width: 9px; height: 9px; border-radius: 3px; display: inline-block; margin-right: 6px; }

  .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 20px; }
  .kpi {
    background: var(--surface-2); border: 1px solid var(--line); border-radius: 12px; padding: 13px 14px;
  }
  .kpi-label { font-family: var(--font-mono); font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--ink-3); }
  .kpi-val { font-family: var(--font-mono); font-size: 22px; font-weight: 700; margin-top: 4px; }
  .kpi-sub { font-family: var(--font-mono); font-size: 11px; color: var(--ink-3); margin-top: 2px; }

  /* Two-column workspace */
  .grid-2 { display: grid; grid-template-columns: 1.08fr 0.92fr; gap: 20px; margin-top: 20px; }
  .section-head {
    display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px;
  }
  .section-title { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; }
  .diet-list { display: flex; flex-direction: column; gap: 8px; max-height: 460px; overflow-y: auto; padding-right: 4px; }
  .diet-item {
    display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 12px;
    padding: 11px 13px; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--line);
    cursor: pointer; transition: border-color 0.15s, opacity 0.2s, background 0.15s;
  }
  .diet-item:hover { border-color: var(--line-strong); background: var(--surface-3); }
  .diet-item.off { opacity: 0.45; }
  .diet-item input[type="checkbox"] { width: 17px; height: 17px; accent-color: var(--teal); cursor: pointer; }
  .diet-name { font-family: var(--font-mono); font-size: 13px; font-weight: 600; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .diet-meta { font-family: var(--font-mono); font-size: 11px; color: var(--ink-3); margin-top: 3px; }
  .tag {
    font-family: var(--font-mono); font-size: 10px; font-weight: 600; padding: 2px 6px; border-radius: 5px;
    text-transform: uppercase; letter-spacing: 0.04em;
  }
  .tag.live { background: var(--teal-soft); color: var(--teal); }
  .tag.est { background: var(--amber-soft); color: var(--amber); }
  .tag.file { background: var(--blue-soft); color: var(--blue); }
  .tag.drift { background: var(--red-soft); color: var(--red); }
  .tag.pinned { background: var(--teal-soft); color: var(--teal); }
  .diet-tok { text-align: right; font-family: var(--font-mono); }
  .diet-tok strong { font-size: 14px; }
  .diet-tok div { font-size: 11px; color: var(--ink-3); }

  /* Findings */
  .filters { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin-bottom: 12px; }
  .chip {
    font-family: var(--font-mono); font-size: 11px; padding: 5px 10px; border-radius: 999px;
    border: 1px solid var(--line-strong); background: var(--surface-2); color: var(--ink-2); cursor: pointer;
  }
  .chip.active { background: var(--ink); color: var(--bg); border-color: var(--ink); font-weight: 700; }
  .finding-list { display: flex; flex-direction: column; gap: 9px; max-height: 520px; overflow-y: auto; padding-right: 4px; }
  .finding {
    border: 1px solid var(--line); border-left: 3px solid var(--line-strong); border-radius: 12px;
    padding: 12px 14px; background: var(--surface-2);
  }
  .finding.critical { border-left-color: var(--red); }
  .finding.high { border-left-color: var(--orange); }
  .finding.medium { border-left-color: var(--amber); }
  .finding.low { border-left-color: var(--blue); }
  .finding-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .finding-title { font-size: 14px; font-weight: 700; }
  .sev {
    font-family: var(--font-mono); font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 5px; text-transform: uppercase;
  }
  .sev.critical { background: var(--red-soft); color: var(--red); }
  .sev.high { background: var(--orange-soft); color: var(--orange); }
  .sev.medium { background: var(--amber-soft); color: var(--amber); }
  .sev.low { background: var(--blue-soft); color: var(--blue); }
  .sev.info { background: var(--surface-3); color: var(--ink-2); }
  .finding-msg { font-size: 13px; color: var(--ink-2); margin-top: 5px; line-height: 1.45; }
  .finding-loc {
    font-family: var(--font-mono); font-size: 11px; color: var(--ink-3); margin-top: 6px;
    display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  }
  .snippet {
    margin-top: 8px; padding: 8px 10px; border-radius: 8px; background: var(--bg);
    border: 1px solid var(--line); font-family: var(--font-mono); font-size: 11.5px; color: var(--ink-2);
    overflow-x: auto; white-space: pre-wrap; word-break: break-word;
  }
  .suggestion { font-size: 12px; color: var(--teal); margin-top: 7px; }

  /* Conflicts & Supply Chain */
  .conflict-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 12px; }
  .conflict-card {
    background: var(--surface-2); border: 1px solid var(--line); border-radius: 12px; padding: 14px;
  }
  .conflict-vs { display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; align-items: center; margin-top: 10px; }
  .side {
    background: var(--bg); border: 1px solid var(--line); border-radius: 9px; padding: 8px 10px;
    font-family: var(--font-mono); font-size: 11.5px;
  }
  .side .val { font-weight: 700; color: var(--amber); margin-top: 3px; }
  table { width: 100%; border-collapse: collapse; font-family: var(--font-mono); font-size: 12px; }
  th { text-align: left; color: var(--ink-3); font-weight: 500; padding: 8px 10px; border-bottom: 1px solid var(--line); font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.08em; }
  td { padding: 10px; border-bottom: 1px solid var(--line); vertical-align: middle; }
  tr:last-child td { border-bottom: none; }

  .toast {
    position: fixed; bottom: 22px; right: 24px; padding: 10px 16px; border-radius: 10px;
    background: var(--teal); color: #051311; font-family: var(--font-mono); font-size: 12px; font-weight: 700;
    opacity: 0; pointer-events: none; transform: translateY(8px); transition: all 0.2s ease; z-index: 90;
  }
  .toast.show { opacity: 1; transform: translateY(0); }

  .footer {
    margin-top: 28px; text-align: center; font-family: var(--font-mono); font-size: 12px; color: var(--ink-3);
  }
  .footer a { color: var(--teal); text-decoration: none; }

  @media (max-width: 980px) {
    .hero, .grid-2 { grid-template-columns: 1fr; }
    .kpi-row { grid-template-columns: repeat(2, 1fr); }
    .topbar { flex-direction: column; align-items: flex-start; }
  }
</style>
</head>
<body>
<div class="shell">
  <header class="topbar">
    <div class="brand">
      <div class="brand-mark">
        <span>ctxpulse</span>
        <svg class="ecg-svg" viewBox="0 0 110 26" aria-hidden="true">
          <polyline id="ecgLine" class="ecg-line" points="0,14 26,14 36,14 44,4 54,24 64,9 72,14 110,14"/>
        </svg>
      </div>
      <span class="pill">${escHtml(report.targetLabel)}</span>
      ${report.demoMode ? `<span class="pill demo">DEMO WORKSPACE</span>` : ""}
      <span class="pill">${report.agentsDetected.length} agents · ${report.durationMs}ms</span>
    </div>
    <div class="topbar-actions">
      <button class="btn" id="btnCopyPlan">Copy Fix Plan</button>
      <button class="btn" id="btnExportJson">Export JSON</button>
      <button class="btn" id="btnTheme">Light / Dark</button>
    </div>
  </header>

  <section class="hero">
    <div class="card score-hero">
      <div>
        <div class="eyebrow"><span>Agent Stack Health</span><span class="mono no-caps">v${escHtml(report.version)}</span></div>
        <div class="ring-row">
          <div class="ring-wrap">
            <svg width="132" height="132" viewBox="0 0 132 132">
              <circle cx="66" cy="66" r="54" fill="none" stroke="var(--surface-3)" stroke-width="11"/>
              <circle id="scoreRing" cx="66" cy="66" r="54" fill="none" stroke="var(--teal)" stroke-width="11" stroke-linecap="round"
                stroke-dasharray="339.3" stroke-dashoffset="339.3" transform="rotate(-90 66 66)"
                style="transition: stroke-dashoffset 0.55s cubic-bezier(.22,1,.36,1), stroke 0.25s;"/>
            </svg>
            <div class="ring-center">
              <div id="gradeLetter" class="grade-letter">—</div>
              <div id="gradeNum" class="grade-num">0 / 100</div>
            </div>
          </div>
          <div>
            <div id="verdictText" class="verdict">Evaluating…</div>
            <div id="verdictSub" class="verdict-sub">Zero API keys · 100% local scan.</div>
          </div>
        </div>
      </div>
      <div class="pillars" id="pillarsBox"></div>
    </div>

    <div class="card">
      <div class="eyebrow">
        <span>Always-On Context Tax (loaded before you type "hello")</span>
        <div class="sim-controls">
          <select id="modelSelect" title="Pricing Model"></select>
          <label class="mono" style="font-size:11px;color:var(--ink-3);display:flex;align-items:center;gap:6px;">
            <span id="turnsLabel">40 turns/d</span>
            <input id="turnsRange" type="range" min="10" max="150" step="5" value="${report.cost.turnsPerDay}" />
          </label>
        </div>
      </div>

      <div class="tax-top">
        <div>
          <span id="bigTokens" class="big-tokens">0</span><span class="big-unit">tok / turn</span>
          <span id="deltaChip" class="delta-chip hidden"></span>
        </div>
        <div class="sim-controls">
          <button class="btn primary" id="btnOptimize">Simulate Lean Diet</button>
          <button class="btn" id="btnResetSim">Reset All</button>
        </div>
      </div>

      <div class="ctx-meter">
        <div class="meter-track">
          <div id="segMcp" class="meter-seg" style="background:var(--amber);width:0%;" title="MCP Tool Schemas"></div>
          <div id="segRules" class="meter-seg" style="background:var(--blue);width:0%;" title="Always-On Instructions & Rules"></div>
          <div id="segSkills" class="meter-seg" style="background:var(--teal);width:0%;" title="Skill Frontmatter"></div>
        </div>
        <div class="meter-legend">
          <span>
            <i class="dot" style="background:var(--amber)"></i>MCP Schemas <strong id="legMcp">0</strong>
            &nbsp;&nbsp;
            <i class="dot" style="background:var(--blue)"></i>Rules <strong id="legRules">0</strong>
            &nbsp;&nbsp;
            <i class="dot" style="background:var(--teal)"></i>Skill Index <strong id="legSkills">0</strong>
          </span>
          <span id="windowPct" class="mono">0% of 200K window</span>
        </div>
      </div>

      <div class="kpi-row">
        <div class="kpi">
          <div class="kpi-label">Monthly Cold Cost</div>
          <div id="kpiCold" class="kpi-val" style="color:var(--amber)">$0</div>
          <div id="kpiColdSub" class="kpi-sub">0 turns/mo</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Monthly Cached (85%)</div>
          <div id="kpiWarm" class="kpi-val">$0</div>
          <div class="kpi-sub">Realistic session TTL</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Active Findings</div>
          <div id="kpiFindings" class="kpi-val" style="color:var(--red)">0</div>
          <div id="kpiFindingsSub" class="kpi-sub">0 crit · 0 high</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Active MCP Servers</div>
          <div id="kpiMcp" class="kpi-val">0</div>
          <div id="kpiMcpSub" class="kpi-sub">0 est. tools</div>
        </div>
      </div>
    </div>
  </section>

  <section class="grid-2">
    <div class="card">
      <div class="section-head">
        <div>
          <div class="section-title">What-If Token Diet Simulator</div>
          <div class="mono" style="font-size:11px;color:var(--ink-3);margin-top:2px;">Toggle off MCP servers or instruction files to preview instant savings</div>
        </div>
        <span class="pill" id="enabledCount">0 active</span>
      </div>
      <div class="diet-list" id="dietList"></div>
    </div>

    <div class="card">
      <div class="section-head">
        <div>
          <div class="section-title">Security, Injection & Drift Findings</div>
          <div class="mono" style="font-size:11px;color:var(--ink-3);margin-top:2px;">All detected secret values are redacted in memory before export</div>
        </div>
        <input id="findingSearch" type="search" placeholder="Filter file, rule, secret…" />
      </div>
      <div class="filters" id="sevFilters"></div>
      <div class="finding-list" id="findingList"></div>
    </div>
  </section>

  <section class="card" style="margin-top:20px;" id="conflictSection">
    <div class="section-head">
      <div class="section-title">Rule Conflicts & Cross-File Duplication</div>
      <span class="pill" id="conflictBadge">0 items</span>
    </div>
    <div class="conflict-grid" id="conflictGrid"></div>
  </section>

  <section class="card" style="margin-top:20px;">
    <div class="section-head">
      <div>
        <div class="section-title">MCP Supply Chain & Rug-Pull Lockfile Matrix</div>
        <div class="mono" style="font-size:11px;color:var(--ink-3);margin-top:2px;">Run <code style="color:var(--teal)">npx ctxpulse lock --probe</code> to pin exact SHA-256 tool schemas</div>
      </div>
      <button class="btn" id="btnCopyLock">Copy lock command</button>
    </div>
    <div style="overflow-x:auto;">
      <table>
        <thead>
          <tr>
            <th>Server</th>
            <th>Agent</th>
            <th>Transport</th>
            <th>Version Pin</th>
            <th>Lock Status</th>
            <th>Tools</th>
            <th style="text-align:right;">Tokens / Turn</th>
          </tr>
        </thead>
        <tbody id="mcpTableBody"></tbody>
      </table>
    </div>
  </section>

  <footer class="footer">
    Generated 100% locally with zero API keys by <a href="https://github.com/yokelyaooooo/ctxpulse" target="_blank" rel="noreferrer">ctxpulse</a> v${escHtml(report.version)} · 0 runtime dependencies
  </footer>
</div>
<div class="toast" id="toast">Copied!</div>

<script id="ctxpulse-data" type="application/json">${payload}</script>
<script>
(() => {
  const { report, models } = JSON.parse(document.getElementById("ctxpulse-data").textContent);

  const fmtTok = (n) => {
    if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (n >= 1e4) return (n / 1e3).toFixed(1) + "k";
    if (n >= 1e3) return (n / 1e3).toFixed(2) + "k";
    return String(Math.round(n));
  };
  const fmtUsd = (n) => {
    if (n === 0) return "$0.00";
    if (n < 0.01) return "$" + n.toFixed(4);
    if (n < 10) return "$" + n.toFixed(2);
    if (n < 1000) return "$" + n.toFixed(1);
    return "$" + Math.round(n).toLocaleString("en-US");
  };
  const esc = (s) => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const showToast = (msg) => {
    const t = document.getElementById("toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._tid); t._tid = setTimeout(() => t.classList.remove("show"), 2000);
  };

  // Interactive simulator state
  const alwaysOnItems = report.tokenSources.filter((t) => t.alwaysOn && t.tokens > 0);
  const disabledIds = new Set();
  let selectedModel = models.find((m) => m.id === report.cost.model.id) || models[0];
  let turnsPerDay = report.cost.turnsPerDay;
  let activeSev = "all";
  let searchQuery = "";

  // Populate model selector
  const modelSel = document.getElementById("modelSelect");
  models.forEach((m) => {
    const opt = document.createElement("option");
    opt.value = m.id;
    opt.textContent = m.label + " (" + Math.round(m.contextWindow / 1000) + "K)";
    if (m.id === selectedModel.id) opt.selected = true;
    modelSel.appendChild(opt);
  });
  modelSel.addEventListener("change", () => {
    selectedModel = models.find((m) => m.id === modelSel.value) || models[0];
    renderAll();
  });

  const turnsRange = document.getElementById("turnsRange");
  turnsRange.addEventListener("input", () => {
    turnsPerDay = Number(turnsRange.value);
    document.getElementById("turnsLabel").textContent = turnsPerDay + " turns/d";
    renderMetrics();
  });

  const mcpToolsById = new Map(report.mcpServers.map((s) => ["mcp:" + s.id, s.toolCount]));
  function computeSimulated() {
    let mcpTok = 0, ruleTok = 0, skillTok = 0, activeMcp = 0, activeTools = 0;
    for (const item of alwaysOnItems) {
      if (disabledIds.has(item.id)) continue;
      if (item.kind === "mcp") { mcpTok += item.tokens; activeMcp++; activeTools += (mcpToolsById.get(item.id) || 0); }
      else if (item.kind === "skill-frontmatter") skillTok += item.tokens;
      else ruleTok += item.tokens;
    }
    const totalTok = mcpTok + ruleTok + skillTok;
    const baseTok = alwaysOnItems.reduce((s, i) => s + i.tokens, 0);
    const savedTok = Math.max(0, baseTok - totalTok);
    const pct = Number(((totalTok / selectedModel.contextWindow) * 100).toFixed(1));
    const monthlyTurns = turnsPerDay * report.cost.workDaysPerMonth;
    const coldMo = (totalTok / 1e6) * selectedModel.inputPer1M * monthlyTurns;
    const warmMo = ((totalTok * 0.15 / 1e6) * selectedModel.inputPer1M + (totalTok * 0.85 / 1e6) * selectedModel.cacheReadPer1M) * monthlyTurns;
    const savedColdMo = (savedTok / 1e6) * selectedModel.inputPer1M * monthlyTurns;

    // Recompute efficiency pillar live while keeping security/supplyChain/hygiene anchored
    let eff = 30;
    if (pct > 30) eff -= 24; else if (pct > 20) eff -= 18; else if (pct > 12) eff -= 12; else if (pct > 7) eff -= 6; else if (pct > 4) eff -= 2;
    const bloatCount = report.findings.filter((f) => f.category === "bloat").length;
    eff = Math.max(0, eff - Math.min(6, bloatCount * 2));

    const secP = report.score.pillars.find((p) => p.key === "security").score;
    const supP = report.score.pillars.find((p) => p.key === "supplyChain").score;
    const hygP = report.score.pillars.find((p) => p.key === "hygiene").score;
    const totalScore = Math.max(0, Math.min(100, eff + secP + supP + hygP));
    let grade = "F";
    if (totalScore >= 95) grade = "A+";
    else if (totalScore >= 85) grade = "A";
    else if (totalScore >= 72) grade = "B";
    else if (totalScore >= 55) grade = "C";
    else if (totalScore >= 35) grade = "D";

    return { mcpTok, ruleTok, skillTok, totalTok, savedTok, savedColdMo, pct, monthlyTurns, coldMo, warmMo, eff, secP, supP, hygP, totalScore, grade, activeMcp, activeTools };
  }

  function renderMetrics() {
    const s = computeSimulated();
    const accent = s.totalScore >= 80 ? "var(--teal)" : s.totalScore >= 55 ? "var(--amber)" : "var(--red)";
    const ring = document.getElementById("scoreRing");
    ring.style.stroke = accent;
    ring.style.strokeDashoffset = (339.3 * (1 - s.totalScore / 100)).toFixed(1);
    document.getElementById("ecgLine").style.stroke = accent;

    const gl = document.getElementById("gradeLetter");
    gl.textContent = s.grade; gl.style.color = accent;
    document.getElementById("gradeNum").textContent = s.totalScore + " / 100";
    document.getElementById("verdictText").textContent = report.score.verdict;
    document.getElementById("verdictSub").textContent = disabledIds.size
      ? "Simulated after toggling off " + disabledIds.size + " item(s)."
      : report.summary.totalFiles + " files · " + report.summary.activeMcpServers + " active MCP · " + report.summary.criticalCount + " critical";

    const pillarsData = [
      { label: "Efficiency", val: s.eff, max: 30 },
      { label: "Security", val: s.secP, max: 35 },
      { label: "Supply Chain", val: s.supP, max: 20 },
      { label: "Rule Hygiene", val: s.hygP, max: 15 },
    ];
    document.getElementById("pillarsBox").innerHTML = pillarsData.map((p) => {
      const r = p.val / p.max;
      const col = r >= 0.8 ? "var(--teal)" : r >= 0.5 ? "var(--amber)" : "var(--red)";
      return '<div class="pillar"><div class="pillar-top"><span>' + p.label + '</span><span class="pillar-val" style="color:' + col + '">' + p.val + '/' + p.max + '</span></div>' +
             '<div class="bar-track"><div class="bar-fill" style="width:' + Math.round(r * 100) + '%;background:' + col + '"></div></div></div>';
    }).join("");

    document.getElementById("bigTokens").textContent = fmtTok(s.totalTok);
    const delta = document.getElementById("deltaChip");
    if (s.savedTok > 0) {
      delta.classList.remove("hidden");
      delta.textContent = "↓ Saved " + fmtTok(s.savedTok) + " tok · " + fmtUsd(s.savedColdMo) + "/mo";
    } else {
      delta.classList.add("hidden");
    }

    const win = selectedModel.contextWindow;
    document.getElementById("segMcp").style.width = Math.min(100, (s.mcpTok / win) * 100).toFixed(2) + "%";
    document.getElementById("segRules").style.width = Math.min(100, (s.ruleTok / win) * 100).toFixed(2) + "%";
    document.getElementById("segSkills").style.width = Math.min(100, (s.skillTok / win) * 100).toFixed(2) + "%";
    document.getElementById("legMcp").textContent = fmtTok(s.mcpTok);
    document.getElementById("legRules").textContent = fmtTok(s.ruleTok);
    document.getElementById("legSkills").textContent = fmtTok(s.skillTok);
    document.getElementById("windowPct").textContent = s.pct + "% of " + Math.round(win / 1000) + "K window";

    document.getElementById("kpiCold").textContent = fmtUsd(s.coldMo);
    document.getElementById("kpiColdSub").textContent = s.monthlyTurns.toLocaleString("en-US") + " turns/mo";
    document.getElementById("kpiWarm").textContent = fmtUsd(s.warmMo);
    document.getElementById("kpiFindings").textContent = String(report.findings.length);
    document.getElementById("kpiFindingsSub").textContent = report.summary.criticalCount + " crit · " + report.summary.highCount + " high";
    document.getElementById("kpiMcp").textContent = String(s.activeMcp);
    document.getElementById("kpiMcpSub").textContent = s.activeTools + " active tools";
    document.getElementById("enabledCount").textContent = (alwaysOnItems.length - disabledIds.size) + "/" + alwaysOnItems.length + " active";
  }

  function renderDietList() {
    const box = document.getElementById("dietList");
    if (!alwaysOnItems.length) {
      box.innerHTML = '<div class="mono" style="color:var(--teal);font-size:13px;padding:12px;">Zero always-on context items detected.</div>';
      return;
    }
    box.innerHTML = alwaysOnItems.map((item) => {
      const off = disabledIds.has(item.id);
      const badgeCls = item.kind === "mcp" ? (item.estimated ? "est" : "live") : "file";
      const badgeTxt = item.kind === "mcp" ? (item.estimated ? "EST" : "LIVE") : item.kind.replace("skill-frontmatter", "SKILL");
      const tokCol = item.tokens >= 5000 ? "var(--red)" : item.tokens >= 2000 ? "var(--amber)" : "var(--teal)";
      const monthlyCold = (item.tokens / 1e6) * selectedModel.inputPer1M * turnsPerDay * report.cost.workDaysPerMonth;
      return '<label class="diet-item ' + (off ? "off" : "") + '" data-id="' + esc(item.id) + '">' +
        '<input type="checkbox" ' + (off ? "" : "checked") + ' />' +
        '<div><div class="diet-name">' + esc(item.label) + ' <span class="tag ' + badgeCls + '">' + badgeTxt + '</span></div>' +
        '<div class="diet-meta">' + esc(item.agent) + ' · ' + esc(item.detail) + '</div></div>' +
        '<div class="diet-tok"><strong style="color:' + (off ? "var(--ink-3)" : tokCol) + '">' + fmtTok(item.tokens) + '</strong><div>' + fmtUsd(monthlyCold) + '/mo</div></div>' +
      '</label>';
    }).join("");

    box.querySelectorAll(".diet-item").forEach((el) => {
      const id = el.getAttribute("data-id");
      el.querySelector("input").addEventListener("change", (e) => {
        if (e.target.checked) disabledIds.delete(id);
        else disabledIds.add(id);
        el.classList.toggle("off", !e.target.checked);
        renderMetrics();
      });
    });
  }

  function renderFindings() {
    const counts = {
      all: report.findings.length,
      critical: report.summary.criticalCount,
      high: report.summary.highCount,
      medium: report.summary.mediumCount,
      low: report.summary.lowCount + report.summary.infoCount,
    };
    const fBox = document.getElementById("sevFilters");
    fBox.innerHTML = ["all", "critical", "high", "medium", "low"].map((k) =>
      '<button class="chip ' + (activeSev === k ? "active" : "") + '" data-sev="' + k + '">' + k.toUpperCase() + ' (' + counts[k] + ')</button>'
    ).join("");
    fBox.querySelectorAll(".chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSev = btn.getAttribute("data-sev");
        renderFindings();
      });
    });

    const sevOrder = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
    const q = searchQuery.trim().toLowerCase();
    const list = report.findings
      .filter((f) => {
        if (activeSev === "low") return f.severity === "low" || f.severity === "info";
        if (activeSev !== "all" && f.severity !== activeSev) return false;
        if (q) {
          const hay = (f.title + " " + f.message + " " + f.ruleId + " " + f.displayFile + " " + f.category).toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);

    const box = document.getElementById("findingList");
    if (!list.length) {
      box.innerHTML = '<div class="mono" style="color:var(--teal);font-size:13px;padding:12px;">No findings match the current filter.</div>';
      return;
    }
    box.innerHTML = list.map((f) => {
      const loc = f.line ? f.displayFile + ":" + f.line : f.displayFile;
      return '<article class="finding ' + esc(f.severity) + '">' +
        '<div class="finding-head"><span class="finding-title">' + esc(f.title) + '</span><span class="sev ' + esc(f.severity) + '">' + esc(f.severity) + '</span></div>' +
        '<div class="finding-msg">' + esc(f.message) + '</div>' +
        '<div class="finding-loc"><span>' + esc(loc) + '</span><span>·</span><span>' + esc(f.ruleId) + '</span><span>·</span><span>' + esc(f.agent) + '</span></div>' +
        (f.snippet ? '<div class="snippet">' + esc(f.snippet) + '</div>' : '') +
        '<div class="suggestion">→ ' + esc(f.suggestion) + '</div>' +
      '</article>';
    }).join("");
  }

  function renderConflicts() {
    const grid = document.getElementById("conflictGrid");
    const total = report.conflicts.length + report.duplicates.length;
    document.getElementById("conflictBadge").textContent = total + " item" + (total === 1 ? "" : "s");
    if (!total) {
      document.getElementById("conflictSection").style.display = "none";
      return;
    }
    const conflictCards = report.conflicts.map((c) =>
      '<div class="conflict-card">' +
        '<div class="eyebrow"><span style="color:var(--orange)">Rule Conflict</span><span>' + esc(c.topic) + '</span></div>' +
        '<div class="conflict-vs">' +
          '<div class="side"><div style="color:var(--ink-3)">' + esc(c.displayFileA) + ':' + c.lineA + '</div><div class="val">' + esc(c.valueA) + '</div></div>' +
          '<span class="mono" style="color:var(--ink-3);font-weight:700;">VS</span>' +
          '<div class="side"><div style="color:var(--ink-3)">' + esc(c.displayFileB) + ':' + c.lineB + '</div><div class="val">' + esc(c.valueB) + '</div></div>' +
        '</div>' +
        '<div class="suggestion" style="margin-top:9px;">→ ' + esc(c.suggestion) + '</div>' +
      '</div>'
    );
    const dupCards = report.duplicates.map((d) =>
      '<div class="conflict-card">' +
        '<div class="eyebrow"><span style="color:var(--amber)">Duplicated Block</span><span>' + fmtTok(d.wastedTokens) + ' wasted tok</span></div>' +
        '<div class="mono" style="font-size:11px;color:var(--ink-2);margin-top:8px;">' + d.displayFiles.map(esc).join("  ⇄  ") + '</div>' +
        '<div class="snippet">' + esc(d.preview) + '…</div>' +
      '</div>'
    );
    grid.innerHTML = conflictCards.concat(dupCards).join("");
  }

  function renderMcpTable() {
    const tbody = document.getElementById("mcpTableBody");
    if (!report.mcpServers.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="color:var(--ink-3);">No MCP servers configured.</td></tr>';
      return;
    }
    tbody.innerHTML = report.mcpServers.map((s) => {
      const pinTag = s.isPinnedVersion ? '<span class="tag pinned">PINNED</span>' : '<span class="tag est">UNPINNED</span>';
      const lockTag = s.drifted
        ? '<span class="tag drift">DRIFTED</span>'
        : s.pinned
          ? '<span class="tag pinned">LOCKED</span>'
          : '<span class="tag file">UNLOCKED</span>';
      const modeTag = s.probeStatus === "probed" ? '<span class="tag live">LIVE</span>' : '<span class="tag est">EST</span>';
      return '<tr>' +
        '<td><strong>' + esc(s.name) + '</strong><div style="font-size:10.5px;color:var(--ink-3);">' + esc(s.displaySource) + '</div></td>' +
        '<td>' + esc(s.agent) + '</td>' +
        '<td>' + esc(s.transport) + '</td>' +
        '<td>' + pinTag + '</td>' +
        '<td>' + lockTag + (s.driftSummary ? '<div style="font-size:10px;color:var(--red);margin-top:2px;">' + esc(s.driftSummary) + '</div>' : '') + '</td>' +
        '<td>' + s.toolCount + ' ' + modeTag + '</td>' +
        '<td style="text-align:right;font-weight:700;color:' + (s.alwaysOnTokens >= 5000 ? "var(--red)" : s.alwaysOnTokens >= 2000 ? "var(--amber)" : "var(--teal)") + '">' + fmtTok(s.alwaysOnTokens) + '</td>' +
      '</tr>';
    }).join("");
  }

  function renderAll() {
    renderMetrics();
    renderDietList();
    renderFindings();
    renderConflicts();
    renderMcpTable();
  }

  document.getElementById("findingSearch").addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderFindings();
  });

  document.getElementById("btnOptimize").addEventListener("click", () => {
    disabledIds.clear();
    const sorted = [...alwaysOnItems].filter((i) => i.kind === "mcp" && i.tokens >= 3000).sort((a, b) => b.tokens - a.tokens);
    sorted.slice(0, 3).forEach((i) => disabledIds.add(i.id));
    renderDietList();
    renderMetrics();
    showToast("Simulated disabling top " + Math.min(3, sorted.length) + " heavy MCP servers");
  });

  document.getElementById("btnResetSim").addEventListener("click", () => {
    disabledIds.clear();
    renderDietList();
    renderMetrics();
    showToast("Simulation reset");
  });

  document.getElementById("btnTheme").addEventListener("click", () => {
    const html = document.documentElement;
    html.dataset.theme = html.dataset.theme === "dark" ? "light" : "dark";
  });

  document.getElementById("btnCopyPlan").addEventListener("click", async () => {
    const off = alwaysOnItems.filter((i) => disabledIds.has(i.id));
    const lines = [
      "# ctxpulse Pruning Plan — " + report.targetLabel,
      "",
      off.length
        ? "Disable / replace with lean CLI wrappers:\\n" + off.map((i) => "- " + i.label + " (" + fmtTok(i.tokens) + " tok/turn)").join("\\n")
        : "Toggle off bloated items in the simulator to build a pruning plan.",
      "",
      "Run locally:",
      "  npx ctxpulse --fix",
      "  npx ctxpulse lock --probe",
    ];
    try { await navigator.clipboard.writeText(lines.join("\\n")); showToast("Copied pruning plan!"); }
    catch { showToast("Clipboard unavailable"); }
  });

  document.getElementById("btnCopyLock").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText("npx ctxpulse lock --probe"); showToast("Copied command!"); }
    catch { showToast("Clipboard unavailable"); }
  });

  document.getElementById("btnExportJson").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ctxpulse-report.json";
    a.click();
    showToast("Downloaded ctxpulse-report.json");
  });

  renderAll();
})();
</script>
</body>
</html>
`;
}
