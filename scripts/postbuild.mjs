import { chmodSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const cliPath = resolve("dist/cli.js");
if (existsSync(cliPath)) {
  try {
    chmodSync(cliPath, 0o755);
  } catch {
    // Windows chmod is a no-op; ignore safely.
  }
}
