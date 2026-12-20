import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { getModelPricing } from "./catalog.js";
import type {
  CostEstimate,
  DiscoveredFile,
  DuplicateBlock,
  Finding,
  HealthScore,
  McpServerInfo,
  PillarScore,
} from "./types.js";

function readLocalSessionSummary(): CostEstimate["observedSessionSummary"] | undefined {
  const claudeProjects = join(homedir(), ".claude", "projects");
  if (!existsSync(claudeProjects)) return undefined;

  let sessionsScanned = 0;
  let totalInputTokens = 0;
  let totalCacheReadTokens = 0;
  let totalOutputTokens = 0;
  let turnCount = 0;

  const walk = (dir: string, depth: number) => {
    if (depth > 3 || sessionsScanned >= 40) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (sessionsScanned >= 40) break;
      const full = join(dir, e.name);
      if (e.isDirectory()) {
        walk(full, depth + 1);
      } else if (e.isFile() && e.name.endsWith(".jsonl")) {
        try {
          const text = readFileSync(full, "utf8");
          let hadUsage = false;
          for (const line of text.split(/\r?\n/)) {
            if (!line.includes('"usage"')) continue;
            const obj = JSON.parse(line) as { message?: { usage?: Record<string, number> }; usage?: Record<string, number> };
            const u = obj.message?.usage ?? obj.usage;
            if (!u) continue;
            totalInputTokens += Number(u.input_tokens ?? 0) + Number(u.cache_creation_input_tokens ?? 0);
            totalCacheReadTokens += Number(u.cache_read_input_tokens ?? 0);
            totalOutputTokens += Number(u.output_tokens ?? 0);
            turnCount++;
            hadUsage = true;
          }
          if (hadUsage) sessionsScanned++;
        } catch {
          // Skip malformed/unreadable session logs safely
        }
      }
    }
  };

  walk(claudeProjects, 0);
  if (sessionsScanned === 0 || turnCount === 0) return undefined;

  return {
    sessionsScanned,
    totalInputTokens,
    totalCacheReadTokens,
    totalOutputTokens,
    avgPromptTokensPerTurn: Math.round((totalInputTokens + totalCacheReadTokens) / turnCount),
  };
}

export function computeCostEstimate(
  files: DiscoveredFile[],
  servers: McpServerInfo[],
  duplicates: DuplicateBlock[],
  opts: { modelId?: string; turnsPerDay: number; workDaysPerMonth: number; readSessions: boolean },
): CostEstimate {
  const model = getModelPricing(opts.modelId);
  const activeServers = servers.filter((s) => !s.disabled);

  const fileAlwaysOn = files.reduce((sum, f) => sum + f.alwaysOnTokens, 0);
  const fileOnDemand = files.reduce((sum, f) => sum + f.onDemandTokens, 0);
  const mcpAlwaysOn = activeServers.reduce((sum, s) => sum + s.alwaysOnTokens, 0);

  const alwaysOnTokens = fileAlwaysOn + mcpAlwaysOn;
  const onDemandTokens = fileOnDemand;
  const totalConfiguredTokens = alwaysOnTokens + onDemandTokens;
  const contextPercent = Number(((alwaysOnTokens / model.contextWindow) * 100).toFixed(1));

  const monthlyTurns = opts.turnsPerDay * opts.workDaysPerMonth;
  const coldCostPerTurn = (alwaysOnTokens / 1_000_000) * model.inputPer1M;
  // Assume realistic 15% cache-miss (session starts / TTL expiry / schema churn) + 85% cache-read
  const warmCostPerTurn =
    (alwaysOnTokens * 0.15 / 1_000_000) * model.inputPer1M +
    (alwaysOnTokens * 0.85 / 1_000_000) * model.cacheReadPer1M;

  const monthlyColdCost = coldCostPerTurn * monthlyTurns;
  const monthlyWarmCost = warmCostPerTurn * monthlyTurns;

  // Estimate recoverable waste: duplicate text + half of oversized MCP schemas (>4k each) + bloated instruction overflow
  const dupWaste = duplicates.reduce((s, d) => s + d.wastedTokens, 0);
  const heavyMcpWaste = activeServers
    .filter((s) => s.alwaysOnTokens > 3500)
    .reduce((s, srv) => s + Math.round(srv.alwaysOnTokens * 0.65), 0);
  const oversizedFileWaste = files
    .filter((f) => f.alwaysOn && f.alwaysOnTokens > 2000)
    .reduce((s, f) => s + Math.max(0, f.alwaysOnTokens - 1500), 0);
  const estimatedWasteTokens = Math.min(alwaysOnTokens, dupWaste + heavyMcpWaste + oversizedFileWaste);

  const estimatedMonthlyWasteCold = (estimatedWasteTokens / 1_000_000) * model.inputPer1M * monthlyTurns;
  const estimatedMonthlyWasteWarm =
    ((estimatedWasteTokens * 0.15 / 1_000_000) * model.inputPer1M +
      (estimatedWasteTokens * 0.85 / 1_000_000) * model.cacheReadPer1M) *
    monthlyTurns;

  const observedSessionSummary = opts.readSessions ? readLocalSessionSummary() : undefined;

  return {
    model,
    turnsPerDay: opts.turnsPerDay,
    workDaysPerMonth: opts.workDaysPerMonth,
    monthlyTurns,
    alwaysOnTokens,
    onDemandTokens,
    totalConfiguredTokens,
    contextPercent,
    coldCostPerTurn,
    warmCostPerTurn,
    monthlyColdCost,
    monthlyWarmCost,
    estimatedWasteTokens,
    estimatedMonthlyWasteCold,
    estimatedMonthlyWasteWarm,
    observedSessionSummary,
  };
}

export function computeHealthScore(findings: Finding[], cost: CostEstimate, driftedServers: number): HealthScore {
  // 1. Context Efficiency (30 pts)
  let eff = 30;
  const pct = cost.contextPercent;
  if (pct > 30) eff -= 24;
  else if (pct > 20) eff -= 18;
  else if (pct > 12) eff -= 12;
  else if (pct > 7) eff -= 6;
  else if (pct > 4) eff -= 2;

  const bloatFindings = findings.filter((f) => f.category === "bloat").length;
  eff = Math.max(0, eff - Math.min(6, bloatFindings * 2));

  // 2. Security & Secrets (35 pts)
  let sec = 35;
  const secretCrit = findings.filter((f) => f.category === "secret" && f.severity === "critical").length;
  const secretHigh = findings.filter((f) => f.category === "secret" && f.severity === "high").length;
  const injCrit = findings.filter((f) => (f.category === "injection" || f.category === "exfiltration") && f.severity === "critical").length;
  const injOther = findings.filter((f) => (f.category === "injection" || f.category === "exfiltration") && f.severity !== "critical").length;
  const unicodeHits = findings.filter((f) => f.category === "unicode").length;
  const permHigh = findings.filter((f) => f.category === "permission" && (f.severity === "critical" || f.severity === "high")).length;
  const permMed = findings.filter((f) => f.category === "permission" && f.severity === "medium").length;

  sec -= secretCrit * 15 + secretHigh * 9 + injCrit * 14 + injOther * 7 + unicodeHits * 10 + permHigh * 7 + permMed * 3;
  sec = Math.max(0, sec);

  // 3. Supply Chain (20 pts)
  let sup = 20;
  const unpinned = findings.filter((f) => f.ruleId === "sup/unpinned-runner").length;
  const http = findings.filter((f) => f.ruleId === "sup/insecure-http").length;
  sup -= driftedServers * 10 + http * 7 + unpinned * 3;
  sup = Math.max(0, sup);

  // 4. Rule Hygiene (15 pts)
  let hyg = 15;
  const conflicts = findings.filter((f) => f.ruleId.startsWith("drift/conflict-")).length;
  const dups = findings.filter((f) => f.category === "duplication").length;
  const deadPaths = findings.filter((f) => f.category === "dead-path").length;
  const staleScripts = findings.filter((f) => f.ruleId === "drift/stale-script").length;
  hyg -= conflicts * 5 + dups * 3 + deadPaths * 2 + staleScripts * 2;
  hyg = Math.max(0, hyg);

  const total = Math.max(0, Math.min(100, eff + sec + sup + hyg));
  let grade: HealthScore["grade"] = "F";
  let verdict = "Critical exposure & severe context tax";
  if (total >= 95) {
    grade = "A+";
    verdict = "Surgical, lean, and hardened agent stack";
  } else if (total >= 85) {
    grade = "A";
    verdict = "Healthy stack with minor tuning opportunities";
  } else if (total >= 72) {
    grade = "B";
    verdict = "Solid foundation, moderate waste or hygiene drift";
  } else if (total >= 55) {
    grade = "C";
    verdict = "Noticeable context tax and unaddressed risks";
  } else if (total >= 35) {
    grade = "D";
    verdict = "High token burn with active security or drift issues";
  }

  const pillars: PillarScore[] = [
    {
      key: "efficiency",
      label: "Context Efficiency",
      score: eff,
      maxScore: 30,
      summary: `${cost.contextPercent}% of ${Math.round(cost.model.contextWindow / 1000)}K window eaten at startup`,
    },
    {
      key: "security",
      label: "Security & Secrets",
      score: sec,
      maxScore: 35,
      summary: `${secretCrit + secretHigh} secret(s), ${injCrit + injOther} injection(s), ${unicodeHits} hidden Unicode`,
    },
    {
      key: "supplyChain",
      label: "Supply Chain",
      score: sup,
      maxScore: 20,
      summary: `${unpinned} unpinned runner(s), ${driftedServers} lockfile drift(s)`,
    },
    {
      key: "hygiene",
      label: "Rule Hygiene",
      score: hyg,
      maxScore: 15,
      summary: `${conflicts} conflict(s), ${dups} duplicate(s), ${deadPaths} dead path(s)`,
    },
  ];

  return { total, grade, verdict, pillars };
}
