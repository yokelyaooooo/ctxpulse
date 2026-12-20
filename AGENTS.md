# AGENTS.md

Minimal contributor instructions for `ctxpulse`.

- Use `npm` for installs and scripts (`npm run typecheck`, `npm test`, `npm run build`).
- Keep zero runtime dependencies in `package.json`.
- Never commit or print raw secrets; redact sensitive matches immediately in `src/security.ts`.
- Preserve cross-platform compatibility across Windows, macOS, and Linux.
- Run `npm test` before submitting any pull request.
