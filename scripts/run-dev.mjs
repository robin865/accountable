import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const apiPortRaw = (process.env.API_PORT ?? "8001").trim();
if (!/^\d+$/.test(apiPortRaw)) {
  console.error(
    `Invalid API_PORT "${apiPortRaw}": must be an integer between 1 and 65535.`
  );
  process.exit(1);
}
const apiPortNum = Number(apiPortRaw);
if (apiPortNum < 1 || apiPortNum > 65535) {
  console.error(
    `Invalid API_PORT "${apiPortRaw}": must be between 1 and 65535.`
  );
  process.exit(1);
}
const apiPort = String(apiPortNum);
const apiTarget = process.env.VITE_API_TARGET || `http://127.0.0.1:${apiPort}`;

const require = createRequire(import.meta.url);
const concurrentlyPkgPath = require.resolve("concurrently/package.json");
const concurrentlyPkg = require(concurrentlyPkgPath);
const concurrentlyBin = path.resolve(
  path.dirname(concurrentlyPkgPath),
  concurrentlyPkg.bin.concurrently
);

const child = spawn(
  process.execPath,
  [
    concurrentlyBin,
    "-n",
    "api,web",
    "-c",
    "cyan,green",
    `uv run --frozen uvicorn backend.app.main:app --reload --host 127.0.0.1 --port ${apiPort}`,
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
