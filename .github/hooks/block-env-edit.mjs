import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const FILE_EDIT_TOOLS = new Set([
  "edit",
  "create",
  "str_replace_editor",
  "write",
  "multiedit",
  "apply_patch",
]);

const SHELL_TOOLS = new Set(["bash", "powershell"]);

const MUTATING_COMMANDS = new Set([
  "cp",
  "mv",
  "rm",
  "touch",
  "truncate",
  "install",
  "ln",
  "tee",
  "set-content",
  "add-content",
  "out-file",
  "remove-item",
  "new-item",
  "copy-item",
  "move-item",
]);

function parseToolArgs(payload) {
  const raw = payload.toolArgs ?? payload.tool_input;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" ? raw : {};
}

function resolveWithSymlinks(targetPath) {
  try {
    return fs.realpathSync(targetPath);
  } catch {
    try {
      const parentReal = fs.realpathSync(path.dirname(targetPath));
      return path.join(parentReal, path.basename(targetPath));
    } catch {
      return path.resolve(targetPath);
    }
  }
}

export function isProtectedEnvPath(rawPath, cwd) {
  if (typeof rawPath !== "string") return false;
  const trimmed = rawPath.trim().replace(/^['"]|['"]$/g, "");
  if (!trimmed) return false;

  const candidate = path.isAbsolute(trimmed) ? trimmed : path.resolve(cwd, trimmed);
  const resolved = resolveWithSymlinks(candidate);
  const base = path.basename(resolved);
  return base === ".env" || (base.startsWith(".env.") && base !== ".env.example");
}

function extractPatchPaths(patchText) {
  if (typeof patchText !== "string") return [];
  const paths = [];
  for (const match of patchText.matchAll(/^\*\*\*\s+(?:Add|Update|Delete)\s+File:\s*(.+)$/gm)) {
    paths.push(match[1].trim());
  }
  return paths;
}

function shellWritesEnv(command, cwd) {
  if (typeof command !== "string" || !command.trim()) return false;

  // Catch shell output redirections (> .env, >> ./.env, 1>.env, &>.env, >|.env)
  for (const match of command.matchAll(/(?:^|[\s;&|])(?:\d*>>?|\&>>?|>\||>)\s*([^\s"'|;&>]+|"[^"]+"|'[^']+')/g)) {
    if (isProtectedEnvPath(match[1], cwd)) return true;
  }

  // Catch dd of=.env
  for (const match of command.matchAll(/\bof=([^\s"'|;&>]+|"[^"]+"|'[^']+')/g)) {
    if (isProtectedEnvPath(match[1], cwd)) return true;
  }

  // Inspect command segments split by shell operators
  const segments = command.split(/\s*(?:&&|\|\||;|\||\n)\s*/);
  for (const segment of segments) {
    const tokens = [...segment.matchAll(/"([^"]+)"|'([^']+)'|([^\s]+)/g)].map(
      (m) => m[1] ?? m[2] ?? m[3],
    );
    if (tokens.length === 0) continue;

    // Skip leading env assignments (FOO=bar cmd ...)
    let idx = 0;
    while (idx < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[idx])) idx++;
    if (idx >= tokens.length) continue;

    const cmdName = path.basename(tokens[idx]).toLowerCase();
    const argTokens = tokens.slice(idx + 1);
    const hasProtectedArg = argTokens.some((tok) => isProtectedEnvPath(tok, cwd));

    if (MUTATING_COMMANDS.has(cmdName) && hasProtectedArg) {
      return true;
    }

    if ((cmdName === "sed" || cmdName === "perl") && hasProtectedArg) {
      const hasInPlaceFlag = argTokens.some((tok) => /^-[^-]*i/.test(tok) || tok === "--in-place");
      if (hasInPlaceFlag) return true;
    }

    // Inline python/node/ruby scripts writing to .env
    if (
      ["python", "python3", "node", "ruby", "uv"].includes(cmdName) &&
      /(?:^|[\s'"/(])(?:\.\/|[^\s'"/(]+\/)?\.env(?:\.(?!example\b)[A-Za-z0-9_.-]+)?(?:['")\s]|$)/.test(
        segment,
      ) &&
      /(?:writeFile|appendFile|write_text|write_bytes|unlink|rename|open\([^)]*['"][wax+])/i.test(
        segment,
      )
    ) {
      return true;
    }
  }

  return false;
}

export function decideEnvEdit(payload) {
  const toolName = String(payload.toolName || payload.tool_name || "").toLowerCase();
  const args = parseToolArgs(payload);
  const cwd = payload.cwd || process.env.COPILOT_PROJECT_DIR || process.cwd();

  if (FILE_EDIT_TOOLS.has(toolName)) {
    const candidates = [
      args.path,
      args.file_path,
      args.filePath,
      ...extractPatchPaths(args.patch ?? args.input ?? args.text),
    ];
    if (Array.isArray(args.edits)) {
      for (const edit of args.edits) {
        if (edit && typeof edit === "object") {
          candidates.push(edit.path, edit.file_path, edit.filePath);
        }
      }
    }
    if (candidates.some((p) => isProtectedEnvPath(p, cwd))) {
      return {
        permissionDecision: "deny",
        permissionDecisionReason: "Editing .env is blocked by project hook.",
      };
    }
  }

  if (SHELL_TOOLS.has(toolName)) {
    if (shellWritesEnv(args.command, cwd)) {
      return {
        permissionDecision: "deny",
        permissionDecisionReason: "Editing .env via shell command is blocked by project hook.",
      };
    }
  }

  return null;
}

function main() {
  const raw = fs.readFileSync(0, "utf8").trim();
  if (!raw) return;
  const payload = JSON.parse(raw);
  if (!payload || typeof payload !== "object") return;
  const decision = decideEnvEdit(payload);
  if (decision) {
    process.stdout.write(`${JSON.stringify(decision)}\n`);
  }
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  main();
}
