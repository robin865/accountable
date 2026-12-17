# Status

## How to run Accountable

Prerequisites: Node.js 24+ (26 LTS recommended) and `uv` (Python 3.12+).

1. Install dependencies once:
   ```bash
   uv sync
   npm install
   ```
2. Start the backend API (`http://127.0.0.1:8001`, override with `API_PORT`) and frontend (`http://localhost:5173`, bound to loopback `127.0.0.1` by default; set `VITE_HOST=true` to expose on LAN) together:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser. On first startup, the local SQLite database (`backend/data/accountable.db`) is created and populated automatically with realistic sample data.
3. Reset the database back to the sample dataset at any time:
   ```bash
   npm run seed
   ```
4. Run all automated tests (backend `pytest`, frontend `Vitest`, and Playwright browser E2E — all using isolated temporary databases that never touch your local data):
   ```bash
   npm test
   ```
5. Run the full quality check suite (Prettier, ESLint, `tsc`, `ruff format`, `ruff check`, `ty`, `gitleaks`, and `npm test` with >=80% unit test coverage):
   ```bash
   npm run check
   ```
   Or skip Playwright E2E for a fast local loop (`npm run check:quick`), and fix formatting with `npm run format`.

## Completed

- Refined and finalized MVP requirements in `docs/intent.md`.
- Authored MVP specification in `docs/spec.md` synced to Mockup 4 (`docs/mockups/04-command-horizon-*`) and the Accountable brand guidelines.
- Authored and executed all eight phases of `docs/plan.md`:
  - **Phase 1**: Root `package.json` (`dev`, `seed`, `test`), `pyproject.toml` + `uv.lock`, `frontend/` workspace, Vite `/api` proxy, and locally bundled `@fontsource` offline fonts.
  - **Phase 2–3**: SQLAlchemy Core schema (`tables.py`, zero raw SQL), `db.py` (`DATABASE_URL` with `ACCOUNTABLE_DB_PATH` fallback), `deps.py`, date-relative `seed.py`, all domain services (stage probability/close-date rules, dense pipeline card ordering, deduplicated timelines, `< today` overdue rules, read-only `stage_change` entries, transactional cascade/unlink deletes), FastAPI `/api` routers, and 13 passing `pytest` tests.
  - **Phase 4–7**: Mockup 4 Midnight command rail shell, global search (`/` and `Ctrl/Cmd+K`), API error banner, TanStack Table data tables, Dashboard (geometric 5-stage funnel, 2×2 KPI bento, Recharts monthly revenue line & deals won bar charts, inline follow-up completion, latest 10 recent activities with `View all` link), Organizations (with rolled-up contact & deal Activity Timeline), Contacts & Deals list/detail views with duplicate warnings and timelines, dedicated global `/activities` page (filterable by type, organization, follow-up status, and search), and six-column `@dnd-kit` Pipeline board with unified stage-mix meter and live totals.
  - **Phase 8**: 17 passing `pytest` backend tests (including edge cases, org rolled-up timelines, global activity filters, date/timestamp/URL validation, search wildcard escaping, position compaction, half-up rounding parity, 500 JSON error contract, and a 500-deal / 2,000-activity scale/latency test), 23 passing Vitest frontend unit tests, 8 passing Playwright E2E browser suites (including Pipeline drag-failure rollback, Escape drag-cancel rollback, column-bottom drop positioning, reopening Won deals, org rolled-up timelines, global Activities filtering, activity edit/delete, global search keyboard navigation, duplicate org/email warnings, unsafe URL validation, and `npm run seed` reset), live browser visual inspection and Mockup 4 parity polish with zero console errors and zero external network requests, and `npm test` documented in `AGENTS.md` with full suite runner in `scripts/run-tests.mjs`.

- Reorganized docs for future changes: rewrote `docs/spec.md` as the standalone living specification of the product as it stands today (incorporating the problem statement and removing `intent.md` as authority), updated `AGENTS.md` to make `docs/spec.md` the first read, link `docs/STANDARDS.md`, and scope `docs/changes/<branch name>/` reads to the current change, and updated `docs/REVIEW.md` to flag code not described in `docs/spec.md` and check changes against `docs/STANDARDS.md`.

## Review findings (`mvp` vs `robin_main`)

Tracked from `docs/REVIEW.md` review:

- [x] **Organizations "Open deals" count**: Added `open_deal_count` in backend organization schemas/services and updated `OrganizationsPage` to display `open_deal_count` under `Open deals`.
- [x] **Playwright DB isolation**: Updated `e2e/playwright.config.ts` to omit `DATABASE_URL` from backend env and added `e2e/global-teardown.ts` to remove temporary E2E SQLite files.
- [x] **Pipeline drag cancel & round-trip state**: Added `onDragCancel` handler on `<DndContext>`, anchored optimistic stage mutations to the original unmodified deal (`originDealRef`), and restored `snapshot` on return-to-origin drops.
- [x] **Pipeline `Won` column collapse**: Removed unspecified 3-card collapse in `PipelineColumn` and special-case `Won` drop index so every deal is visible and droppable anywhere in the column.
- [x] **`DeleteConfirmDialog` error/stale state**: Cleared `impactText` on dialog open/error and disabled `Delete` whenever an impact error occurs or `impactText` is empty.
- [x] **Date & timestamp validation**: Added `date.fromisoformat()` validation on calendar dates and strict ISO-8601 UTC normalization/validation on `occurred_at` (rejecting invalid dates and blank `PATCH` timestamps).
- [x] **Organization delete position compaction**: Updated `delete_organization()` to compact `deals.position` for all affected stages.
- [x] **Async search/filter races & silent search errors**: Added stale-response cancellation to `GlobalSearch` and `ActivitiesPage` (with search debounce), and surfaced search errors with `role="alert"` instead of "No matching records".
- [x] **Global search `LIKE` escaping**: Enabled `autoescape=True` on all `.contains()` calls in `backend/app/services/search.py`.
- [x] **Stored XSS on organization website**: Enforced `http://`/`https://` URL validation in backend schemas and `OrganizationFormModal`, added `getSafeExternalUrl()` before rendering `<a href>`, and switched links to `rel="noopener noreferrer"`.
- [x] **Vite LAN exposure**: Changed `frontend/vite.config.ts` default host to `127.0.0.1` (opt-in `VITE_HOST=true` for LAN).
- [x] **Permission hook gaps (skipped per user)**: Left `.github/hooks/permissions.py` and `.github/hooks/permissions.json` unchanged as requested.
- [x] **`ActivityFormModal` & Contact detail deals**: Added `Occurred at` (`datetime-local`) input to `ActivityFormModal` and scoped `ContactDetailPage` new-activity deals to `contact.deals`.
- [x] **Missing E2E coverage**: Added `/activities` to `dashboard.spec.ts` route sweep, expanded `validation-and-seed.spec.ts` with unsafe URL validation, duplicate contact email warning, and `npm run seed` reset verification, and added `Escape` drag-cancel verification to `pipeline.spec.ts`.
- [x] **Spec/plan & code nits**: Synced port `8001`, six sections, dashboard KPI fields, `open_deal_count`, and helper/script files in `docs/spec.md` & `docs/plan.md`; replaced `server_default="0"` with `sqlalchemy.false()` in `backend/app/tables.py`; removed unused `local_today_iso` import in `backend/app/services/dashboard.py` and invalid `"notes"` key in `backend/tests/test_performance.py`.

### Second review pass (`mvp` vs `robin_main`)

- [x] **Pipeline column-bottom drop positioning**: Fixed `handleDragEnd` in `frontend/src/pages/PipelinePage.tsx` so dropping a card onto a column's empty bottom area (`col-<Stage>`) moves it to the end of that column even when `colStage === activeLoc.stage` (and dropping on the column header moves it to index `0`).
- [x] **`ActivityFormModal` `occurred_at` seconds truncation**: Tracked `occurredAtDirty` in `frontend/src/components/forms/ActivityFormModal.tsx` so untouched creates omit `occurred_at` (letting the backend stamp full-second `utc_now_iso()`) and untouched edits preserve existing seconds.
- [x] **Windows `.cmd` spawn `EINVAL` bug**: Updated `scripts/run-dev.mjs` to spawn `process.execPath` with `concurrently`'s resolved JS entrypoint directly, and passed `shell: process.platform === "win32"` in `e2e/tests/validation-and-seed.spec.ts`.
- [x] **`API_PORT` validation in `scripts/run-dev.mjs`**: Validated `API_PORT` as an integer TCP port (`1`–`65535`) before interpolating into the `concurrently` command string.
- [x] **Expected revenue rounding parity**: Updated backend `calc_expected_revenue` (`backend/app/services/common.py`) to integer half-up rounding `(value * probability + 50) // 100` to match frontend `Math.round`.
- [x] **Detail page stale-response races**: Added `requestIdRef` request cancellation guards in `OrganizationDetailPage.tsx`, `ContactDetailPage.tsx`, and `DealDetailPage.tsx`.
- [x] **Pipeline back-to-back drag race**: Serialized drag move API calls via a promise queue and sequence guard (`moveSeqRef`, `pendingMovesRef`, `moveQueueRef`) in `frontend/src/pages/PipelinePage.tsx`.
- [x] **Permission hook hardening (ignored per user)**: Left `.github/hooks/permissions.py` and `.github/hooks/permissions.json` unchanged as requested.
- [x] **Backend 500 JSON error contract**: Added an unhandled `Exception` handler in `backend/app/main.py` returning HTTP `500` with JSON `{ "detail": "Internal server error" }` per `docs/spec.md` §4.
- [x] **Pipeline `Won` column expected revenue display**: Updated `frontend/src/components/pipeline/PipelineColumn.tsx` to render `Exp $...` on all columns including `Won` per `docs/spec.md` §6.6.

## Quality harness (`harness`)

- Added `npm run check`, `npm run check:quick`, and `npm run format` (`scripts/run-check.mjs`, `scripts/run-format.mjs`), configured Prettier + ESLint (`typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`, `complexity <= 15`, with `react-hooks/incompatible-library` disabled for TanStack Table) and Vitest v8 coverage (`>= 80%`) in `frontend/`, and configured `ruff` (`C901 <= 15`), `ty`, and `pytest-cov` (`>= 80%`) in `pyproject.toml`, plus `gitleaks` scanning across git history and tracked working-tree changes (naturally ignoring git-ignored `.env`).
- Resolved all backend `ruff` (`B008` via `Annotated[Connection, Depends(get_conn)]`, `UP017`, `PLR1730`, `I001`, `C901` in `list_activities`), `ruff format`, and `ty` (`inserted_id` helper) diagnostics; backend coverage is 92%.
- Resolved all 26 frontend ESLint errors (`complexity`, `jsx-a11y/no-autofocus`, `react-hooks/refs`, `react-hooks/set-state-in-effect`), formatted with Prettier, and expanded Vitest user-scenario integration tests to 64 passing tests (93% line/statement, 87% branch, 94% function coverage).
- Documented `npm run check`, `npm run check:quick`, and `npm run format` in `AGENTS.md`.
- Added structured test-report parsing and a summary table (`scripts/summary.mjs`, `scripts/summary.test.mjs`) printed at the end of `npm run check`, `npm run check:quick`, and `npm test` showing per-section status, test counts (total/passed/failed/skipped), coverage, and duration.
- Added `lefthook` pre-commit hook (`lefthook.yml`, installed via `npm run prepare`) that formats and re-stages staged frontend/backend files first (`Prettier`, `ruff format`), then runs lint (`ESLint`, `ruff check`), typechecks (`tsc`, `ty`), and staged secret scanning (`gitleaks`) without running tests.
- Added Copilot CLI project hooks in `.github/hooks/quality-gates.json`: `preToolUse` (`.github/hooks/block-env-edit.mjs`) blocking edits to `.env` (and `.env.*` except `.env.example`) across file-edit and shell tools, and `agentStop` (`.github/hooks/stop-check.mjs`) running `npm run check:quick` at turn end and blocking once (`stop_hook_active` guard) with failure output so the agent can fix issues without looping forever.
- Added GitHub Actions CI workflow in `.github/workflows/ci.yml` (`check` job on every push to any branch): installs `gitleaks` (`v8.30.1`) and scans full git history first, sets up Node 26 and `astral-sh/setup-uv@v10.4.2` (latest `uv`), runs `npm run check` using the runner's pre-installed Google Chrome, and uploads `playwright-report/` on failure (with HTML report output enabled in `e2e/playwright.config.ts`).
- Added `docs/IMPROVE.md` and linked it in `AGENTS.md` to run at Deploy after review fixes and before merging.

## Dark mode (`dark-mode`)

- Consolidated all light (`:root`) and dark (`[data-theme="dark"]`) color, surface, elevation, chart, badge, and `color-scheme` tokens in `frontend/src/styles/tokens.css`, removed hardcoded hex/rgba colors across `global.css`, `WonChartsRow.tsx`, and `format.ts`, and decoupled Midnight rail/emphasis and on-brand ink tokens (`--color-rail`, `--color-on-brand`, `--color-stage-won`) from `--color-ink`.
- Added synchronous pre-paint dark-mode initialization in `frontend/index.html`, safe `localStorage` persistence (`accountable-theme`) in `frontend/src/hooks/useTheme.ts` (defaulting to light mode and ignoring `prefers-color-scheme`), and the accessible `Dark mode` / `Light mode` toggle button in the left command rail footer in `frontend/src/components/layout/AppShell.tsx`.
- Added Vitest unit tests (`frontend/src/__tests__/theme.test.tsx`), Playwright E2E dark-mode tests (`e2e/tests/dark-mode.spec.ts`, including pre-paint reload verification before React mounts), and light/dark Dashboard and Pipeline walkthrough screenshots in `docs/changes/dark-mode/`.
- Addressed `docs/REVIEW.md` findings: preserved in-session theme across route remounts when `localStorage` throws, removed conflicting `aria-pressed` from the dynamic-label theme toggle button, removed unused `--color-alert-tint`, and synced all token and plan documentation in `docs/spec.md` and `docs/changes/dark-mode/plan.md`.
- Ran `docs/IMPROVE.md` at Deploy: captured recurring spec/plan drift, route-remount error-path, and test-mechanism-proof lessons in `AGENTS.md` and `docs/REVIEW.md`, refreshed out-of-date repo/command listings in `docs/spec.md` and `docs/TECH_STACK.md`, and tightened `docs/IMPROVE.md`.

## Subagents (`subagents`)

- Added two read-only project subagents under `.github/agents/` configured to run on Sonnet (`claude-sonnet-5.5` with Sonnet fallbacks):
  - `reviewer` (`.github/agents/reviewer.agent.md`): reviews branch changes across all six `docs/REVIEW.md` passes (`read`, `search`, read-only `shell`) and reports findings by severity without modifying files.
  - `ui-check` (`.github/agents/ui-check.agent.md`): inspects the running app in the browser via the `playwright` MCP server (`read`, `search`, `playwright`, `brand` skill), saves screenshots to git-ignored `.playwright-mcp/`, and reports broken or off-brand UI against the `brand` skill and `docs/spec.md` without changing code.

## Next (post-MVP)

- User authentication, multi-user sharing, and Postgres migration via Supabase, followed by cloud deployment on Render.


