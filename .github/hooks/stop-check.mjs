import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const MAX_OUTPUT_CHARS = 4000;

function trimOutput(stdout, stderr) {
  const combined = [stdout, stderr].filter(Boolean).join("\n").trim();
  if (combined.length <= MAX_OUTPUT_CHARS) return combined;
  return `...(truncated)...\n${combined.slice(-MAX_OUTPUT_CHARS)}`;
}

function runQuickCheck(cwd) {
  const result = spawnSync("npm", ["run", "check:quick"], {
    cwd,
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  const ok = !result.error && !result.signal && result.status === 0;
  return {
    ok,
    status: result.status ?? 1,
    output: result.error ? result.error.message : trimOutput(result.stdout, result.stderr),
  };
}

export function handleAgentStop(payload, { runCheck = runQuickCheck } = {}) {
  // Block at most once per turn continuation so the hook cannot loop forever.
  if (payload?.stop_hook_active || payload?.stopHookActive) {
    return {};
  }

  const cwd = process.env.COPILOT_PROJECT_DIR || payload?.cwd || process.cwd();
  const check = runCheck(cwd);
  if (check.ok) {
    return {};
  }

  const details = check.output ? `\n\n${check.output}` : "";
  return {
    decision: "block",
    reason: `npm run check:quick failed (exit code ${check.status}). Fix the failures before stopping:${details}`,
  };
}

function main() {
  const raw = fs.readFileSync(0, "utf8").trim();
  let payload = {};
  if (raw) {
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = {};
    }
  }
  const response = handleAgentStop(payload);
  process.stdout.write(`${JSON.stringify(response)}\n`);
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  main();
}
