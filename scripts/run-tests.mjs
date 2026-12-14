import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  formatSummaryTable,
  parsePlaywrightJson,
  parsePytestCoverageJson,
  parsePytestJunitXml,
  parseVitestCoverageJson,
  parseVitestJson,
  readTextSafe,
} from "./summary.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function quoteWinArg(arg) {
  return process.platform === "win32" && /\s/.test(arg) ? `"${arg}"` : arg;
}

export function runCommandStep(step) {
  console.log(`\n=== ${step.name} ===`);
  const startedAt = performance.now();
  const args = step.args.map(quoteWinArg);
  const result = spawnSync(step.cmd, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: step.env ? { ...process.env, ...step.env } : process.env,
  });
  const durationMs = performance.now() - startedAt;

  let passed = true;
  if (result.error) {
    console.error(`\nError running ${step.name}: ${result.error.message}`);
    passed = false;
  } else if (result.signal || result.status !== 0) {
    console.error(`\nFailed: ${step.name} (exit code ${result.status ?? 1})`);
    passed = false;
  }

  return {
    passed,
    durationMs,
  };
}

export function runTestSuites({ unitOnly = false } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "accountable-tests-"));
  const pyJunitPath = path.join(tmpDir, "pytest-junit.xml");
  const pyCovPath = path.join(tmpDir, "pytest-cov.json");
  const vitestJsonPath = path.join(tmpDir, "vitest.json");
  const vitestCovPath = path.join(repoRoot, "frontend", "coverage", "coverage-summary.json");
  const playwrightJsonPath = path.join(tmpDir, "playwright.json");

  const suites = [
    {
      name: "Backend tests (pytest)",
      cmd: "uv",
      args: [
        "run",
        "--frozen",
        "pytest",
        "--cov=backend/app",
        "--cov-report=term-missing",
        `--cov-report=json:${pyCovPath}`,
        `--junitxml=${pyJunitPath}`,
        "backend/tests",
      ],
      readMetrics: () => ({
        counts: parsePytestJunitXml(readTextSafe(pyJunitPath)),
        coverage: parsePytestCoverageJson(readTextSafe(pyCovPath)),
      }),
    },
    {
      name: "Frontend tests (Vitest)",
      cmd: "npm",
      args: [
        "--workspace",
        "frontend",
        "run",
        "test",
        "--",
        "--reporter=default",
        "--reporter=json",
        `--outputFile.json=${vitestJsonPath}`,
        "--coverage.reporter=text",
        "--coverage.reporter=html",
        "--coverage.reporter=json-summary",
      ],
      beforeRun: () => fs.rmSync(vitestCovPath, { force: true }),
      readMetrics: () => ({
        counts: parseVitestJson(readTextSafe(vitestJsonPath)),
        coverage: parseVitestCoverageJson(readTextSafe(vitestCovPath)),
      }),
    },
    {
      name: "End-to-end tests (Playwright)",
      skip: unitOnly,
      cmd: "npx",
      args: [
        "playwright",
        "test",
        "--config=e2e/playwright.config.ts",
        "--add-reporter=json",
      ],
      env: { PLAYWRIGHT_JSON_OUTPUT_FILE: playwrightJsonPath },
      readMetrics: () => ({
        counts: parsePlaywrightJson(readTextSafe(playwrightJsonPath)),
        coverage: null,
      }),
    },
  ];

  const results = [];
  try {
    for (const suite of suites) {
      if (suite.skip) {
        results.push({
          name: suite.name,
          category: "test",
          status: "SKIP",
          counts: null,
          coverage: null,
          durationMs: null,
        });
        continue;
      }

      suite.beforeRun?.();
      const { passed, durationMs } = runCommandStep(suite);
      const { counts, coverage } = suite.readMetrics();
      results.push({
        name: suite.name,
        category: "test",
        status: passed ? "PASS" : "FAIL",
        counts,
        coverage,
        durationMs,
      });
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  return results;
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  const unitOnly = process.argv.includes("--unit-only");
  const startedAt = performance.now();
  const results = runTestSuites({ unitOnly });
  const totalDurationMs = performance.now() - startedAt;

  console.log(formatSummaryTable(results, { title: "Test Summary", totalDurationMs }));

  const failed = results.filter((r) => r.status === "FAIL").map((r) => r.name);
  if (failed.length > 0) {
    console.error(`\nTest run failed in: ${failed.join(", ")}`);
    process.exit(1);
  }

  console.log("\nAll test suites passed.");
}
