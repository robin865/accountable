import { spawn } from "node:child_process";

const apiPort = process.env.API_PORT || "8001";
const apiTarget = process.env.VITE_API_TARGET || `http://127.0.0.1:${apiPort}`;

const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";

const child = spawn(
  npxCmd,
  [
    "concurrently",
    "-n",
    "api,web",
    "-c",
    "cyan,green",
    `uv run uvicorn backend.app.main:app --reload --host 127.0.0.1 --port ${apiPort}`,
    "npm --workspace frontend run dev",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      API_PORT: apiPort,
      VITE_API_TARGET: apiTarget,
    },
  }
);

child.on("error", (err) => {
  console.error(`Failed to start dev servers: ${err.message}`);
  process.exit(1);
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
