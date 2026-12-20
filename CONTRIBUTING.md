# Contributing to ctxpulse

Thank you for helping make AI coding agent stacks leaner, safer, and easier to reason about!

## Quick Start

```bash
git clone https://github.com/yokelyaooooo/ctxpulse.git
cd ctxpulse
npm install
npm test
node dist/cli.js --demo
```

## High-Impact Areas to Contribute

- **New agent adapters** in `src/discovery.ts` (project & global paths, config formats)
- **Catalog entries** in `src/catalog.ts` (accurate MCP tool counts & baseline schema sizes)
- **Detection rules** in `src/security.ts` and `src/drift.ts` (with low false-positive tests!)
- **Reporters & integrations** (pre-commit hooks, VS Code status bar, GitHub Action marketplace wrapper)

## Design Invariants

1. **Zero runtime dependencies** — rely on Node.js 20+ built-ins so `npx ctxpulse` stays instant and trustworthy.
2. **Never leak secrets** — every new rule that inspects credentials must redact before constructing a `Finding`.
3. **Cross-platform paths** — test assumptions on Windows, macOS, and Linux.
4. **Tests required** — every bug fix or new rule ships with a `node:test` case in `test/ctxpulse.test.mjs`.
