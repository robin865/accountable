import { performance } from "node:perf_hooks";

import { runCommandStep, runTestSuites } from "./run-tests.mjs";
import { formatSummaryTable } from "./summary.mjs";

const quick = process.argv.includes("--quick");

const checkSteps = [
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
    args: ["run", "--frozen", "ruff", "format", "--check", "backend"],
  },
  {
    name: "Backend lint (ruff check)",
    cmd: "uv",
    args: ["run", "--frozen", "ruff", "check", "backend"],
  },
  {
    name: "Backend typecheck (ty)",
    cmd: "uv",
    args: ["run", "--frozen", "ty", "check", "backend"],
  },
  {
    name: "Secret scan - git history (gitleaks)",
    cmd: "gitleaks",
    args: ["git", "--no-banner", "."],
  },
  {
    name: "Secret scan - staged changes (gitleaks)",
    cmd: "gitleaks",
    args: ["git", "--pre-commit", "--staged", "--no-banner", "."],
  },
  {
    name: "Secret scan - unstaged changes (gitleaks)",
    cmd: "gitleaks",
    args: ["git", "--pre-commit", "--no-banner", "."],
  },
];

const startedAt = performance.now();
const results = [];

for (const step of checkSteps) {
  const { passed, durationMs } = runCommandStep(step);
  results.push({
    name: step.name,
    category: "check",
    status: passed ? "PASS" : "FAIL",
    counts: null,
    coverage: null,
    durationMs,
  });
}

results.push(...runTestSuites({ unitOnly: quick }));

const totalDurationMs = performance.now() - startedAt;
const summaryTitle = quick ? "Quick Check Summary" : "Check Summary";
console.log(formatSummaryTable(results, { title: summaryTitle, totalDurationMs }));

const failed = results.filter((r) => r.status === "FAIL").map((r) => r.name);
if (failed.length > 0) {
  console.error(`\nCheck failed in:\n- ${failed.join("\n- ")}`);
  process.exit(1);
}

console.log(`\nAll ${quick ? "quick " : ""}checks passed.`);
