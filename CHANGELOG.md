# Changelog

All notable changes to `ctxpulse` are documented here.

## [0.1.0] - 2026-12-20

### Added
- Zero-dependency TypeScript CLI (`npx ctxpulse`) and programmatic Node/TS SDK.
- Auto-discovery across **11+ AI coding agents**: Claude Code, Claude Desktop, Codex CLI, Gemini CLI, Antigravity, Cursor, Windsurf, GitHub Copilot / VS Code, Cline / Roo Code, OpenCode, Aider, Continue, and Kiro.
- Always-on context tax estimator with cold vs. cached (85% hit) monthly cost projections across Claude Sonnet 4.5, Claude Opus 4.5, GPT-5, GPT-5 Codex, Gemini 2.5 Pro, and DeepSeek V3.
- Opt-in live MCP JSON-RPC 2.0 probe (`--probe`) over stdio and Streamable HTTP with exact UTF-8 byte & token measurement and duplicate/overlapping tool detection.
- Cryptographic MCP & instruction lockfile (`ctxpulse lock` / `ctxpulse verify`) detecting silent "rug pull" schema and description mutations.
- Security engine scanning 13+ secret patterns (with immediate in-memory redaction), invisible Unicode / BiDi / Tag-character smuggling (with decoded payload preview), prompt injection, concealed HTML comments, exfiltration commands, overbroad permissions, unpinned package runners, root FS mounts, and plaintext HTTP MCP endpoints.
- Rule drift & hygiene engine detecting cross-file duplicated paragraphs, contradictory directives (`pnpm` vs `npm`, `tabs` vs `spaces`, semicolons, git auto-commit, test runners, response language), broken local path references, and stale `package.json` scripts.
- Safe `--fix` mode (strips hidden Unicode control chars with timestamped backups and `--dry-run` support) and `init-ci` workflow generator.
- Five reporters: ANSI terminal UI, self-contained interactive HTML dashboard with live **What-If Token Diet Simulator**, 1200×630 shareable vector SVG Health Card, compact README shield SVG badge, SARIF 2.1.0, JSON, and Markdown PR summary.
- Built-in `--demo` showcase workspace using safe synthetic data.
