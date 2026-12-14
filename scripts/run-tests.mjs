import { spawnSync } from "node:child_process";

const unitOnly = process.argv.includes("--unit-only");

const steps = [
  { name: "Backend tests (pytest)", cmd: "uv", args: ["run", "pytest", "--cov=backend/app", "backend/tests"] },
  { name: "Frontend tests (Vitest)", cmd: "npm", args: ["--workspace", "frontend", "run", "test"] },
  ...(unitOnly
    ? []
    : [
        {
          name: "End-to-end tests (Playwright)",
          cmd: "npx",
          args: ["playwright", "test", "--config=e2e/playwright.config.ts"],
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
  console.error(`\nTest run failed in: ${failed.join(", ")}`);
  process.exit(1);
}

console.log("\nAll test suites passed.");
