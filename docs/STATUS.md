# Status

## How to run Accountable

Prerequisites: Node.js 24+ (26 LTS recommended) and `uv` (Python 3.12+).

1. Install dependencies once:
   ```bash
   uv sync
   npm install
   ```
2. Start the backend API (`http://127.0.0.1:8001`, override with `API_PORT`) and frontend (`http://localhost:5173`, bound on all local interfaces for WSL2/Windows browsers) together:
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

## Completed

- Refined and finalized MVP requirements in `docs/intent.md`.
- Authored MVP specification in `docs/spec.md` synced to Mockup 4 (`docs/mockups/04-command-horizon-*`) and the Accountable brand guidelines.
- Authored and executed all eight phases of `docs/plan.md`:
  - **Phase 1**: Root `package.json` (`dev`, `seed`, `test`), `pyproject.toml` + `uv.lock`, `frontend/` workspace, Vite `/api` proxy, and locally bundled `@fontsource` offline fonts.
  - **Phase 2–3**: SQLAlchemy Core schema (`tables.py`, zero raw SQL), `db.py` (`DATABASE_URL` with `ACCOUNTABLE_DB_PATH` fallback), `deps.py`, date-relative `seed.py`, all domain services (stage probability/close-date rules, dense pipeline card ordering, deduplicated timelines, `< today` overdue rules, read-only `stage_change` entries, transactional cascade/unlink deletes), FastAPI `/api` routers, and 13 passing `pytest` tests.
  - **Phase 4–7**: Mockup 4 Midnight command rail shell, global search (`/` and `Ctrl/Cmd+K`), API error banner, TanStack Table data tables, Dashboard (geometric 5-stage funnel, 2×2 KPI bento, Recharts monthly revenue line & deals won bar charts, inline follow-up completion, latest 10 recent activities with `View all` link), Organizations (with rolled-up contact & deal Activity Timeline), Contacts & Deals list/detail views with duplicate warnings and timelines, dedicated global `/activities` page (filterable by type, organization, follow-up status, and search), and six-column `@dnd-kit` Pipeline board with unified stage-mix meter and live totals.
  - **Phase 8**: 16 passing `pytest` backend tests (including edge cases, org rolled-up timelines, global activity filters, and a 500-deal / 2,000-activity scale/latency test), 20 passing Vitest frontend unit tests, 8 passing Playwright E2E browser suites (including Pipeline drag-failure rollback, reopening Won deals, org rolled-up timelines, global Activities filtering, activity edit/delete, and global search keyboard navigation), live browser visual inspection and Mockup 4 parity polish with zero console errors and zero external network requests, and `npm test` documented in `AGENTS.md` with full suite runner in `scripts/run-tests.mjs`.

## Next (post-MVP)

- User authentication, multi-user sharing, and Postgres migration via Supabase, followed by cloud deployment on Render.


