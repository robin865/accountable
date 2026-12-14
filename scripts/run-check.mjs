import { spawnSync } from "node:child_process";

const quick = process.argv.includes("--quick");

const steps = [
  {
    name: "Frontend format (Prettier)",
    cmd: "npm",
    args: ["--workspace", "frontend", "run", "format:check"],
  },
  {
    name: "Frontend lint (ESLint)",
    cmd: "npm",
    args: ["--workspace", "frontend", "run", "lint"],
  },
  {
    name: "Frontend typecheck (tsc)",
    cmd: "npm",
    args: ["--workspace", "frontend", "run", "typecheck"],
  },
  {
    name: "Backend format (ruff format)",
    cmd: "uv",
    args: ["run", "ruff", "format", "--check", "backend"],
  },
  {
    name: "Backend lint (ruff check)",
    cmd: "uv",
    args: ["run", "ruff", "check", "backend"],
  },
  {
    name: "Backend typecheck (ty)",
    cmd: "uv",
    args: ["run", "ty", "check", "backend"],
  },
  {
    name: "Secret scan - git history (gitleaks)",
    cmd: "gitleaks",
    args: ["git", "--no-banner", "."],
  },
  {
    name: "Secret scan - tracked changes (gitleaks)",
    cmd: "gitleaks",
    args: ["git", "--pre-commit", "--no-banner", "."],
  },
  ...(quick
    ? [
        {
          name: "Unit tests (backend + frontend)",
          cmd: "node",
          args: ["scripts/run-tests.mjs", "--unit-only"],
        },
      ]
    : [
        {
          name: "All tests (npm test)",
          cmd: "npm",
          args: ["test"],
        },
      ]),
];

const failed = [];

for (const step of steps) {
  console.log(`\n=== ${step.name} ===`);
  const result = spawnSync(step.cmd, step.args, {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.error) {
    console.error(`\nError running ${step.name}: ${result.error.message}`);
    failed.push(step.name);
  } else if (result.signal || result.status !== 0) {
    console.error(`\nFailed: ${step.name} (exit code ${result.status ?? 1})`);
    failed.push(step.name);
  }
}

if (failed.length > 0) {
  console.error(`\nCheck failed in:\n- ${failed.join("\n- ")}`);
  process.exit(1);
}

console.log(`\nAll ${quick ? "quick " : ""}checks passed.`);
