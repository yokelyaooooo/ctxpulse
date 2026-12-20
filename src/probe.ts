import { spawn, spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import { canonicalJson, estimateJsonSchemaTokens, sha256 } from "./tokens.js";
import type { McpServerInfo, McpToolInfo } from "./types.js";

function killTree(pid: number | undefined): void {
  if (!pid) return;
  try {
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      process.kill(-pid, "SIGKILL");
    }
  } catch {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // already exited
    }
  }
}

function normalizeTools(rawTools: unknown): McpToolInfo[] {
  if (!Array.isArray(rawTools)) return [];
  const tools: McpToolInfo[] = [];

  for (const item of rawTools) {
    if (!item || typeof item !== "object") continue;
    const t = item as Record<string, unknown>;
    const name = String(t.name ?? "unnamed");
    const description = String(t.description ?? "");
    const inputSchema = t.inputSchema ?? t.parameters ?? {};
    const canonicalTool = canonicalJson({
      name,
      description,
      inputSchema,
      annotations: t.annotations ?? null,
    });
    const { bytes, tokens } = estimateJsonSchemaTokens(canonicalTool);
    tools.push({
      name,
      description,
      inputSchema,
      bytes,
      tokens,
      sha256: sha256(canonicalTool),
    });
  }

  return tools.sort((a, b) => a.name.localeCompare(b.name));
}

async function probeStdio(server: McpServerInfo, timeoutMs: number): Promise<McpToolInfo[]> {
  if (!server.command) {
    throw new Error("Missing stdio command");
  }

  return new Promise<McpToolInfo[]>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    const child = spawn(server.command!, server.args ?? [], {
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
      detached: process.platform !== "win32",
      env: process.env,
    });

    const timer = setTimeout(() => {
      killTree(child.pid);
      finish(() => reject(new Error(`Timeout after ${timeoutMs}ms waiting for tools/list`)));
    }, timeoutMs);

    const rl = createInterface({ input: child.stdout });
    const send = (msg: Record<string, unknown>) => {
      try {
        child.stdin.write(`${JSON.stringify(msg)}\n`);
      } catch {
        // ignore broken pipe
      }
    };

    let stderrTail = "";
    child.stderr.on("data", (chunk) => {
      stderrTail = (stderrTail + String(chunk)).slice(-300);
    });

    child.on("error", (err) => {
      killTree(child.pid);
      finish(() => reject(err));
    });

    child.on("exit", (code) => {
      if (!settled) {
        finish(() => reject(new Error(`Server exited (${code ?? "signal"})${stderrTail ? `: ${stderrTail.trim()}` : ""}`)));
      }
    });

    rl.on("line", (line) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith("{")) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(trimmed) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.id === 1) {
        if (msg.error) {
          killTree(child.pid);
          finish(() => reject(new Error(`initialize failed: ${JSON.stringify(msg.error)}`)));
          return;
        }
        send({ jsonrpc: "2.0", method: "notifications/initialized" });
        send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
      } else if (msg.id === 2) {
        killTree(child.pid);
        if (msg.error) {
          finish(() => reject(new Error(`tools/list failed: ${JSON.stringify(msg.error)}`)));
          return;
        }
        const result = (msg.result ?? {}) as Record<string, unknown>;
        finish(() => resolve(normalizeTools(result.tools)));
      }
    });

    send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "ctxpulse", version: "0.1.0" },
      },
    });
  });
}

async function probeHttp(server: McpServerInfo, timeoutMs: number): Promise<McpToolInfo[]> {
  if (!server.url) throw new Error("Missing HTTP MCP URL");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const postRpc = async (body: Record<string, unknown>, sessionId?: string): Promise<{ data: Record<string, unknown> | null; sessionId?: string }> => {
    const headers: Record<string, string> = {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    };
    if (sessionId) headers["mcp-session-id"] = sessionId;

    const res = await fetch(server.url!, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    const nextSession = res.headers.get("mcp-session-id") ?? sessionId;
    const text = await res.text();
    if (!text.trim()) return { data: null, sessionId: nextSession };

    const ctype = res.headers.get("content-type") ?? "";
    if (ctype.includes("text/event-stream") || text.startsWith("event:") || text.startsWith("data:")) {
      const dataLines = text
        .split(/\r?\n/)
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).trim())
        .filter((l) => l.startsWith("{"));
      const last = dataLines[dataLines.length - 1];
      return { data: last ? (JSON.parse(last) as Record<string, unknown>) : null, sessionId: nextSession };
    }
    return { data: JSON.parse(text) as Record<string, unknown>, sessionId: nextSession };
  };

  try {
    const init = await postRpc({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "ctxpulse", version: "0.1.0" },
      },
    });
    if (init.data?.error) {
      throw new Error(`initialize failed: ${JSON.stringify(init.data.error)}`);
    }
    await postRpc({ jsonrpc: "2.0", method: "notifications/initialized" }, init.sessionId).catch(() => null);
    const list = await postRpc({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }, init.sessionId);
    if (list.data?.error) {
      throw new Error(`tools/list failed: ${JSON.stringify(list.data.error)}`);
    }
    const result = (list.data?.result ?? {}) as Record<string, unknown>;
    return normalizeTools(result.tools);
  } finally {
    clearTimeout(timer);
  }
}

export async function probeMcpServers(
  servers: McpServerInfo[],
  timeoutMs = 8000,
): Promise<void> {
  const active = servers.filter((s) => !s.disabled);

  await Promise.all(
    active.map(async (server) => {
      try {
        let tools: McpToolInfo[] = [];
        if (server.transport === "stdio") {
          tools = await probeStdio(server, timeoutMs);
        } else if (server.transport === "http" || server.transport === "sse") {
          tools = await probeHttp(server, timeoutMs);
        } else {
          server.probeStatus = "skipped";
          return;
        }

        const totalBytes = tools.reduce((sum, t) => sum + t.bytes, 0);
        const totalTokens = tools.reduce((sum, t) => sum + t.tokens, 0);
        const schemaHash = sha256(
          canonicalJson(tools.map((t) => ({ name: t.name, sha256: t.sha256 }))),
        );

        server.tools = tools;
        server.toolCount = tools.length;
        server.schemaBytes = totalBytes;
        server.alwaysOnTokens = totalTokens;
        server.schemaHash = schemaHash;
        server.probeStatus = "probed";
        server.estimateBasis = `live tools/list handshake (${tools.length} tools, ${totalBytes} UTF-8 bytes)`;
      } catch (err) {
        server.probeStatus = "failed";
        server.probeError = err instanceof Error ? err.message : String(err);
      }
    }),
  );
}
