# Security Policy

## Local-First Guarantee

`ctxpulse` runs 100% locally with **zero runtime dependencies** and makes **zero outbound network requests** unless you explicitly invoke `--probe` against an HTTP/SSE MCP server defined in your own configuration.

- Detected secrets are **immediately redacted** in memory before entering `ScanReport`, terminal output, JSON, HTML, SVG, Markdown, or SARIF exports.
- Environment variable **values** inside MCP configs are never retained on `McpServerInfo`; only key names (`envKeys`) are stored.
- `--probe` is strictly opt-in and never runs MCP server commands implicitly.

## Reporting a Vulnerability

Please report security issues privately via GitHub Security Advisories or email `2521800398@qq.com` with reproduction steps. Do not open public issues for active vulnerabilities.
