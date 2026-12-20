/**
 * Zero-dependency forgiving parsers for JSONC, TOML (subset for Codex config.toml),
 * and YAML frontmatter (SKILL.md, Cursor .mdc, Copilot .instructions.md).
 */

export function stripJsonComments(input: string): string {
  let out = "";
  let inString = false;
  let stringChar = "";
  let escaped = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    const next = input[i + 1];

    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === stringChar) {
        inString = false;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      inString = true;
      stringChar = ch;
      out += ch;
      continue;
    }

    // Line comment
    if (ch === "/" && next === "/") {
      while (i < input.length && input[i] !== "\n") i++;
      if (i < input.length) out += "\n";
      continue;
    }

    // Block comment
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < input.length && !(input[i] === "*" && input[i + 1] === "/")) {
        if (input[i] === "\n") out += "\n";
        i++;
      }
      i++;
      continue;
    }

    out += ch;
  }

  // Strip trailing commas outside strings
  return out.replace(/,(\s*[}\]])/g, "$1");
}

export function parseJsonc<T = Record<string, unknown>>(input: string): T | null {
  try {
    return JSON.parse(stripJsonComments(input)) as T;
  } catch {
    return null;
  }
}

export function parseFrontmatter(content: string): {
  data: Record<string, unknown>;
  body: string;
  bodyStartLine: number;
} {
  const normalized = content.replace(/^\uFEFF/, "");
  const match = normalized.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return { data: {}, body: normalized, bodyStartLine: 1 };
  }

  const rawYaml = match[1] ?? "";
  const data: Record<string, unknown> = {};
  const lines = rawYaml.split(/\r?\n/);
  let currentKey: string | null = null;
  let multilineBuf: string[] = [];

  const flushMultiline = () => {
    if (currentKey && multilineBuf.length > 0) {
      data[currentKey] = multilineBuf.join(" ").trim();
    }
    currentKey = null;
    multilineBuf = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    if (currentKey && /^\s+/.test(line)) {
      multilineBuf.push(trimmed.replace(/^-\s+/, ""));
      continue;
    }
    flushMultiline();

    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1]!;
    const rawVal = (kv[2] ?? "").trim();

    if (rawVal === "" || rawVal === "|" || rawVal === ">" || rawVal === "|-" || rawVal === ">-") {
      currentKey = key;
      continue;
    }
    if (rawVal === "true") {
      data[key] = true;
    } else if (rawVal === "false") {
      data[key] = false;
    } else if (/^-?\d+(\.\d+)?$/.test(rawVal)) {
      data[key] = Number(rawVal);
    } else if (rawVal.startsWith("[") && rawVal.endsWith("]")) {
      data[key] = rawVal
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);
    } else {
      data[key] = rawVal.replace(/^["']|["']$/g, "");
    }
  }
  flushMultiline();

  const headerLines = match[0].split(/\r?\n/).length;
  return {
    data,
    body: normalized.slice(match[0].length),
    bodyStartLine: Math.max(1, headerLines),
  };
}

function splitTomlLineComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inDouble) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inSingle) {
      if (ch === "'") inSingle = false;
      continue;
    }
    if (ch === '"') inDouble = true;
    else if (ch === "'") inSingle = true;
    else if (ch === "#") return line.slice(0, i);
  }
  return line;
}

function parseTomlValue(raw: string): unknown {
  const v = raw.trim();
  if (v === "true") return true;
  if (v === "false") return false;
  if (/^-?\d+$/.test(v)) return Number(v);
  if (/^-?\d+\.\d+$/.test(v)) return Number(v);
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  if (v.startsWith("[") && v.endsWith("]")) {
    const inner = v.slice(1, -1).trim();
    if (!inner) return [];
    const items: unknown[] = [];
    let buf = "";
    let inQ: string | null = null;
    let esc = false;
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i]!;
      if (inQ) {
        buf += ch;
        if (esc) esc = false;
        else if (ch === "\\" && inQ === '"') esc = true;
        else if (ch === inQ) inQ = null;
      } else if (ch === '"' || ch === "'") {
        inQ = ch;
        buf += ch;
      } else if (ch === ",") {
        if (buf.trim()) items.push(parseTomlValue(buf));
        buf = "";
      } else {
        buf += ch;
      }
    }
    if (buf.trim()) items.push(parseTomlValue(buf));
    return items;
  }
  if (v.startsWith("{") && v.endsWith("}")) {
    const obj: Record<string, unknown> = {};
    const inner = v.slice(1, -1).trim();
    if (!inner) return obj;
    for (const part of inner.split(",")) {
      const eq = part.indexOf("=");
      if (eq > 0) {
        const k = part.slice(0, eq).trim().replace(/^["']|["']$/g, "");
        obj[k] = parseTomlValue(part.slice(eq + 1));
      }
    }
    return obj;
  }
  return v;
}

function parseTomlKeyPath(pathStr: string): string[] {
  const keys: string[] = [];
  let buf = "";
  let inQ: string | null = null;
  for (let i = 0; i < pathStr.length; i++) {
    const ch = pathStr[i]!;
    if (inQ) {
      if (ch === inQ) inQ = null;
      else buf += ch;
    } else if (ch === '"' || ch === "'") {
      inQ = ch;
    } else if (ch === ".") {
      if (buf.trim()) keys.push(buf.trim());
      buf = "";
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) keys.push(buf.trim());
  return keys;
}

export function parseToml(input: string): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let current: Record<string, unknown> = root;

  for (const rawLine of input.split(/\r?\n/)) {
    const clean = splitTomlLineComment(rawLine).trim();
    if (!clean) continue;

    if (clean.startsWith("[") && clean.endsWith("]") && !clean.startsWith("[[")) {
      const path = parseTomlKeyPath(clean.slice(1, -1));
      let node = root;
      for (const seg of path) {
        if (!node[seg] || typeof node[seg] !== "object" || Array.isArray(node[seg])) {
          node[seg] = {};
        }
        node = node[seg] as Record<string, unknown>;
      }
      current = node;
      continue;
    }

    const eq = clean.indexOf("=");
    if (eq > 0) {
      const key = clean.slice(0, eq).trim().replace(/^["']|["']$/g, "");
      const val = clean.slice(eq + 1).trim();
      current[key] = parseTomlValue(val);
    }
  }

  return root;
}
