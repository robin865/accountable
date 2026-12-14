import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

const isMainConfigLoad = !process.env.ACCOUNTABLE_E2E_DB_PATH;
const testDbPath =
  process.env.ACCOUNTABLE_E2E_DB_PATH ||
  path.join(os.tmpdir(), `accountable-e2e-${process.pid}.db`);
process.env.ACCOUNTABLE_E2E_DB_PATH = testDbPath;
if (isMainConfigLoad && fs.existsSync(testDbPath)) {
  fs.unlinkSync(testDbPath);
}

const API_PORT = 8123;
const WEB_PORT = 5174;

const backendEnv: Record<string, string> = {};
for (const [k, v] of Object.entries(process.env)) {
  if (v !== undefined && k !== "DATABASE_URL") {
    backendEnv[k] = v;
  }
}
backendEnv.ACCOUNTABLE_DB_PATH = testDbPath;

function detectBrowserLaunch(): { channel?: string; executablePath?: string } {
  const candidates = [
    "/opt/google/chrome/chrome",
    "/usr/bin/google-chrome",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  if (candidates.some((p) => fs.existsSync(p))) {
    return { channel: "chrome" };
  }
  const chromiumCandidates = ["/snap/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/chromium"];
  for (const p of chromiumCandidates) {
    if (fs.existsSync(p)) {
      return { executablePath: p };
    }
  }
  return { channel: "chrome" };
}

const browserLaunch = detectBrowserLaunch();

const repoRoot = path.resolve(__dirname, "..");

export default defineConfig({
  testDir: "./tests",
  globalTeardown: "./global-teardown.ts",
  workers: 1,
  fullyParallel: false,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: path.join(repoRoot, "playwright-report") }],
  ],
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    viewport: { width: 1440, height: 900 },
    trace: "on-first-retry",
    ...(browserLaunch.channel ? { channel: browserLaunch.channel } : {}),
    ...(browserLaunch.executablePath
      ? { launchOptions: { executablePath: browserLaunch.executablePath } }
      : {}),
  },
  webServer: [
    {
      command: `uv run --frozen uvicorn backend.app.main:app --host 127.0.0.1 --port ${API_PORT}`,
      cwd: repoRoot,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: backendEnv,
    },
    {
      command: `npm --workspace frontend run dev -- --port ${WEB_PORT} --strictPort`,
      cwd: repoRoot,
      url: `http://127.0.0.1:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...process.env,
        VITE_API_TARGET: `http://127.0.0.1:${API_PORT}`,
      },
    },
  ],
});
