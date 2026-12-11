import { spawnSync } from "node:child_process";

const steps = [
  { name: "Backend tests (pytest)", cmd: "uv", args: ["run", "pytest", "backend/tests"] },
  { name: "Frontend tests (Vitest)", cmd: "npm", args: ["--workspace", "frontend", "run", "test"] },
  { name: "End-to-end tests (Playwright)", cmd: "npx", args: ["playwright", "test", "--config=e2e/playwright.config.ts"] },
];

for (const step of steps) {
  console.log(`\n=== ${step.name} ===`);
  const result = spawnSync(step.cmd, step.args, {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    console.error(`\nFailed: ${step.name}`);
    process.exit(result.status ?? 1);
  }
}

console.log("\nAll test suites passed.");
