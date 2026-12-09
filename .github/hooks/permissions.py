#!/usr/bin/env python3
"""Project-level preToolUse permission hook for Copilot CLI."""

import json
import os
import re
import sys

GIT_PUSH_ALL_RE = re.compile(
    r"(?:^|[;&|]\s*)git\s+push\b(?:\s+[^\s;&|]+)*\s+-a(?:\s|$|[;&|])"
)


def parse_args(payload: dict) -> dict:
    raw = payload.get("toolArgs")
    if raw is None:
        raw = payload.get("tool_input")
    if isinstance(raw, str):
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError:
            return {}
    return raw if isinstance(raw, dict) else {}


def decide(payload: dict) -> dict | None:
    tool_name = str(payload.get("toolName") or payload.get("tool_name") or "").lower()
    args = parse_args(payload)

    cwd = payload.get("cwd") or os.getcwd()
    project_dir = os.path.realpath(os.environ.get("COPILOT_PROJECT_DIR") or cwd)

    if tool_name in {"view", "read"}:
        raw_path = args.get("path") or args.get("file_path") or ""
        if isinstance(raw_path, str) and raw_path:
            candidate = raw_path if os.path.isabs(raw_path) else os.path.join(cwd, raw_path)
            env_path = os.path.realpath(os.path.join(project_dir, ".env"))
            if os.path.realpath(candidate) == env_path:
                return {
                    "permissionDecision": "deny",
                    "permissionDecisionReason": "Denied by project rule: Read(./.env)",
                }

    if tool_name in {"bash", "powershell"}:
        cmd = args.get("command") or ""
        if isinstance(cmd, str):
            stripped = cmd.strip()
            if stripped == "npm test":
                return {
                    "permissionDecision": "allow",
                    "permissionDecisionReason": "Allowed by project rule: Bash(npm test)",
                }
            if GIT_PUSH_ALL_RE.search(stripped):
                return {
                    "permissionDecision": "ask",
                    "permissionDecisionReason": "Requires confirmation by project rule: Bash(git push -a)",
                }

    return None


def main() -> int:
    try:
        raw_input = sys.stdin.read().strip()
        if not raw_input:
            return 0
        payload = json.loads(raw_input)
        if not isinstance(payload, dict):
            return 0
        decision = decide(payload)
        if decision is not None:
            print(json.dumps(decision))
    except Exception:
        return 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
