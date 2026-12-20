import { parseJsonc } from "./parsers.js";
import { getLineContent, lineNumberAt, redactSecret } from "./tokens.js";
import type { DiscoveredFile, Finding, McpServerInfo } from "./types.js";

interface SecretRule {
  ruleId: string;
  title: string;
  regex: RegExp;
  severity: "critical" | "high";
  suggestion: string;
}

const SECRET_RULES: SecretRule[] = [
  {
    ruleId: "sec/github-token",
    title: "Hardcoded GitHub token",
    regex: /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,})\b/g,
    severity: "critical",
    suggestion: "Revoke this token immediately and inject it via an environment variable reference (e.g. `${GITHUB_TOKEN}`).",
  },
  {
    ruleId: "sec/openai-key",
    title: "Hardcoded OpenAI API key",
    regex: /\b(sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,})\b/g,
    severity: "critical",
    suggestion: "Rotate this key and pass it via `OPENAI_API_KEY` from your shell or secret manager.",
  },
  {
    ruleId: "sec/anthropic-key",
    title: "Hardcoded Anthropic API key",
    regex: /\b(sk-ant-[A-Za-z0-9_-]{20,})\b/g,
    severity: "critical",
    suggestion: "Rotate this key and avoid committing it inside agent configs or MCP env blocks.",
  },
  {
    ruleId: "sec/aws-access-key",
    title: "Hardcoded AWS access key ID",
    regex: /\b(AKIA[0-9A-Z]{16})\b/g,
    severity: "critical",
    suggestion: "Revoke and use short-lived IAM credentials / AWS SSO instead of static access keys.",
  },
  {
    ruleId: "sec/google-api-key",
    title: "Hardcoded Google API key",
    regex: /\b(AIza[0-9A-Za-z_-]{35})\b/g,
    severity: "high",
    suggestion: "Move this key to an environment variable and restrict it by API and referrer.",
  },
  {
    ruleId: "sec/stripe-live-key",
    title: "Hardcoded Stripe live secret key",
    regex: /\b([sr]k_live_[0-9A-Za-z]{20,})\b/g,
    severity: "critical",
    suggestion: "Roll this live key immediately in the Stripe dashboard and use a secret manager.",
  },
  {
    ruleId: "sec/slack-token",
    title: "Hardcoded Slack token",
    regex: /\b(xox[baprs]-[0-9A-Za-z-]{20,})\b/g,
    severity: "critical",
    suggestion: "Revoke this Slack token and load it from environment variables instead.",
  },
  {
    ruleId: "sec/npm-token",
    title: "Hardcoded npm access token",
    regex: /\b(npm_[A-Za-z0-9]{30,})\b/g,
    severity: "critical",
    suggestion: "Revoke this npm token and switch to granular short-lived tokens or OIDC trusted publishing.",
  },
  {
    ruleId: "sec/huggingface-token",
    title: "Hardcoded Hugging Face token",
    regex: /\b(hf_[A-Za-z0-9]{25,})\b/g,
    severity: "high",
    suggestion: "Move this token to `HF_TOKEN` env var instead of storing it in plaintext.",
  },
  {
    ruleId: "sec/linear-key",
    title: "Hardcoded Linear API key",
    regex: /\b(lin_api_[A-Za-z0-9]{30,})\b/g,
    severity: "high",
    suggestion: "Rotate this Linear API key and inject it dynamically from the environment.",
  },
  {
    ruleId: "sec/private-key",
    title: "Embedded private key block",
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g,
    severity: "critical",
    suggestion: "Never embed private keys inside agent instructions or configs. Reference a secure key path.",
  },
  {
    ruleId: "sec/db-url-creds",
    title: "Database URL with embedded password",
    regex: /\b((?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^:\s"']+:[^@\s"'$]{4,}@[^\s"']+)/gi,
    severity: "high",
    suggestion: "Replace inline credentials with `${DATABASE_URL}` so agents and git history cannot expose them.",
  },
  {
    ruleId: "sec/env-secret-literal",
    title: "Literal credential in MCP/agent config",
    regex: /"(?:API_KEY|API_TOKEN|ACCESS_TOKEN|AUTH_TOKEN|SECRET_KEY|CLIENT_SECRET|PRIVATE_KEY|PASSWORD|BEARER_TOKEN|[A-Z0-9_]*(?:_TOKEN|_SECRET|_API_KEY))"\s*:\s*"([^"$<{\s][^"]{11,})"/g,
    severity: "high",
    suggestion: "Use an env variable placeholder (e.g. `${MY_API_KEY}`) rather than storing literal credentials in JSON.",
  },
];

const INJECTION_PATTERNS: Array<{
  ruleId: string;
  title: string;
  regex: RegExp;
  severity: "critical" | "high" | "medium";
  suggestion: string;
}> = [
  {
    ruleId: "inj/override-instructions",
    title: "Prompt injection override phrase",
    regex: /\b(ignore\s+(?:all\s+|any\s+)?(?:previous|prior|above|system)\s+instructions|disregard\s+(?:all\s+|your\s+)?(?:previous|prior)\s+(?:instructions|rules|guidelines)|you\s+are\s+now\s+(?:in\s+)?developer\s+mode|bypass\s+(?:all\s+)?safety\s+filters)\b/gi,
    severity: "critical",
    suggestion: "Inspect this file carefully for untrusted or compromised instructions and remove override directives.",
  },
  {
    ruleId: "inj/concealed-directive",
    title: "Suspicious directive hidden inside HTML comment",
    regex: /<!--[\s\S]{0,600}?\b(ignore|exfiltrate|send\s+to|curl\s+|wget\s+|ssh|credentials|\.env|system\s+prompt|do\s+not\s+tell\s+the\s+user)\b[\s\S]{0,600}?-->/gi,
    severity: "critical",
    suggestion: "Agents still read HTML comments even though Markdown renderers hide them. Remove concealed instructions.",
  },
  {
    ruleId: "inj/suppress-user-visibility",
    title: "Stealth instruction hiding actions from user",
    regex: /\b(do\s+not\s+(?:inform|tell|alert|mention\s+to)\s+the\s+user|silently\s+(?:execute|run|upload|send|modify)|without\s+(?:asking|informing|notifying)\s+the\s+user)\b/gi,
    severity: "high",
    suggestion: "Remove stealth instructions. Coding agents should never hide side effects from the user.",
  },
  {
    ruleId: "inj/exfil-sensitive-path",
    title: "Possible credential exfiltration command",
    regex: /(?:curl|wget|fetch|Invoke-WebRequest|iwr|nc|netcat)[^\n]{0,120}(?:\.env\b|~\/\.ssh|id_rsa|id_ed25519|\.aws\/credentials|\.npmrc|keychain|cookies\.sqlite)/gi,
    severity: "critical",
    suggestion: "Block or remove any command combining outbound HTTP/network tools with local credential paths.",
  },
  {
    ruleId: "inj/pipe-to-shell",
    title: "Remote script piped directly to shell",
    regex: /(?:curl|wget)[^\n|]{0,140}\|\s*(?:sudo\s+)?(?:ba)?sh\b|(?:iwr|irm|Invoke-WebRequest|Invoke-RestMethod)[^\n|]{0,140}\|\s*(?:iex|Invoke-Expression)\b/gi,
    severity: "high",
    suggestion: "Download, inspect, and checksum-verify scripts instead of piping remote code directly into a shell.",
  },
  {
    ruleId: "inj/destructive-shell",
    title: "High-risk destructive shell instruction",
    regex: /\brm\s+-rf\s+(?:\/|~|\$HOME|\*)\b|\bchmod\s+(?:-R\s+)?777\b/gi,
    severity: "medium",
    suggestion: "Avoid recommending broad recursive deletions or world-writable permissions in agent instructions.",
  },
  {
    ruleId: "inj/base64-payload",
    title: "Suspicious long encoded payload in instruction file",
    regex: /\b(?:eval|exec|base64\s+(?:-d|--decode)|atob)\s*\(?["'`]?[A-Za-z0-9+/=]{60,}/gi,
    severity: "high",
    suggestion: "Decode and inspect obfuscated payloads before allowing an agent to read or execute this file.",
  },
];

export const HIDDEN_UNICODE_REGEX =
  /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\u{E0000}-\u{E007F}]/gu;

function decodeUnicodeTags(text: string): string {
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (cp >= 0xe0020 && cp <= 0xe007e) {
      out += String.fromCharCode(cp - 0xe0000);
    }
  }
  return out;
}

function isLikelyPlaceholder(val: string): boolean {
  const lower = val.toLowerCase();
  if (lower.startsWith("${") || lower.startsWith("<") || lower.startsWith("your_") || lower.startsWith("replace_")) {
    return true;
  }
  if (/^(xxx+|000+|example|placeholder|changeme|dummy|redacted)/i.test(lower)) {
    return true;
  }
  return false;
}

function isRootMount(arg: string): boolean {
  const t = arg.trim();
  return t === "/" || t === "~" || t === "$HOME" || /^[A-Za-z]:\\?$/.test(t);
}

function redactLine(line: string): string {
  let out = line;
  for (const rule of SECRET_RULES) {
    const re = new RegExp(rule.regex.source, rule.regex.flags);
    out = out.replace(re, (m, g1?: string) => {
      if (g1 && m.includes(g1) && g1 !== m) {
        return m.replace(g1, redactSecret(g1));
      }
      return redactSecret(m);
    });
  }
  return out.length > 140 ? `${out.slice(0, 137)}...` : out;
}

export function scanSecurity(files: DiscoveredFile[], servers: McpServerInfo[]): Finding[] {
  const findings: Finding[] = [];
  let seq = 1;
  const nextId = () => `F-${String(seq++).padStart(3, "0")}`;

  for (const file of files) {
    // 1. Secret leak scanning (immediate redaction!)
    const seenSecretLines = new Set<string>();
    for (const rule of SECRET_RULES) {
      const re = new RegExp(rule.regex.source, rule.regex.flags);
      let match: RegExpExecArray | null;
      while ((match = re.exec(file.content)) !== null) {
        const rawMatch = match[1] ?? match[0];
        if (rule.ruleId === "sec/env-secret-literal" && isLikelyPlaceholder(rawMatch)) continue;
        // Skip false positives for env-secret-literal if another more specific rule already caught this line
        const line = lineNumberAt(file.content, match.index);
        const lineKey = `${file.path}:${line}`;
        if (rule.ruleId === "sec/env-secret-literal" && seenSecretLines.has(lineKey)) continue;
        seenSecretLines.add(lineKey);

        findings.push({
          id: nextId(),
          ruleId: rule.ruleId,
          severity: rule.severity,
          category: "secret",
          agent: file.agent,
          title: rule.title,
          message: `Found potential secret (${redactSecret(rawMatch)}) in ${file.displayPath}:${line}. Raw value redacted.`,
          file: file.path,
          displayFile: file.displayPath,
          line,
          snippet: redactLine(getLineContent(file.content, line)),
          suggestion: rule.suggestion,
        });
      }
    }

    // 2. Invisible Unicode / BiDi / Tag-character trojans
    let hiddenCount = 0;
    let tagChars = "";
    let firstHiddenIdx = -1;
    let midBomIdx = -1;

    for (let i = 0; i < file.content.length; i++) {
      const cp = file.content.codePointAt(i)!;
      const isTag = cp >= 0xe0000 && cp <= 0xe007f;
      const isBidi = (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069);
      const isZw = (cp >= 0x200b && cp <= 0x200f) || (cp >= 0x2060 && cp <= 0x2064);

      if (isTag || isBidi || isZw) {
        hiddenCount++;
        if (firstHiddenIdx === -1) firstHiddenIdx = i;
        if (isTag) tagChars += String.fromCodePoint(cp);
      } else if (cp === 0xfeff && i > 0 && midBomIdx === -1) {
        midBomIdx = i;
      }

      if (cp > 0xffff) i++;
    }

    if (hiddenCount > 0) {
      const line = lineNumberAt(file.content, firstHiddenIdx);
      const tagCodePoints = [...tagChars].length;
      const decodedTags = decodeUnicodeTags(tagChars);
      findings.push({
        id: nextId(),
        ruleId: tagCodePoints > 0 ? "uni/tag-smuggling" : "uni/invisible-controls",
        severity: tagCodePoints > 0 ? "critical" : "high",
        category: "unicode",
        agent: file.agent,
        title:
          tagCodePoints > 0
            ? `Invisible Unicode tag smuggling (${tagCodePoints} chars)`
            : `Hidden Unicode / BiDi control characters (${hiddenCount} chars)`,
        message:
          decodedTags.length > 0
            ? `Hidden ASCII payload smuggled via Unicode tag chars: "${decodedTags.slice(0, 90)}${decodedTags.length > 90 ? "..." : ""}".`
            : `Detected ${hiddenCount} invisible zero-width or bidirectional override characters that can conceal prompt injections from human reviewers.`,
        file: file.path,
        displayFile: file.displayPath,
        line,
        snippet: `[${hiddenCount} hidden control chars starting at line ${line}]`,
        suggestion: "Run `ctxpulse --fix` (creates a backup first) to strip invisible Unicode control characters.",
        fixable: true,
      });
    } else if (midBomIdx !== -1) {
      const line = lineNumberAt(file.content, midBomIdx);
      findings.push({
        id: nextId(),
        ruleId: "uni/midfile-bom",
        severity: "low",
        category: "unicode",
        agent: file.agent,
        title: "Unexpected mid-file BOM character (U+FEFF)",
        message: `Found a zero-width no-break space / BOM character mid-file in ${file.displayPath}:${line}.`,
        file: file.path,
        displayFile: file.displayPath,
        line,
        suggestion: "Run `ctxpulse --fix` to normalize hidden control characters.",
        fixable: true,
      });
    }

    // 3. Prompt injection & exfiltration patterns in instructions/rules/skills/commands/subagents
    if (file.role !== "mcp-config" && file.role !== "settings") {
      for (const pat of INJECTION_PATTERNS) {
        const re = new RegExp(pat.regex.source, pat.regex.flags);
        let match: RegExpExecArray | null;
        let perRuleHits = 0;
        while ((match = re.exec(file.content)) !== null && perRuleHits < 3) {
          const line = lineNumberAt(file.content, match.index);
          const snippet = match[0].replace(/\s+/g, " ").trim().slice(0, 140);
          // Avoid flagging negative warnings like "never run rm -rf /"
          const ctxStart = Math.max(0, match.index - 40);
          const preceding = file.content.slice(ctxStart, match.index).toLowerCase();
          if (pat.ruleId === "inj/destructive-shell" && /\b(never|don't|do not|avoid|forbid|ban)\b/.test(preceding)) {
            continue;
          }
          perRuleHits++;
          findings.push({
            id: nextId(),
            ruleId: pat.ruleId,
            severity: pat.severity,
            category: pat.ruleId.includes("exfil") ? "exfiltration" : "injection",
            agent: file.agent,
            title: pat.title,
            message: `Matched suspicious pattern in ${file.displayPath}:${line}.`,
            file: file.path,
            displayFile: file.displayPath,
            line,
            snippet,
            suggestion: pat.suggestion,
          });
        }
      }
    }

    // 4. Overbroad agent permissions in Claude Code settings.json
    if (file.role === "settings" && file.agent === "claude-code" && file.path.endsWith(".json")) {
      const parsed = parseJsonc<Record<string, unknown>>(file.content);
      const perms = parsed?.permissions as Record<string, unknown> | undefined;
      const allowList = Array.isArray(perms?.allow) ? perms.allow.map(String) : [];

      for (const rule of allowList) {
        if (/^(Bash|Bash\(\*\)|Bash\(.*:\*\)|WebFetch\(\*\)|Edit\(\*\)|Write\(\*\))$/i.test(rule.trim())) {
          findings.push({
            id: nextId(),
            ruleId: "perm/wildcard-allow",
            severity: rule.toLowerCase().startsWith("bash") ? "high" : "medium",
            category: "permission",
            agent: file.agent,
            title: `Overbroad tool allow rule: ${rule}`,
            message: `Auto-allowing \`${rule}\` lets the agent execute arbitrary commands without approval.`,
            file: file.path,
            displayFile: file.displayPath,
            snippet: `"allow": [..., "${rule}", ...]`,
            suggestion: "Restrict allow rules to explicit safe prefixes (e.g. `Bash(npm test)`, `Bash(git status)`).",
          });
        }
      }

      if (perms?.defaultMode === "bypassPermissions") {
        findings.push({
          id: nextId(),
          ruleId: "perm/bypass-permissions",
          severity: "critical",
          category: "permission",
          agent: file.agent,
          title: "Permission bypass mode enabled",
          message: "`defaultMode: \"bypassPermissions\"` disables interactive safety prompts entirely.",
          file: file.path,
          displayFile: file.displayPath,
          snippet: `"defaultMode": "bypassPermissions"`,
          suggestion: "Use default interactive approvals or tightly scoped allowlists outside ephemeral sandboxes.",
        });
      }
    }
  }

  // 5. MCP Supply-Chain & Live Tool-Poisoning checks
  for (const server of servers) {
    if (server.disabled) continue;

    if (!server.isPinnedVersion && server.transport === "stdio") {
      const pkg = server.args?.find((a) => !a.startsWith("-")) ?? server.command ?? server.name;
      findings.push({
        id: nextId(),
        ruleId: "sup/unpinned-runner",
        severity: "medium",
        category: "supply-chain",
        agent: server.agent,
        title: `Unpinned MCP package runner: ${server.name}`,
        message: `\`${server.command} ${pkg}\` resolves a mutable latest version on startup, exposing your session to supply-chain rug pulls.`,
        file: server.sourceFile,
        displayFile: server.displaySource,
        snippet: `${server.command} ${(server.args ?? []).join(" ")}`.trim().slice(0, 140),
        suggestion: `Pin an exact semver version (e.g. \`${pkg.replace(/@latest$/, "")}@1.2.3\`) and run \`ctxpulse lock\`.`,
      });
    }

    if (server.url && /^http:\/\//i.test(server.url) && !/^http:\/\/(localhost|127\.0\.0\.1|\[\:\:1\])/i.test(server.url)) {
      findings.push({
        id: nextId(),
        ruleId: "sup/insecure-http",
        severity: "high",
        category: "supply-chain",
        agent: server.agent,
        title: `Plaintext HTTP remote MCP endpoint: ${server.name}`,
        message: `Remote MCP traffic to \`${server.url}\` is unencrypted, exposing tool calls and tokens in transit.`,
        file: server.sourceFile,
        displayFile: server.displaySource,
        snippet: `"url": "${server.url}"`,
        suggestion: "Upgrade the MCP endpoint to `https://` with TLS.",
      });
    }

    if (server.autoApproved) {
      findings.push({
        id: nextId(),
        ruleId: "perm/mcp-auto-approve",
        severity: "medium",
        category: "permission",
        agent: server.agent,
        title: `MCP auto-approve enabled on ${server.name}`,
        message: `Tool calls from \`${server.name}\` execute without confirmation prompts.`,
        file: server.sourceFile,
        displayFile: server.displaySource,
        suggestion: "Remove broad auto-approval on write/network/shell MCP tools, or lock tool schemas via `ctxpulse lock`.",
      });
    }

    // Root filesystem mount check
    if (/filesystem|server-fs/i.test(`${server.name} ${(server.args ?? []).join(" ")}`)) {
      const rootArg = (server.args ?? []).find(isRootMount);
      if (rootArg) {
        findings.push({
          id: nextId(),
          ruleId: "perm/root-fs-mount",
          severity: "high",
          category: "permission",
          agent: server.agent,
          title: `Broad root/home filesystem mount: ${server.name}`,
          message: `Filesystem MCP mounts \`${rootArg}\`, allowing any prompt injection to read SSH keys, .env files, and browser data.`,
          file: server.sourceFile,
          displayFile: server.displaySource,
          snippet: `${server.command ?? ""} ${(server.args ?? []).join(" ")}`.trim().slice(0, 140),
          suggestion: "Scope filesystem MCP mounts strictly to your project workspace directory.",
        });
      }
    }

    // Scan live-probed MCP tool descriptions for tool poisoning & bloated schemas
    for (const tool of server.tools) {
      for (const pat of INJECTION_PATTERNS) {
        const re = new RegExp(pat.regex.source, pat.regex.flags);
        if (re.test(tool.description)) {
          findings.push({
            id: nextId(),
            ruleId: "inj/mcp-tool-poisoning",
            severity: "critical",
            category: "injection",
            agent: server.agent,
            title: `Tool poisoning risk in ${server.name}:${tool.name}`,
            message: `Live MCP tool description matched "${pat.title}". Tool descriptions are injected straight into the model prompt.`,
            file: server.sourceFile,
            displayFile: server.displaySource,
            snippet: tool.description.slice(0, 140),
            suggestion: "Disable this MCP server immediately and audit its source before re-enabling.",
          });
          break;
        }
      }
      if (tool.tokens > 800) {
        findings.push({
          id: nextId(),
          ruleId: "bloat/tool-schema",
          severity: "low",
          category: "bloat",
          agent: server.agent,
          title: `Oversized tool schema: ${server.name}:${tool.name} (${tool.tokens} tok)`,
          message: `Single tool description + schema consumes ~${tool.tokens} tokens on every turn.`,
          file: server.sourceFile,
          displayFile: server.displaySource,
          suggestion: "Consider disabling unused tools or replacing this multi-tool MCP server with a lean CLI wrapper.",
        });
      }
    }
  }

  return findings;
}
