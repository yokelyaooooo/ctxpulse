<div align="center">

<img src="./assets/hero-card.svg" alt="ctxpulse — The vitals & security X-ray for your AI coding agents" width="100%" />

<br />

# ctxpulse

**The vitals & security X-ray for your AI coding agents.**

Find out how many **always-on tokens**, **monthly dollars**, **secret leaks**, **hidden prompt injections**, **rule conflicts**, and **MCP rug-pulls** sit inside your stack *before you even type `"hello"`*.

[![CI](https://github.com/yokelyaooooo/ctxpulse/actions/workflows/ci.yml/badge.svg)](https://github.com/yokelyaooooo/ctxpulse/actions/workflows/ci.yml)
![ctxpulse score](./assets/badge.svg)
[![License: MIT](https://img.shields.io/badge/license-MIT-2dd4bf.svg)](./LICENSE)
[![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-0f766e.svg)](https://nodejs.org)
[![Runtime deps: 0](https://img.shields.io/badge/runtime%20deps-0-2dd4bf.svg)](./package.json)

**English** · [简体中文](./README.zh-CN.md) · [Demo Video (MP4)](./assets/demo.mp4) · [Launch Playbook](./LAUNCH_PLAYBOOK.md)

```bash
# Try it right now in 1 second (zero API keys, safe built-in demo workspace)
npx https://github.com/yokelyaooooo/ctxpulse/releases/download/v0.1.0/ctxpulse-0.1.0.tgz --demo
```

</div>

---

## See it in action

<div align="center">
  <img src="./assets/demo.gif" alt="ctxpulse end-to-end demo: terminal audit, interactive HTML dashboard, What-If Token Diet simulator, critical filter, and Paper Lab light theme" width="100%" />
  <br />
  <sub>
    Full HD recording: <a href="./assets/demo.mp4"><strong>assets/demo.mp4</strong></a> (551 KB · H.264) · Interactive HTML report runs 100% offline in any browser
  </sub>
</div>

---

## Why `ctxpulse`?

Every MCP server you connect dumps its tool JSON schemas into your model's context window **on every single turn** — even when you never call them. Add duplicated `CLAUDE.md` / `AGENTS.md` / `GEMINI.md` / `.cursorrules`, unpinned `npx @latest` runners, and community `SKILL.md` files, and suddenly:

- **20%–35% of your 200K context window is burned before you type `"hello"`** (slowing replies, causing context rot, and quietly costing **$50–$150+/mo** per seat).
- **Secrets sit in plaintext** inside `.mcp.json` or `claude_desktop_config.json`.
- **Invisible Unicode Tag characters & HTML comments** smuggle prompt injections right past code review.
- **Conflicting rules** (`CLAUDE.md` says `pnpm` + `spaces`, `AGENTS.md` says `npm` + `tabs`) fight each other every session.
- **MCP "rug pulls"** silently mutate tool descriptions and schemas after you approved them.

Existing tools are fragmented single-purpose scripts — one checks schema bytes, another scans `SKILL.md`, another checks dead paths. **`ctxpulse` unifies all of them into one instant, zero-dependency CLI with an interactive dashboard and cryptographic lockfile.**

| Capability | Fragmented single scripts | `ctxpulse` |
| :--- | :---: | :---: |
| Always-on context tax + cold/cached monthly `$` | Partial | ✅ **11+ agents, 6 pricing models** |
| Live MCP `tools/list` probe (stdio + Streamable HTTP) | Rarely | ✅ **Exact UTF-8 bytes & SHA-256** |
| **MCP rug-pull lockfile** (`lock` / `verify`) | Rare | ✅ **Tool-level diff & CI gate** |
| Secret scanner with **guaranteed in-memory redaction** | Partial | ✅ **13+ patterns, never leaks raw** |
| Hidden Unicode / Tag-character injection decoder | Separate tool | ✅ **Decodes payload + safe `--fix`** |
| Cross-file rule conflicts, duplicates & dead paths | Separate tool | ✅ **Side-by-side comparison** |
| Interactive **What-If Token Diet Simulator** HTML UI | ❌ | ✅ **Dark/Light, live recalculation** |
| Shareable SVG Health Card + Shield Badge + SARIF 2.1.0 | ❌ | ✅ **Built-in** |
| **Zero runtime dependencies** | Rarely | ✅ **`0` dependencies** |

---

## Screenshots

### Terminal Audit (`npx ctxpulse --demo`)
<img src="./assets/terminal-demo.png" alt="ctxpulse terminal output" width="100%" />

### Interactive Dashboard — Obsidian Telemetry (Dark)
<img src="./assets/dashboard-dark.png" alt="ctxpulse interactive HTML dashboard dark mode" width="100%" />

### Live "What-If" Token Diet Simulator (After 1 Click: −24.4k tok/turn · −$64.4/mo)
<table>
  <tr>
    <td width="50%">
      <img src="./assets/dashboard-optimized.png" alt="ctxpulse after clicking Simulate Lean Diet" width="100%" />
      <p align="center"><sub><strong>After disabling top 3 heavy MCP servers</strong> — live recalculation of tokens, active tools, cost, and grade</sub></p>
    </td>
    <td width="50%">
      <img src="./assets/dashboard-light.png" alt="ctxpulse Paper Lab light theme" width="100%" />
      <p align="center"><sub><strong>Paper Lab light theme</strong> — instant filter to <code>CRITICAL</code> findings & full light/dark toggle</sub></p>
    </td>
  </tr>
</table>

---

## Supported AI Coding Agents (Auto-Discovered)

`ctxpulse` discovers both **project-level** and **global user-level** configs (global scan is off by default in `--ci` mode).

| Agent / Tool | Project Files | Global Configs |
| :--- | :--- | :--- |
| **Claude Code** | `CLAUDE.md`, `CLAUDE.local.md`, `.mcp.json`, `.claude/{settings,commands,agents,skills}/**` | `~/.claude.json`, `~/.claude/CLAUDE.md`, `~/.claude/settings.json`, `~/.claude/skills/**` |
| **Claude Desktop** | — | OS-native `claude_desktop_config.json` (macOS / Windows / Linux) |
| **OpenAI Codex CLI** | `AGENTS.md`, `AGENTS.override.md`, `.codex/config.toml`, `.codex/skills/**` | `~/.codex/config.toml`, `~/.codex/AGENTS.md`, `~/.codex/skills/**` |
| **Gemini CLI** | `GEMINI.md`, `.gemini/settings.json`, `.gemini/skills/**` | `~/.gemini/settings.json`, `~/.gemini/GEMINI.md`, `~/.gemini/skills/**` |
| **Antigravity** | `.agents/rules/*.md`, `.agents/workflows/*.md`, `.agents/skills/**/SKILL.md` | `~/.gemini/antigravity/mcp_config.json`, `~/.agents/skills/**` |
| **Cursor** | `.cursorrules`, `.cursor/rules/*.{mdc,md}`, `.cursor/mcp.json` | `~/.cursor/mcp.json` |
| **Windsurf** | `.windsurfrules`, `.windsurf/rules/*.md`, `.windsurf/mcp_config.json` | `~/.codeium/windsurf/mcp_config.json` |
| **GitHub Copilot / VS Code** | `.github/copilot-instructions.md`, `.github/instructions/*.md`, `.vscode/mcp.json` | `~/.copilot/mcp-config.json` |
| **Cline / Roo Code** | `.clinerules`, `.clinerules/*.md`, `.roomodes`, `.roo/mcp.json` | — |
| **OpenCode** | `opencode.json`, `opencode.jsonc`, `.opencode/**/*.md` | `~/.config/opencode/opencode.{json,jsonc}` |
| **Aider / Continue / Kiro** | `.aider.conf.yml`, `CONVENTIONS.md`, `.continue/**`, `.kiro/**` | — |

---

## Quick Start & Workflows

> **Note:** Until `ctxpulse` is published to npm, run the prebuilt release tarball directly via `npx https://github.com/yokelyaooooo/ctxpulse/releases/download/v0.1.0/ctxpulse-0.1.0.tgz` or install locally from source.

### 1. Audit your current repo + laptop
```bash
npx ctxpulse
# or project-only (no global ~/.claude, ~/.cursor, etc.)
npx ctxpulse --no-global
```

### 2. Generate the interactive HTML dashboard + shareable SVG card
```bash
npx ctxpulse --html report.html --svg card.svg --badge badge.svg
```

### 3. Live MCP probe & cryptographic Rug-Pull lockfile
```bash
# Handshake with configured MCP servers (exact bytes & SHA-256 hashes)
npx ctxpulse lock --probe

# Verify before sessions or in CI — exits 1 if any tool schema/description mutates
npx ctxpulse verify --probe
```

### 4. Safely strip hidden Unicode / Tag-character injections
```bash
# Preview changes first
npx ctxpulse --fix --dry-run

# Apply fixes (automatically saves timestamped backups to .ctxpulse-backup/)
npx ctxpulse --fix
```

### 5. Ground cost estimates in your model & usage
```bash
npx ctxpulse --model claude-opus-4.5 --turns 60 --days 22
# Optional: summarize aggregate token counts from local ~/.claude/projects JSONL (no prompt text read)
npx ctxpulse --sessions
```

Available pricing models: `claude-sonnet-4.5`, `claude-opus-4.5`, `gpt-5`, `gpt-5-codex`, `gemini-2.5-pro`, `deepseek-v3`.

### 6. CI / GitHub Code Scanning (SARIF 2.1.0)
```bash
# Generate .github/workflows/ctxpulse.yml automatically
npx ctxpulse init-ci
```

Or add manually:
```yaml
- run: npx ctxpulse --ci --fail-on high --sarif ctxpulse.sarif --markdown summary.md
- uses: github/codeql-action/upload-sarif@v3
  if: always() && hashFiles('ctxpulse.sarif') != ''
  with:
    sarif_file: ctxpulse.sarif
```

---

## Local-First Security Guarantees

1. **Zero runtime dependencies** — uses only Node.js 20+ built-in modules.
2. **Zero outbound network traffic** unless you explicitly pass `--probe` against an HTTP/SSE MCP endpoint defined in your own config.
3. **Mandatory redaction** — raw secret values are never stored on `McpServerInfo` (only `envKeys` are kept) and every matched secret is redacted in memory *before* entering terminal output, JSON, HTML, SVG, Markdown, or SARIF.
4. **XSS-hardened HTML reports** — embedded JSON escapes `<`, `>`, and line separators so untrusted `SKILL.md` snippets can never break out of `<script>`.
5. **Opt-in execution** — `--probe` never spawns MCP servers unless explicitly requested.

See [SECURITY.md](./SECURITY.md) for details.

---

## Programmatic API

```ts
import { scan, renderHtml, renderSvgCard, renderSvgBadge, toSarif } from "ctxpulse";

const report = await scan({
  targetDir: process.cwd(),
  includeGlobal: false,
  probe: false,
  modelId: "claude-sonnet-4.5",
});

console.log(report.score.grade, report.score.total, report.cost.alwaysOnTokens);
const html = renderHtml(report);
const card = renderSvgCard(report);
```

---

## CLI Reference

| Flag / Command | Description |
| :--- | :--- |
| `scan` *(default)* | Audit context tax, secrets, injections, supply chain, and rule drift |
| `lock` | Pin MCP server configs, probed tool schemas, and rules to `ctxpulse.lock.json` |
| `verify` | Compare live servers & rules against `ctxpulse.lock.json` (exits `1` on drift) |
| `init-ci` | Generate `.github/workflows/ctxpulse.yml` with SARIF upload |
| `--demo` | Run on the built-in realistic showcase workspace (safe synthetic data) |
| `--probe` | Live MCP JSON-RPC 2.0 `tools/list` probe (stdio + Streamable HTTP) |
| `--timeout <ms>` | Probe timeout per server (default `8000`) |
| `--no-global` / `--global` | Control scanning of user-level configs in `~` |
| `--model <id>` | Pricing model (`claude-sonnet-4.5`, `gpt-5`, `gemini-2.5-pro`, etc.) |
| `--turns <n>` / `--days <n>` | Daily turns & monthly workdays for cost estimate (default `40` / `22`) |
| `--sessions` | Read aggregate token metadata from local `~/.claude/projects/**/*.jsonl` |
| `--ci` | Project-only plain output suitable for CI |
| `--fail-on <sev>` | Exit `1` if findings reach `critical\|high\|medium\|low` |
| `--fix` / `--dry-run` | Strip hidden Unicode control chars safely with backups |
| `--json [file]` | Write JSON report (stdout if no file given) |
| `--html <file>` | Write self-contained interactive HTML dashboard |
| `--svg <file>` | Write `1200×630` shareable vector SVG Health Card |
| `--badge <file>` | Write compact README shield SVG badge |
| `--sarif <file>` | Write SARIF 2.1.0 report for GitHub Code Scanning |
| `--markdown <file>` | Write Markdown PR summary comment |

---

## Roadmap

- [x] Zero-dependency multi-agent scanner (11+ tools, Windows / macOS / Linux)
- [x] Always-on context tax & cold/cached monthly cost estimator
- [x] Live MCP `tools/list` probe (stdio + Streamable HTTP) & rug-pull lockfile
- [x] Secret redaction, hidden Unicode smuggling decoder, prompt injection & rule drift
- [x] Interactive HTML dashboard with live What-If Token Diet Simulator
- [x] Shareable SVG Health Card, shield badge, SARIF 2.1.0, Markdown PR summary
- [ ] Publish `ctxpulse` to npm + GitHub Action marketplace wrapper (`yokelyaooooo/ctxpulse-action`)
- [ ] Expand live MCP catalog with empirical benchmarked tool counts (`ctxpulse-registry`)
- [ ] Pre-commit hook integration & automatic `@AGENTS.md` consolidator (`--fix-import`)
- [ ] VS Code / Cursor status bar companion displaying live always-on token tax
- [ ] Optional local-model semantic contradiction checker (Ollama / BYO key)

---

## Contributing

Contributions are warmly welcome! Adding a new agent adapter, MCP catalog estimate, or low-false-positive security rule takes ~20 lines of TypeScript and a `node:test` case. See [CONTRIBUTING.md](./CONTRIBUTING.md).

```bash
git clone https://github.com/yokelyaooooo/ctxpulse.git
cd ctxpulse
npm install
npm test
node dist/cli.js --demo
```

---

## License

[MIT](./LICENSE) © 2026 [yokelyaooooo](https://github.com/yokelyaooooo)

<div align="center">
  <sub>If <code>ctxpulse</code> saved you tokens, caught a leak, or stopped a rule conflict — consider dropping a ⭐ to help more devs discover it!</sub>
</div>
