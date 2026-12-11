import fs from "node:fs";

export default async function globalTeardown() {
  const dbPath = process.env.ACCOUNTABLE_E2E_DB_PATH;
  if (!dbPath) return;
  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    const candidate = `${dbPath}${suffix}`;
    if (fs.existsSync(candidate)) {
      try {
        fs.unlinkSync(candidate);
      } catch {
        // Ignore cleanup errors on locked temp files
      }
    }
  }
}
