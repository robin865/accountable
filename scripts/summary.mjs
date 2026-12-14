import fs from "node:fs";

export function readTextSafe(filePath) {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

function readXmlIntAttr(attrs, name) {
  const match = new RegExp(`\\b${name}="(\\d+)"`).exec(attrs);
  return match ? Number.parseInt(match[1], 10) : 0;
}

export function parsePytestJunitXml(xmlText) {
  if (!xmlText) return null;
  const matches = [...xmlText.matchAll(/<testsuite\b([^>]*)>/g)];
  if (matches.length === 0) return null;

  let total = 0;
  let failed = 0;
  let skipped = 0;
  for (const [, attrs] of matches) {
    total += readXmlIntAttr(attrs, "tests");
    failed += readXmlIntAttr(attrs, "failures") + readXmlIntAttr(attrs, "errors");
    skipped += readXmlIntAttr(attrs, "skipped");
  }
  const passed = Math.max(0, total - failed - skipped);
  return { total, passed, failed, skipped };
}

export function parsePytestCoverageJson(jsonText) {
  if (!jsonText) return null;
  try {
    const data = JSON.parse(jsonText);
    const pct = data?.totals?.percent_covered;
    return typeof pct === "number" && Number.isFinite(pct) ? pct : null;
  } catch {
    return null;
  }
}

export function parseVitestJson(jsonText) {
  if (!jsonText) return null;
  try {
    const data = JSON.parse(jsonText);
    if (typeof data?.numTotalTests !== "number") return null;
    const passed = data.numPassedTests ?? 0;
    const failed = data.numFailedTests ?? 0;
    const skipped = (data.numPendingTests ?? 0) + (data.numTodoTests ?? 0);
    return {
      total: data.numTotalTests,
      passed,
      failed,
      skipped,
    };
  } catch {
    return null;
  }
}

export function parseVitestCoverageJson(jsonText) {
  if (!jsonText) return null;
  try {
    const data = JSON.parse(jsonText);
    const pct = data?.total?.lines?.pct;
    return typeof pct === "number" && Number.isFinite(pct) ? pct : null;
  } catch {
    return null;
  }
}

export function parsePlaywrightJson(jsonText) {
  if (!jsonText) return null;
  try {
    const stats = JSON.parse(jsonText)?.stats;
    if (!stats || typeof stats.expected !== "number") return null;
    const passed = (stats.expected ?? 0) + (stats.flaky ?? 0);
    const failed = stats.unexpected ?? 0;
    const skipped = stats.skipped ?? 0;
    return {
      total: passed + failed + skipped,
      passed,
      failed,
      skipped,
    };
  } catch {
    return null;
  }
}

export function formatDuration(ms) {
  if (ms == null || Number.isNaN(ms)) return "-";
  const totalTenths = Math.round(ms / 100);
  if (totalTenths < 600) {
    return `${(totalTenths / 10).toFixed(1)}s`;
  }
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

export function formatPercent(pct) {
  if (pct == null || Number.isNaN(pct)) return "-";
  return `${pct.toFixed(1)}%`;
}

export function sumTestCounts(rows) {
  let hasCounts = false;
  let total = 0;
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  for (const row of rows) {
    if (!row.counts) continue;
    hasCounts = true;
    total += row.counts.total;
    passed += row.counts.passed;
    failed += row.counts.failed;
    skipped += row.counts.skipped;
  }
  return hasCounts ? { total, passed, failed, skipped } : null;
}

const COLUMNS = [
  { key: "name", header: "Section", align: "left" },
  { key: "status", header: "Status", align: "left" },
  { key: "total", header: "Total", align: "right" },
  { key: "passed", header: "Pass", align: "right" },
  { key: "failed", header: "Fail", align: "right" },
  { key: "skipped", header: "Skip", align: "right" },
  { key: "coverage", header: "Cov", align: "right" },
  { key: "duration", header: "Time", align: "right" },
];

function toCells(row) {
  const c = row.counts;
  return {
    name: row.name,
    status: row.status,
    total: c ? String(c.total) : "-",
    passed: c ? String(c.passed) : "-",
    failed: c ? String(c.failed) : "-",
    skipped: c ? String(c.skipped) : "-",
    coverage: formatPercent(row.coverage),
    duration: formatDuration(row.durationMs),
  };
}

function padCell(value, width, align) {
  return align === "right" ? value.padStart(width) : value.padEnd(width);
}

export function formatSummaryTable(rows, { title = "Summary", totalDurationMs = null } = {}) {
  const overallStatus = rows.some((r) => r.status === "FAIL") ? "FAIL" : "PASS";
  const totalRow = {
    name: "Total",
    status: overallStatus,
    counts: sumTestCounts(rows),
    coverage: null,
    durationMs: totalDurationMs,
  };

  const dataCells = rows.map(toCells);
  const totalCells = toCells(totalRow);
  const allCells = [...dataCells, totalCells];

  const widths = Object.fromEntries(
    COLUMNS.map((col) => [
      col.key,
      Math.max(col.header.length, ...allCells.map((cell) => cell[col.key].length)),
    ]),
  );

  const border =
    "+" + COLUMNS.map((col) => "-".repeat(widths[col.key] + 2)).join("+") + "+";
  const renderLine = (cells) =>
    "| " +
    COLUMNS.map((col) => padCell(cells[col.key], widths[col.key], col.align)).join(" | ") +
    " |";
  const headerLine = renderLine(
    Object.fromEntries(COLUMNS.map((col) => [col.key, col.header])),
  );

  const lines = [`\n=== ${title} ===`, border, headerLine, border];
  for (let i = 0; i < rows.length; i++) {
    if (i > 0 && rows[i].category && rows[i - 1].category && rows[i].category !== rows[i - 1].category) {
      lines.push(border);
    }
    lines.push(renderLine(dataCells[i]));
  }
  lines.push(border, renderLine(totalCells), border);
  return lines.join("\n");
}
