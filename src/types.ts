export type AgentId =
  | "claude-code"
  | "claude-desktop"
  | "codex"
  | "gemini-cli"
  | "antigravity"
  | "cursor"
  | "windsurf"
  | "copilot"
  | "cline"
  | "opencode"
  | "aider"
  | "continue"
  | "kiro"
  | "universal";

export type ScopeKind = "project" | "global";

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export type FindingCategory =
  | "secret"
  | "unicode"
  | "injection"
  | "exfiltration"
  | "permission"
  | "supply-chain"
  | "drift"
  | "duplication"
  | "dead-path"
  | "bloat"
  | "rug-pull";

export type FileRole =
  | "instruction"
  | "rule"
  | "skill"
  | "command"
  | "subagent"
  | "mcp-config"
  | "settings";

export interface ModelPricing {
  id: string;
  label: string;
  provider: string;
  contextWindow: number;
  inputPer1M: number;
  cacheReadPer1M: number;
}

export interface DiscoveredFile {
  path: string;
  relativePath: string;
  displayPath: string;
  agent: AgentId;
  scope: ScopeKind;
  role: FileRole;
  alwaysOn: boolean;
  bytes: number;
  lines: number;
  tokens: number;
  alwaysOnTokens: number;
  onDemandTokens: number;
  sha256: string;
  frontmatter?: Record<string, unknown>;
  content: string;
}

export interface McpToolInfo {
  name: string;
  description: string;
  inputSchema?: unknown;
  bytes: number;
  tokens: number;
  sha256: string;
}

export type McpTransport = "stdio" | "http" | "sse" | "unknown";

export type ProbeStatus = "probed" | "estimated" | "failed" | "skipped";

export interface McpServerInfo {
  id: string;
  name: string;
  agent: AgentId;
  scope: ScopeKind;
  sourceFile: string;
  displaySource: string;
  transport: McpTransport;
  command?: string;
  args?: string[];
  url?: string;
  envKeys: string[];
  disabled: boolean;
  alwaysOnTokens: number;
  schemaBytes: number;
  toolCount: number;
  tools: McpToolInfo[];
  probeStatus: ProbeStatus;
  probeError?: string;
  estimateBasis?: string;
  configHash: string;
  schemaHash?: string;
  pinned?: boolean;
  drifted?: boolean;
  driftSummary?: string;
  isPinnedVersion: boolean;
  autoApproved: boolean;
}

export interface Finding {
  id: string;
  ruleId: string;
  severity: Severity;
  category: FindingCategory;
  agent: AgentId;
  title: string;
  message: string;
  file: string;
  displayFile: string;
  line?: number;
  snippet?: string;
  suggestion: string;
  fixable?: boolean;
  compareFile?: string;
  compareDisplayFile?: string;
  compareSnippet?: string;
}

export interface DuplicateBlock {
  files: string[];
  displayFiles: string[];
  preview: string;
  lines: number;
  wastedTokens: number;
}

export interface ConflictPair {
  topic: string;
  fileA: string;
  displayFileA: string;
  valueA: string;
  lineA: number;
  fileB: string;
  displayFileB: string;
  valueB: string;
  lineB: number;
  suggestion: string;
}

export interface ToolOverlap {
  toolA: string;
  serverA: string;
  toolB: string;
  serverB: string;
  similarity: number;
  reason: string;
}

export interface CostEstimate {
  model: ModelPricing;
  turnsPerDay: number;
  workDaysPerMonth: number;
  monthlyTurns: number;
  alwaysOnTokens: number;
  onDemandTokens: number;
  totalConfiguredTokens: number;
  contextPercent: number;
  coldCostPerTurn: number;
  warmCostPerTurn: number;
  monthlyColdCost: number;
  monthlyWarmCost: number;
  estimatedWasteTokens: number;
  estimatedMonthlyWasteCold: number;
  estimatedMonthlyWasteWarm: number;
  observedSessionSummary?: {
    sessionsScanned: number;
    totalInputTokens: number;
    totalCacheReadTokens: number;
    totalOutputTokens: number;
    avgPromptTokensPerTurn: number;
  };
}

export interface PillarScore {
  key: "efficiency" | "security" | "supplyChain" | "hygiene";
  label: string;
  score: number;
  maxScore: number;
  summary: string;
}

export interface HealthScore {
  total: number;
  grade: "A+" | "A" | "B" | "C" | "D" | "F";
  verdict: string;
  pillars: PillarScore[];
}

export interface TokenSourceItem {
  id: string;
  kind: "mcp" | "instruction" | "rule" | "skill-frontmatter" | "skill-body" | "command" | "subagent";
  label: string;
  agent: AgentId;
  scope: ScopeKind;
  file: string;
  tokens: number;
  alwaysOn: boolean;
  bytes: number;
  estimated: boolean;
  detail: string;
}

export interface LockfileEntry {
  configHash: string;
  schemaHash?: string;
  transport: McpTransport;
  toolCount?: number;
  tools?: Record<string, { sha256: string; bytes: number; descriptionPreview: string }>;
  pinnedAt: string;
}

export interface LockfileDocument {
  version: 1;
  generatedBy: string;
  generatedAt: string;
  servers: Record<string, LockfileEntry>;
  instructions: Record<string, { sha256: string; bytes: number }>;
}

export interface ScanOptions {
  targetDir: string;
  includeGlobal?: boolean;
  probe?: boolean;
  probeTimeoutMs?: number;
  modelId?: string;
  turnsPerDay?: number;
  workDaysPerMonth?: number;
  lockfilePath?: string;
  readSessions?: boolean;
  demoMode?: boolean;
  maxWalkDepth?: number;
}

export interface ScanReport {
  tool: "ctxpulse";
  version: string;
  generatedAt: string;
  targetDir: string;
  targetLabel: string;
  demoMode: boolean;
  includeGlobal: boolean;
  probed: boolean;
  durationMs: number;
  agentsDetected: AgentId[];
  files: Omit<DiscoveredFile, "content">[];
  mcpServers: McpServerInfo[];
  findings: Finding[];
  duplicates: DuplicateBlock[];
  conflicts: ConflictPair[];
  toolOverlaps: ToolOverlap[];
  tokenSources: TokenSourceItem[];
  cost: CostEstimate;
  score: HealthScore;
  summary: {
    totalFiles: number;
    totalMcpServers: number;
    activeMcpServers: number;
    totalEstimatedTools: number;
    criticalCount: number;
    highCount: number;
    mediumCount: number;
    lowCount: number;
    infoCount: number;
    secretCount: number;
    injectionCount: number;
    unicodeCount: number;
    driftCount: number;
    rugPullCount: number;
  };
  lockfileStatus?: {
    path: string;
    present: boolean;
    verifiedServers: number;
    driftedServers: number;
    unpinnedServers: number;
    missingServers: number;
  };
}

export interface FixAction {
  file: string;
  displayFile: string;
  kind: "strip-unicode" | "backup" | "create-lock" | "create-ci";
  description: string;
  applied: boolean;
  backupPath?: string;
  removedChars?: number;
}
