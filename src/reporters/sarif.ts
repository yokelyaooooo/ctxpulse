import type { ScanReport, Severity } from "../types.js";

function toSarifLevel(sev: Severity): "error" | "warning" | "note" {
  if (sev === "critical" || sev === "high") return "error";
  if (sev === "medium") return "warning";
  return "note";
}

function toSecurityScore(sev: Severity): string {
  switch (sev) {
    case "critical":
      return "9.5";
    case "high":
      return "7.8";
    case "medium":
      return "5.3";
    case "low":
      return "3.1";
    case "info":
      return "1.0";
  }
}

export function renderSarif(report: ScanReport): string {
  const ruleMap = new Map<
    string,
    {
      id: string;
      shortDescription: { text: string };
      fullDescription: { text: string };
      help: { text: string };
      properties: { tags: string[]; "security-severity": string };
    }
  >();

  for (const f of report.findings) {
    if (!ruleMap.has(f.ruleId)) {
      ruleMap.set(f.ruleId, {
        id: f.ruleId,
        shortDescription: { text: f.title },
        fullDescription: { text: f.message },
        help: { text: f.suggestion },
        properties: {
          tags: ["ai-agents", "ctxpulse", f.category],
          "security-severity": toSecurityScore(f.severity),
        },
      });
    }
  }

  const sarif = {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: {
            name: "ctxpulse",
            version: report.version,
            informationUri: "https://github.com/yokelyaooooo/ctxpulse",
            rules: [...ruleMap.values()],
          },
        },
        results: report.findings.map((f) => ({
          ruleId: f.ruleId,
          level: toSarifLevel(f.severity),
          message: { text: `${f.title} — ${f.message}` },
          locations: [
            {
              physicalLocation: {
                artifactLocation: {
                  uri: f.displayFile.replace(/^~\//, ""),
                },
                region: {
                  startLine: f.line ?? 1,
                  snippet: f.snippet ? { text: f.snippet } : undefined,
                },
              },
            },
          ],
          fixes: f.fixable
            ? [{ description: { text: f.suggestion } }]
            : undefined,
        })),
      },
    ],
  };

  return `${JSON.stringify(sarif, null, 2)}\n`;
}
