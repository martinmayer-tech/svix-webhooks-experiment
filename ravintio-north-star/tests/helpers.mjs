// Shared helpers for the pack tests. Node built-ins only.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const PACK = join(dirname(fileURLToPath(import.meta.url)), "..");

// Runs a hook script with a JSON payload on stdin.
export function runHook(script, payload, opts = {}) {
  return spawnSync(process.execPath, [join(PACK, script)], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    cwd: opts.cwd,
    env: { ...process.env, ...(opts.env ?? {}) },
  });
}

// Runs a pack script with arguments.
export function runScript(script, args, opts = {}) {
  return spawnSync(process.execPath, [join(PACK, script), ...args], {
    encoding: "utf8",
    cwd: opts.cwd,
    env: { ...process.env, ...(opts.env ?? {}) },
  });
}

// Makes a temp folder and returns it with a cleanup function.
export function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), "rns-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
