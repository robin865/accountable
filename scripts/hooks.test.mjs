import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { decideEnvEdit } from "../.github/hooks/block-env-edit.mjs";
import { handleAgentStop } from "../.github/hooks/stop-check.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const blockEnvScript = path.join(repoRoot, ".github", "hooks", "block-env-edit.mjs");
const stopCheckScript = path.join(repoRoot, ".github", "hooks", "stop-check.mjs");

function runHookScript(scriptPath, payload) {
  const result = spawnSync(process.execPath, [scriptPath], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    cwd: repoRoot,
    env: { ...process.env, COPILOT_PROJECT_DIR: repoRoot },
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim() ? JSON.parse(result.stdout.trim()) : null;
}

describe("block-env-edit preToolUse hook", () => {
  it("denies file-editing tools targeting .env in relative, absolute, or nested paths", () => {
    for (const target of [".env", "./.env", path.join(repoRoot, ".env"), "backend/../.env", ".env.local"]) {
      const decision = decideEnvEdit({
        toolName: "edit",
        toolArgs: { path: target },
        cwd: repoRoot,
      });
      assert.equal(decision?.permissionDecision, "deny", `expected deny for ${target}`);
    }

    const createDecision = decideEnvEdit({
      toolName: "create",
      toolArgs: JSON.stringify({ path: ".env", file_text: "SECRET=1" }),
      cwd: repoRoot,
    });
    assert.equal(createDecision?.permissionDecision, "deny");

    const patchDecision = decideEnvEdit({
      toolName: "apply_patch",
      toolArgs: { patch: "*** Begin Patch\n*** Update File: .env\n@@\n+A=1\n*** End Patch" },
      cwd: repoRoot,
    });
    assert.equal(patchDecision?.permissionDecision, "deny");
  });

  it("allows editing .env.example and regular source files", () => {
    for (const target of [".env.example", "README.md", "backend/app/config.py"]) {
      assert.equal(
        decideEnvEdit({ toolName: "edit", toolArgs: { path: target }, cwd: repoRoot }),
        null,
        `expected allow for ${target}`,
      );
    }
  });

  it("denies shell commands that write to .env while allowing safe commands", () => {
    for (const command of [
      "echo SECRET=1 > .env",
      "cat foo >> ./.env",
      "printf 'A=1\n' | tee .env",
      "sed -i 's/a/b/' .env",
      "cp .env.example .env",
      "python3 -c \"open('.env', 'w').write('x')\"",
    ]) {
      const decision = decideEnvEdit({
        toolName: "bash",
        toolArgs: { command },
        cwd: repoRoot,
      });
      assert.equal(decision?.permissionDecision, "deny", `expected deny for: ${command}`);
    }

    for (const command of [
      "echo EXAMPLE=1 > .env.example",
      "ls -la .env*",
      "git status",
      "npm run check:quick",
    ]) {
      assert.equal(
        decideEnvEdit({ toolName: "bash", toolArgs: { command }, cwd: repoRoot }),
        null,
        `expected allow for: ${command}`,
      );
    }
  });

  it("returns deny JSON over stdin/stdout when invoked as a CLI hook", () => {
    const out = runHookScript(blockEnvScript, {
      toolName: "edit",
      toolArgs: { path: ".env" },
      cwd: repoRoot,
    });
    assert.equal(out?.permissionDecision, "deny");
    assert.match(out?.permissionDecisionReason ?? "", /\.env/);

    const allowedOut = runHookScript(blockEnvScript, {
      toolName: "edit",
      toolArgs: { path: ".env.example" },
      cwd: repoRoot,
    });
    assert.equal(allowedOut, null);
  });
});

describe("stop-check agentStop hook", () => {
  it("blocks with failure output on first failing turn and allows stopping when stop_hook_active is true", () => {
    let calls = 0;
    const failingCheck = () => {
      calls++;
      return { ok: false, status: 1, output: "ESLint failed: no-unused-vars" };
    };

    const first = handleAgentStop({ stop_hook_active: false, cwd: repoRoot }, { runCheck: failingCheck });
    assert.equal(first.decision, "block");
    assert.match(first.reason, /npm run check:quick failed/);
    assert.match(first.reason, /no-unused-vars/);
    assert.equal(calls, 1);

    const second = handleAgentStop({ stop_hook_active: true, cwd: repoRoot }, { runCheck: failingCheck });
    assert.deepEqual(second, {});
    assert.equal(calls, 1, "should not re-run check when stop_hook_active is true");
  });

  it("returns empty object when check passes", () => {
    const result = handleAgentStop(
      { stop_hook_active: false, cwd: repoRoot },
      { runCheck: () => ({ ok: true, status: 0, output: "All quick checks passed." }) },
    );
    assert.deepEqual(result, {});
  });

  it("allows stopping immediately via CLI when stop_hook_active is true", () => {
    const out = runHookScript(stopCheckScript, {
      sessionId: "test-session",
      cwd: repoRoot,
      stopReason: "end_turn",
      stop_hook_active: true,
    });
    assert.deepEqual(out, {});
  });
});
