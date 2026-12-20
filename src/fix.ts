import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { HIDDEN_UNICODE_REGEX } from "./security.js";
import type { Finding, FixAction } from "./types.js";

export function applySafeFixes(
  targetDir: string,
  findings: Finding[],
  dryRun = false,
): FixAction[] {
  const actions: FixAction[] = [];
  const unicodeFiles = new Map<string, Finding>();

  for (const f of findings) {
    if (f.fixable && f.category === "unicode") {
      unicodeFiles.set(f.file, f);
    }
  }

  if (unicodeFiles.size === 0) return actions;

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = join(resolve(targetDir), ".ctxpulse-backup", stamp);

  for (const [filePath, finding] of unicodeFiles.entries()) {
    let original: string;
    try {
      original = readFileSync(filePath, "utf8");
    } catch {
      continue;
    }

    // Preserve a leading BOM if present; strip mid-file BOM + all hidden Unicode/Tag/BiDi controls
    const hasLeadingBom = original.startsWith("\uFEFF");
    const body = hasLeadingBom ? original.slice(1) : original;
    const strippedBody = body.replace(HIDDEN_UNICODE_REGEX, "").replace(/\uFEFF/g, "");
    const cleaned = (hasLeadingBom ? "\uFEFF" : "") + strippedBody;
    const removedChars = original.length - cleaned.length;

    if (removedChars <= 0) continue;

    if (dryRun) {
      actions.push({
        file: filePath,
        displayFile: finding.displayFile,
        kind: "strip-unicode",
        description: `Would strip ${removedChars} hidden Unicode control char(s) (backup to .ctxpulse-backup/${stamp}/)`,
        applied: false,
        removedChars,
      });
      continue;
    }

    mkdirSync(backupDir, { recursive: true });
    const backupPath = join(backupDir, `${basename(filePath)}.bak`);
    copyFileSync(filePath, backupPath);
    writeFileSync(filePath, cleaned, "utf8");

    actions.push({
      file: filePath,
      displayFile: finding.displayFile,
      kind: "strip-unicode",
      description: `Stripped ${removedChars} hidden Unicode control char(s) (backup saved)`,
      applied: true,
      backupPath,
      removedChars,
    });
  }

  return actions;
}

export function writeGitHubActionWorkflow(targetDir: string): string {
  const wfDir = join(resolve(targetDir), ".github", "workflows");
  mkdirSync(wfDir, { recursive: true });
  const wfPath = join(wfDir, "ctxpulse.yml");
  const yaml = `name: ctxpulse Agent Context & Security Audit

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read
  security-events: write

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: "22"

      - name: Run ctxpulse audit
        run: npx ctxpulse --ci --fail-on high --sarif ctxpulse.sarif --markdown ctxpulse-summary.md

      - name: Upload SARIF to GitHub Code Scanning
        if: always() && hashFiles('ctxpulse.sarif') != ''
        uses: github/codeql-action/upload-sarif@v3
        with:
          sarif_file: ctxpulse.sarif
          category: ctxpulse
`;
  writeFileSync(wfPath, yaml, "utf8");
  return wfPath;
}
