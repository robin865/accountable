import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formatDuration,
  formatSummaryTable,
  parsePlaywrightJson,
  parsePytestCoverageJson,
  parsePytestJunitXml,
  parseVitestCoverageJson,
  parseVitestJson,
} from "./summary.mjs";

describe("test report parsers", () => {
  it("parses pytest JUnit XML across single or multiple testsuites", () => {
    const xml =
      '<testsuites><testsuite name="a" tests="10" failures="1" errors="1" skipped="2" />' +
      '<testsuite name="b" tests="7" failures="0" errors="0" skipped="0" /></testsuites>';
    assert.deepEqual(parsePytestJunitXml(xml), {
      total: 17,
      passed: 13,
      failed: 2,
      skipped: 2,
    });
    assert.equal(parsePytestJunitXml(""), null);
  });

  it("parses pytest and Vitest coverage JSON safely", () => {
    assert.equal(parsePytestCoverageJson('{"totals":{"percent_covered":92.07}}'), 92.07);
    assert.equal(parsePytestCoverageJson("not json"), null);
    assert.equal(parseVitestCoverageJson('{"total":{"lines":{"pct":93.18}}}'), 93.18);
    assert.equal(parseVitestCoverageJson(null), null);
  });

  it("parses Vitest JSON counts including pending and todo as skipped", () => {
    const json = JSON.stringify({
      numTotalTests: 67,
      numPassedTests: 64,
      numFailedTests: 1,
      numPendingTests: 1,
      numTodoTests: 1,
    });
    assert.deepEqual(parseVitestJson(json), {
      total: 67,
      passed: 64,
      failed: 1,
      skipped: 2,
    });
    assert.equal(parseVitestJson("{}"), null);
  });

  it("parses Playwright JSON stats counting flaky as passed", () => {
    const json = JSON.stringify({
      stats: { expected: 7, flaky: 1, unexpected: 2, skipped: 1 },
    });
    assert.deepEqual(parsePlaywrightJson(json), {
      total: 11,
      passed: 8,
      failed: 2,
      skipped: 1,
    });
    assert.equal(parsePlaywrightJson("{}"), null);
  });
});

describe("summary table formatting", () => {
  it("formats durations cleanly including minute rollover", () => {
    assert.equal(formatDuration(null), "-");
    assert.equal(formatDuration(150), "0.2s");
    assert.equal(formatDuration(59_940), "59.9s");
    assert.equal(formatDuration(59_960), "1m 00s");
    assert.equal(formatDuration(71_200), "1m 11s");
  });

  it("renders grouped check and test rows with totals and FAIL propagation", () => {
    const table = formatSummaryTable(
      [
        {
          name: "Frontend lint (ESLint)",
          category: "check",
          status: "PASS",
          counts: null,
          coverage: null,
          durationMs: 1200,
        },
        {
          name: "Backend tests (pytest)",
          category: "test",
          status: "PASS",
          counts: { total: 17, passed: 17, failed: 0, skipped: 0 },
          coverage: 92.07,
          durationMs: 5900,
        },
        {
          name: "Frontend tests (Vitest)",
          category: "test",
          status: "FAIL",
          counts: { total: 64, passed: 63, failed: 1, skipped: 0 },
          coverage: 93.18,
          durationMs: 15400,
        },
        {
          name: "End-to-end tests (Playwright)",
          category: "test",
          status: "SKIP",
          counts: null,
          coverage: null,
          durationMs: null,
        },
      ],
      { title: "Check Summary", totalDurationMs: 22500 },
    );

    assert.match(table, /=== Check Summary ===/);
    assert.match(table, /\| Frontend lint \(ESLint\)\s+\| PASS\s+\|\s+-\s+\|/);
    assert.match(table, /\| Backend tests \(pytest\)\s+\| PASS\s+\|\s+17 \|\s+17 \|\s+0 \|\s+0 \| 92\.1% \|\s+5\.9s \|/);
    assert.match(table, /\| End-to-end tests \(Playwright\)\s+\| SKIP\s+\|\s+-\s+\|/);
    assert.match(table, /\| Total\s+\| FAIL\s+\|\s+81 \|\s+80 \|\s+1 \|\s+0 \|\s+-\s+\| 22\.5s \|/);
  });
});
