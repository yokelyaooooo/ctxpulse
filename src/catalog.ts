import type { AgentId, ModelPricing } from "./types.js";

export const MODEL_PRICING: Record<string, ModelPricing> = {
  "claude-sonnet-4.5": {
    id: "claude-sonnet-4.5",
    label: "Claude Sonnet 4.5",
    provider: "Anthropic",
    contextWindow: 200_000,
    inputPer1M: 3.0,
    cacheReadPer1M: 0.3,
  },
  "claude-opus-4.5": {
    id: "claude-opus-4.5",
    label: "Claude Opus 4.5",
    provider: "Anthropic",
    contextWindow: 200_000,
    inputPer1M: 5.0,
    cacheReadPer1M: 0.5,
  },
  "gpt-5": {
    id: "gpt-5",
    label: "GPT-5",
    provider: "OpenAI",
    contextWindow: 400_000,
    inputPer1M: 1.25,
    cacheReadPer1M: 0.125,
  },
  "gpt-5-codex": {
    id: "gpt-5-codex",
    label: "GPT-5 Codex",
    provider: "OpenAI",
    contextWindow: 400_000,
    inputPer1M: 1.5,
    cacheReadPer1M: 0.15,
  },
  "gemini-2.5-pro": {
    id: "gemini-2.5-pro",
    label: "Gemini 2.5 Pro",
    provider: "Google",
    contextWindow: 1_000_000,
    inputPer1M: 1.25,
    cacheReadPer1M: 0.125,
  },
  "deepseek-v3": {
    id: "deepseek-v3",
    label: "DeepSeek V3",
    provider: "DeepSeek",
    contextWindow: 128_000,
    inputPer1M: 0.27,
    cacheReadPer1M: 0.07,
  },
};

export const AGENT_LABELS: Record<AgentId, string> = {
  "claude-code": "Claude Code",
  "claude-desktop": "Claude Desktop",
  codex: "Codex CLI",
  "gemini-cli": "Gemini CLI",
  antigravity: "Antigravity",
  cursor: "Cursor",
  windsurf: "Windsurf",
  copilot: "GitHub Copilot",
  cline: "Cline / Roo",
  opencode: "OpenCode",
  aider: "Aider",
  continue: "Continue",
  kiro: "Kiro",
  universal: "Universal",
};

export interface McpCatalogEntry {
  match: RegExp;
  label: string;
  toolCount: number;
  estimatedTokens: number;
  note: string;
}

/**
 * Transparent baseline estimates used only when --probe is not enabled.
 * Based on representative public MCP server tool catalog sizes.
 * Marked as "estimated" in every output; use --probe for exact live byte counts.
 */
export const MCP_CATALOG: McpCatalogEntry[] = [
  { match: /github/i, label: "GitHub MCP", toolCount: 26, estimatedTokens: 8400, note: "26 tools (repos, PRs, issues, code search)" },
  { match: /gitlab/i, label: "GitLab MCP", toolCount: 22, estimatedTokens: 6900, note: "22 tools (MRs, issues, pipelines)" },
  { match: /playwright|puppeteer|browser-use|chrome-devtools/i, label: "Browser Automation MCP", toolCount: 24, estimatedTokens: 7600, note: "24 tools (DOM, click, screenshot, eval)" },
  { match: /notion/i, label: "Notion MCP", toolCount: 19, estimatedTokens: 6200, note: "19 tools (pages, blocks, databases)" },
  { match: /supabase/i, label: "Supabase MCP", toolCount: 21, estimatedTokens: 6600, note: "21 tools (SQL, migrations, branches, logs)" },
  { match: /postgres|mysql|sqlite|mssql|mongodb|redis/i, label: "Database MCP", toolCount: 8, estimatedTokens: 2400, note: "8 tools (query, schema, inspect)" },
  { match: /filesystem|server-fs/i, label: "Filesystem MCP", toolCount: 11, estimatedTokens: 2800, note: "11 tools (read, write, edit, search)" },
  { match: /linear/i, label: "Linear MCP", toolCount: 16, estimatedTokens: 4800, note: "16 tools (issues, cycles, projects)" },
  { match: /jira|atlassian|confluence/i, label: "Atlassian MCP", toolCount: 25, estimatedTokens: 8200, note: "25 tools (Jira issues, Confluence pages)" },
  { match: /slack/i, label: "Slack MCP", toolCount: 12, estimatedTokens: 3500, note: "12 tools (channels, threads, history)" },
  { match: /sentry/i, label: "Sentry MCP", toolCount: 12, estimatedTokens: 3900, note: "12 tools (issues, events, traces)" },
  { match: /figma/i, label: "Figma MCP", toolCount: 10, estimatedTokens: 3400, note: "10 tools (nodes, styles, variables)" },
  { match: /stripe/i, label: "Stripe MCP", toolCount: 18, estimatedTokens: 5700, note: "18 tools (customers, invoices, refunds)" },
  { match: /cloudflare/i, label: "Cloudflare MCP", toolCount: 20, estimatedTokens: 6400, note: "20 tools (workers, KV, D1, DNS)" },
  { match: /vercel/i, label: "Vercel MCP", toolCount: 15, estimatedTokens: 4700, note: "15 tools (deployments, logs, domains)" },
  { match: /context7/i, label: "Context7 MCP", toolCount: 2, estimatedTokens: 680, note: "2 tools (resolve library, query docs)" },
  { match: /firecrawl|exa|brave|tavily|perplexity/i, label: "Web Search/Scrape MCP", toolCount: 6, estimatedTokens: 2100, note: "6 tools (search, crawl, extract)" },
  { match: /memory|graphiti|mem0/i, label: "Memory MCP", toolCount: 9, estimatedTokens: 2500, note: "9 tools (entities, relations, search)" },
  { match: /sequential-thinking/i, label: "Sequential Thinking MCP", toolCount: 1, estimatedTokens: 620, note: "1 tool (thought step schema)" },
  { match: /docker|kubernetes|k8s/i, label: "Container/K8s MCP", toolCount: 16, estimatedTokens: 5100, note: "16 tools (pods, logs, exec, manifests)" },
  { match: /git(?![a-z])/i, label: "Git MCP", toolCount: 12, estimatedTokens: 3200, note: "12 tools (status, diff, log, commit)" },
];

export function estimateMcpServerTokens(
  name: string,
  command?: string,
  args?: string[],
  url?: string,
): { toolCount: number; tokens: number; bytes: number; basis: string } {
  const haystack = [name, command ?? "", ...(args ?? []), url ?? ""].join(" ");
  for (const entry of MCP_CATALOG) {
    if (entry.match.test(haystack)) {
      return {
        toolCount: entry.toolCount,
        tokens: entry.estimatedTokens,
        bytes: Math.round(entry.estimatedTokens * 3.4),
        basis: `catalog:${entry.label} (${entry.note})`,
      };
    }
  }
  return {
    toolCount: 8,
    tokens: 2400,
    bytes: 8160,
    basis: "default:unknown-server (~8 tools average; run --probe for exact count)",
  };
}

export function getModelPricing(modelId?: string): ModelPricing {
  if (modelId && MODEL_PRICING[modelId]) {
    return MODEL_PRICING[modelId];
  }
  if (modelId) {
    const lower = modelId.toLowerCase();
    const match = Object.values(MODEL_PRICING).find(
      (m) => m.id.toLowerCase() === lower || m.label.toLowerCase().includes(lower),
    );
    if (match) return match;
  }
  return MODEL_PRICING["claude-sonnet-4.5"]!;
}
