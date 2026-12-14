import { spawnSync } from "node:child_process";

const steps = [
  {
    name: "Frontend format (Prettier)",
    cmd: "npm",
    args: ["--workspace", "frontend", "run", "format"],
  },
  {
    name: "Backend format (ruff format)",
    cmd: "uv",
    args: ["run", "--frozen", "ruff", "format", "backend"],
  },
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
  console.error(`\nFormat failed in: ${failed.join(", ")}`);
  process.exit(1);
}

console.log("\nFormatting complete.");
