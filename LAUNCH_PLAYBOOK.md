# ctxpulse Launch Playbook (Path to 10,000 Organic Stars)

> No automated tool can force 10,000 stars — organic stars come from a real "aha!" product hitting the right developer communities at the right moment, backed by fast PR merges and steady releases. Here is the exact ready-to-use launch kit.

---

## 1. Hacker News (`Show HN`)

- **Title:** `Show HN: ctxpulse – See what your AI coding agents burn before you type "hello"`
- **URL:** `https://github.com/yokelyaooooo/ctxpulse`
- **First comment:**
  > I realized my MCP servers + duplicated `CLAUDE.md`/`AGENTS.md`/`.cursorrules` were loading tens of thousands of tokens on every single turn — plus unpinned `npx @latest` runners, conflicting directives (`pnpm` vs `npm`), and zero visibility into hidden Unicode injections or MCP tool description mutations.
  >
  > So I built **ctxpulse** — a zero-runtime-dependency, 100% local CLI that audits 11+ AI coding agents (Claude Code, Codex CLI, Gemini CLI, Antigravity, Cursor, Windsurf, Copilot, Cline, OpenCode, Aider, Continue, Kiro) in <100ms:
  >
  > - Always-on token tax + cold vs cached monthly `$` estimate
  > - Opt-in live MCP `tools/list` probe (stdio + Streamable HTTP) with SHA-256 lockfile (`lock` / `verify`) to catch rug-pull schema mutations
  > - Secret scanner with mandatory in-memory redaction (never writes raw values to reports)
  > - Invisible Unicode Tag-character smuggling decoder + safe `--fix` with backups
  > - Cross-file rule conflicts, duplicates, dead paths & stale `package.json` scripts
  > - Self-contained HTML dashboard with a live What-If Token Diet Simulator + SVG Health Card + SARIF 2.1.0
  >
  > Try the built-in synthetic demo workspace: `npx https://github.com/yokelyaooooo/ctxpulse/releases/download/v0.1.0/ctxpulse-0.1.0.tgz --demo` (or clone & `npm test && node dist/cli.js --demo`). Happy to take feedback on agent paths and detection rules!

---

## 2. X / Twitter Launch Thread

- **Tweet 1 (attach `assets/demo.mp4` or `assets/hero-card.png`):**
  > Your AI coding agents are burning 20–35% of your 200K context window BEFORE you even type "hello".
  >
  > Meet **ctxpulse** — a 0-dependency, 100% local vitals & security X-ray for Claude Code, Codex, Cursor, Gemini CLI, Windsurf & Copilot.
  >
  > `npx https://github.com/yokelyaooooo/ctxpulse/releases/download/v0.1.0/ctxpulse-0.1.0.tgz --demo`
  >
  > 🧵 What it catches in <100ms:
- **Tweet 2 (attach `assets/dashboard-optimized.png`):**
  > Toggle off bloated MCP servers in the interactive What-If Token Diet Simulator and watch your always-on token tax & monthly bill plummet live.
  >
  > Runs 100% offline. Zero API keys.
- **Tweet 3 (attach `assets/terminal-demo.png`):**
  > Security & drift checks built right in:
  > • Redacted secret scanner (13+ patterns)
  > • Invisible Unicode Tag-char smuggling decoder + safe `--fix`
  > • Live MCP `tools/list` SHA-256 lockfile against rug pulls
  > • Conflicting `CLAUDE.md` vs `AGENTS.md` rules, dead paths & stale scripts
  > • SARIF 2.1.0 for GitHub Code Scanning

---

## 3. Reddit / Chinese Communities

- **Subreddits:** `r/ClaudeAI`, `r/cursor`, `r/LocalLLaMA`, `r/programming` (follow each subreddit's self-promotion rules!)
- **Chinese dev communities:** V2EX（分享创造）、掘金、少数派、知乎、阮一峰科技爱好者周刊投稿（`ruanyf/weekly`）
- **Curated awesome-lists (submit clean, minimal PRs!):**
  - `awesome-mcp-servers` (tooling/security section)
  - `awesome-claude-code`
  - `awesome-cursorrules`
  - `awesome-ai-coding-tools`

---

## 4. High-Leverage Roadmap Releases (Drive Repeat Visits!)

1. **`v0.2.0` — npm Publish + `npx ctxpulse` one-liner** (shortest friction possible!).
2. **`v0.3.0` — Expanded live-benchmarked MCP token registry** (publish real measured tool counts & schema bytes for the top 50 public MCP servers — huge shareable benchmark table!).
3. **`v0.4.0` — GitHub Action Marketplace wrapper + PR sticky comment bot**.
4. **`v0.5.0` — `--fix-import` auto-consolidator** (safely migrates duplicated `CLAUDE.md`/`AGENTS.md` rules into single-source `@AGENTS.md`!).
5. **`v0.6.0` — VS Code / Cursor status bar extension** showing always-on token tax live in the corner of your editor!
