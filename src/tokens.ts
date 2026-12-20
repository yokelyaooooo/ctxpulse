import { createHash } from "node:crypto";

/**
 * Deterministic, zero-dependency token estimator calibrated for modern BPE tokenizers
 * (cl100k / o200k / Claude) across prose, Markdown, code, JSON schemas, and CJK text.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;

  let cjkChars = 0;
  let asciiLetters = 0;
  let digits = 0;
  let symbols = 0;
  let whitespace = 0;
  let otherUnicode = 0;

  for (let i = 0; i < text.length; i++) {
    const code = text.codePointAt(i)!;
    if (code > 0xffff) i++; // skip low surrogate

    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x3040 && code <= 0x30ff) ||
      (code >= 0xac00 && code <= 0xd7af)
    ) {
      cjkChars++;
    } else if (code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d) {
      whitespace++;
    } else if ((code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a)) {
      asciiLetters++;
    } else if (code >= 0x30 && code <= 0x39) {
      digits++;
    } else if (code >= 0x21 && code <= 0x7e) {
      symbols++;
    } else {
      otherUnicode++;
    }
  }

  // Empirical BPE blend: English prose ~4 chars/tok, symbols/JSON denser (~2.3 chars/tok),
  // digits ~2.5 chars/tok, CJK ~1.1 tok/char, whitespace mostly merges with adjacent tokens.
  const estimate =
    asciiLetters / 4.2 +
    digits / 2.6 +
    symbols / 2.25 +
    whitespace / 10.5 +
    cjkChars * 1.08 +
    otherUnicode * 0.9;

  return Math.max(1, Math.round(estimate));
}

export function estimateJsonSchemaTokens(value: unknown): { bytes: number; tokens: number } {
  const serialized = typeof value === "string" ? value : JSON.stringify(value);
  const bytes = Buffer.byteLength(serialized, "utf8");
  return { bytes, tokens: estimateTokens(serialized) };
}

export function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}

export function redactSecret(raw: string): string {
  if (raw.length <= 8) return "****";
  const prefixLen = Math.min(6, Math.max(3, Math.floor(raw.length * 0.18)));
  const suffixLen = raw.length >= 16 ? 4 : 2;
  return `${raw.slice(0, prefixLen)}...${raw.slice(-suffixLen)}`;
}

export function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}k`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(2)}k`;
  return String(Math.round(n));
}

export function formatUsd(n: number): string {
  if (n === 0) return "$0.00";
  if (n < 0.01) return `$${n.toFixed(4)}`;
  if (n < 10) return `$${n.toFixed(2)}`;
  if (n < 1000) return `$${n.toFixed(1)}`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

export function countLines(text: string): number {
  if (!text) return 0;
  let count = 1;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) count++;
  }
  return count;
}

export function lineNumberAt(text: string, index: number): number {
  let line = 1;
  const end = Math.min(index, text.length);
  for (let i = 0; i < end; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

export function getLineContent(text: string, lineNumber: number): string {
  const lines = text.split(/\r?\n/);
  return (lines[lineNumber - 1] ?? "").trim();
}
