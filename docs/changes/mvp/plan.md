# Implementation Plan: Accountable MVP

This plan sequences the build of the Accountable MVP from `docs/intent.md`, `docs/spec.md`, and `docs/TECH_STACK.md`, using **Mockup 4** (`docs/mockups/04-command-horizon-dashboard.html` and `docs/mockups/04-command-horizon-pipeline.html`) as the visual and layout template.

---

## Files that change

### Modified existing files

- `docs/STATUS.md` — updated after each completed phase with setup, run, seed, and test instructions (`npm run dev`, `npm run seed`, `npm test`).
- `.gitignore` — verify local SQLite files and Playwright/Vite artifacts remain ignored (already covers `*.db`, `node_modules/`, `.venv/`, `playwright-report/`, `test-results/`; add `backend/data/*.db` if needed for clarity).
- *(Unchanged)* `README.md` is left untouched per `docs/TECH_STACK.md`.

### New root configuration and script files

- `package.json` — npm workspace (`frontend`) and cross-platform root scripts (`dev`, `seed`, `test`) plus `concurrently` and `@playwright/test` dev dependencies.
- `package-lock.json` — generated lockfile for root and `frontend` workspace.
- `pyproject.toml` and `uv.lock` — Python 3.12 project managed by `uv` (FastAPI, Uvicorn, SQLAlchemy 2.x, Pydantic v2, pytest, httpx).
- `scripts/run-dev.mjs` and `scripts/run-tests.mjs` — cross-platform Node runners for `npm run dev` (configurable `API_PORT`, default `8001`) and sequential `npm test`.
- `docs/mockups/` — design exploration mockups (`01-*` through `04-*`, with Mockup 4 selected as the visual template).
- `.github/hooks/permissions.json` and `.github/hooks/permissions.py` — project Copilot CLI pre-tool-use permission hook.

### New backend files (`backend/`)

- `backend/__init__.py` and `backend/app/__init__.py`
- `backend/app/config.py` — settings including `DATABASE_URL` (optional, for future Supabase Postgres) with fallback to `ACCOUNTABLE_DB_PATH` (default `backend/data/accountable.db`) and local CORS origins.
- `backend/app/db.py` — SQLAlchemy Core `Engine` and connection lifecycle helpers (applying `PRAGMA foreign_keys = ON` on SQLite only, zero raw SQL in app logic).
- `backend/app/tables.py` — SQLAlchemy Core `MetaData` and `Table` definitions for `organizations`, `contacts`, `deals`, and `activities`.
- `backend/app/deps.py` — FastAPI dependencies (`get_conn` now; clean home for `get_current_user` when Supabase auth is added later).
- `backend/app/schemas.py` — Pydantic v2 request, response, delete-impact, dashboard, and global search schemas plus validation rules (whole USD `value >= 0`, `0 <= probability <= 100`, required fields, activity link rule).
- `backend/app/seed.py` — date-relative deterministic sample data generator (8 organizations, 18 contacts, 24 deals across all 6 stages, 28+ activities including overdue/today/upcoming follow-ups, dual-linked activities, and sample stage changes) plus CLI `--reset` entrypoint and startup auto-seed helper.
- `backend/app/services/__init__.py`
- `backend/app/services/common.py` — shared domain exceptions (`NotFoundError`, `BusinessRuleError`) and date/currency/overdue helpers.
- `backend/app/services/organizations.py` — list with counts (`contact_count`, `deal_count`, `open_deal_count`) and `open_deal_value`, detail with contacts/deals/rolled-up timeline, CRUD, delete-impact preview, transactional cascade delete (with stage position compaction).
- `backend/app/services/contacts.py` — list with status/org filters, detail with org/deals/deduplicated timeline, CRUD (unlinking mismatched deals on org change), delete-impact preview, transactional unlink/delete.
- `backend/app/services/deals.py` — list with expected revenue/overdue flag, detail with timeline, CRUD with stage-change probability/close-date/read-only audit rules, atomic `move` reordering with dense `position` compaction, delete-impact preview, transactional unlink/delete.
- `backend/app/services/activities.py` — list/filter global activities (type, organization, contact, deal, follow-up status, search), create/edit/delete user activities, inline `is_done` toggle, `400` guard against editing/deleting `is_system` stage-change entries.
- `backend/app/services/dashboard.py` — KPI totals, 12-month zero-filled won deals & revenue series, 5-stage sales funnel snapshot (`New` through `Won`), latest 10 recent activities, and sorted open follow-ups (`< today` overdue, `== today` due today, `> today` upcoming).
- `backend/app/services/search.py` — grouped case-insensitive global search across organizations, contacts, and deals.
- `backend/app/routers/__init__.py`
- `backend/app/routers/health.py` — `GET /api/health`
- `backend/app/routers/dashboard.py` — `GET /api/dashboard`
- `backend/app/routers/search.py` — `GET /api/search`
- `backend/app/routers/organizations.py` — `/api/organizations` endpoints
- `backend/app/routers/contacts.py` — `/api/contacts` endpoints
- `backend/app/routers/deals.py` — `/api/deals` endpoints including `POST /api/deals/{id}/move`
- `backend/app/routers/activities.py` — `/api/activities` endpoints
- `backend/app/main.py` — FastAPI app assembly, lifespan startup DB creation + first-run auto-seed, router mounting.
- `backend/data/.gitkeep` — ensures local SQLite folder exists while database files stay gitignored.
- `backend/tests/conftest.py` — isolated temporary SQLite DB fixture via `ACCOUNTABLE_DB_PATH` and FastAPI `TestClient`.
- `backend/tests/test_organizations.py`
- `backend/tests/test_contacts.py`
- `backend/tests/test_deals_and_pipeline.py`
- `backend/tests/test_activities_and_timelines.py`
- `backend/tests/test_dashboard_and_search.py`
- `backend/tests/test_seed.py`
- `backend/tests/test_performance.py` — 500-deal / 2,000-activity latency and scale verification.

### New frontend files (`frontend/`)

- `frontend/package.json` — React, TypeScript, Vite, React Router, TanStack Table, Recharts, `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`, `lucide-react`, `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`, Vitest, Testing Library, jsdom.
- `frontend/tsconfig.json`, `frontend/vite.config.ts` (API proxy to `127.0.0.1:8001` or `API_PORT`, loopback host by default, and Vitest config), `frontend/index.html`.
- `frontend/src/main.tsx` — mounts app and imports locally bundled `@fontsource` fonts (no external CDN requests).
- `frontend/src/App.tsx` — React Router routes (`/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`, `/activities`).
- `frontend/src/styles/tokens.css` and `frontend/src/styles/global.css` — Mockup 4 brand tokens (`#F0F4F5` canvas, `#FFFFFF` borderless rounded panels, Midnight `#073B4C` command rail with Sea Mist `#CDD8DB` links, Sea Green/Marigold/Coral/Cerulean/Raspberry palette, darkened `#048A67`/`#9A6B00` text variants, `JetBrains Mono` tabular figures, no single-edge borders, no gradient fills).
- `frontend/src/types/crm.ts` — shared TypeScript interfaces matching backend schemas.
- `frontend/src/utils/format.ts` — `$` whole-dollar currency formatting, date/overdue helpers (`< today`, `== today`, `null`), stage defaults and brand colors, trimmed case-insensitive duplicate matching.
- `frontend/src/api/client.ts` — thin HTTP transport wrapper (base URL, headers, and error propagation for the global API error banner; single hook point for future Supabase auth headers).
- `frontend/src/api/crm.ts` — typed CRM endpoint functions (organizations, contacts, deals, activities, dashboard, global search).
- `frontend/src/hooks/useKeyboardShortcuts.ts` — `Esc` closes modals/dropdowns, `/` and `Cmd/Ctrl+K` focus global search.
- `frontend/src/components/layout/AppShell.tsx` — Mockup 4 Midnight left command rail (`212px`), page header with Instrument Serif subtitle, global search bar, and global API error banner with Retry.
- `frontend/src/components/layout/GlobalSearch.tsx` — debounced top-bar search with grouped Organizations/Contacts/Deals dropdown, keyboard navigation, and direct route jump.
- `frontend/src/components/common/DataTable.tsx` — reusable TanStack Table wrapper with search box, clickable column sorting, empty states (no records vs. no search matches), and row Edit/Delete actions.
- `frontend/src/components/common/Modal.tsx` — accessible borderless rounded modal supporting `Esc` to close and `Enter` form submit.
- `frontend/src/components/common/DeleteConfirmDialog.tsx` — loads live `/delete-impact` counts and displays plain-English cascade/unlink warning with Raspberry confirm action.
- `frontend/src/components/common/Badges.tsx` — Stage, Contact Status, Activity Type, and Overdue/Due Today pills.
- `frontend/src/components/common/DuplicateWarning.tsx` — Marigold non-blocking warning banner for duplicate Organization name or Contact email.
- `frontend/src/components/forms/OrganizationFormModal.tsx`
- `frontend/src/components/forms/ContactFormModal.tsx`
- `frontend/src/components/forms/DealFormModal.tsx` — filters Main Contact by chosen Organization, clears Main Contact on org change, auto-fills stage default probability and Won/Lost close date on stage change while preserving manual probability on non-stage edits.
- `frontend/src/components/forms/ActivityFormModal.tsx` — note/call/email logging & editing with optional follow-up date and Contact/Deal link selector.
- `frontend/src/components/timeline/ActivityTimeline.tsx` — newest-first timeline supporting edit/delete/inline `Mark done` on user activities and read-only lock treatment on `stage_change` entries.
- `frontend/src/components/dashboard/SalesFunnelCard.tsx` — Mockup 4 centered geometric 5-stage funnel (`New` -> `Won`) clicking through to `/pipeline`.
- `frontend/src/components/dashboard/KpiBentoGrid.tsx` — Mockup 4 2×2 KPI bento grid with Midnight emphasis card for Expected open revenue.
- `frontend/src/components/dashboard/WonChartsRow.tsx` — Recharts `LineChart` (Monthly revenue won in Sea Green) and `BarChart` (Deals won by month in Marigold).
- `frontend/src/components/dashboard/FollowUpsTable.tsx` — Mockup 4 tabular open follow-ups with overdue/due-today badges and inline `Mark done`.
- `frontend/src/components/dashboard/RecentActivityList.tsx` — latest 10 activities including stage-change audit entries.
- `frontend/src/components/pipeline/PipelineMeterBar.tsx` — Mockup 4 unified open pipeline header (`Open pipeline`, `Expected revenue`, `Open deals`, and proportional 4-stage color bar).
- `frontend/src/components/pipeline/PipelineColumn.tsx` and `frontend/src/components/pipeline/DealCard.tsx` — `@dnd-kit` droppable/sortable stage columns and compact Mockup 4 deal cards with `+` quick-add and Raspberry overdue pill.
- `frontend/src/pages/DashboardPage.tsx`
- `frontend/src/pages/OrganizationsPage.tsx` and `frontend/src/pages/OrganizationDetailPage.tsx`
- `frontend/src/pages/ContactsPage.tsx` and `frontend/src/pages/ContactDetailPage.tsx`
- `frontend/src/pages/DealsPage.tsx` and `frontend/src/pages/DealDetailPage.tsx`
- `frontend/src/pages/PipelinePage.tsx`
- `frontend/src/pages/ActivitiesPage.tsx`
- Frontend unit tests (`frontend/src/__tests__/`):
  - `format.test.ts`
  - `forms.test.tsx`
  - `deleteDialog.test.tsx`
  - `dashboard.test.tsx`
  - `shellAndShortcuts.test.tsx`

### New end-to-end test files (`e2e/`)

- `e2e/playwright.config.ts` and `e2e/global-teardown.ts` — launches backend (unsetting `DATABASE_URL` and pointing `ACCOUNTABLE_DB_PATH` to a fresh temporary test DB cleaned up on teardown) and frontend automatically via `webServer`, targeting installed Chrome/Chromium at `1440x900` (`>= 1280px`).
- `e2e/tests/dashboard.spec.ts`
- `e2e/tests/crud-and-search.spec.ts`
- `e2e/tests/deletions.spec.ts`
- `e2e/tests/pipeline.spec.ts`
- `e2e/tests/activities-and-followups.spec.ts`
- `e2e/tests/validation-and-seed.spec.ts`

---

## Order of work

### Phase-to-Spec summary

| Phase | Focus | Linked `docs/spec.md` sections | Intent criteria | Proof |
| --- | --- | --- | --- | --- |
| **Phase 1** | Repo scaffolding and toolchain wiring | [§1 Scope & Non-Goals](spec.md#1-scope-and-non-goals), [§2 Architecture](spec.md#2-system-architecture-and-project-layout), [Library selections](spec.md#library-selections), [Local runtime](spec.md#local-runtime-and-database-isolation), [Root npm scripts](spec.md#root-npm-scripts-mac-linux-windows), [§5.1 Offline fonts](spec.md#51-typography-locally-bundled-offline) | 1 | `/api/health` via Vite proxy, zero CDN requests |
| **Phase 2** | SQLAlchemy Core schema, domain services, and seed data | [§3.1 Tables](spec.md#31-tables), [§3.2 Domain Rules](spec.md#32-domain-rules), [§7 Sample Data](spec.md#7-sample-data-specification) | 1, 2, 3, 4, 5, 6 | Schema creation, auto-seed & `npm run seed` reset |
| **Phase 3** | REST API routers and backend test suite | [§4 REST API](spec.md#4-rest-api-specification) ([§4.1](spec.md#41-system-and-overview)–[§4.5](spec.md#45-activities)), [§8.1 Backend Tests](spec.md#81-backend-unit-and-api-tests-pytest) | 2, 3, 4, 5, 6 | `pytest` suite green on isolated temp DB |
| **Phase 4** | Brand design system and Mockup 4 shell | [§5 Brand System](spec.md#5-brand-and-visual-design-system) ([§5.1](spec.md#51-typography-locally-bundled-offline)–[§5.4](spec.md#54-surfaces-and-visual-rules)), [§6.1 Shell & Search](spec.md#61-application-shell-and-global-search), [§6.7 Modals & Keyboard](spec.md#67-modals-forms-validation-and-keyboard-ergonomics) | 2, 7, 8 | Shell, global search, delete dialog, error banner |
| **Phase 5** | Dashboard (Mockup 4 template) | [§4.1 Dashboard API](spec.md#41-system-and-overview), [§5.3 Stage Mapping](spec.md#53-brand-series-and-stage-mapping), [§6.2 Dashboard](spec.md#62-dashboard-) | 1, 5, 6, 7, 8 | KPIs, line & bar charts, funnel, inline follow-ups |
| **Phase 6** | Organizations, Contacts, Deals, and timelines | [§3.2 Domain Rules](spec.md#32-domain-rules), [§4.2–§4.5 APIs](spec.md#42-organizations), [§6.3 Organizations](spec.md#63-organizations-organizations-and-organizationsid), [§6.4 Contacts](spec.md#64-contacts-contacts-and-contactsid), [§6.5 Deals](spec.md#65-deals-deals-and-dealsid), [§6.7 Forms](spec.md#67-modals-forms-validation-and-keyboard-ergonomics) | 2, 3, 5, 7, 8 | Full CRUD, sort/search/filter, warnings, timelines |
| **Phase 7** | Six-column Pipeline board (Mockup 4 template) | [§3.2 Stage & Ordering Rules](spec.md#pipeline-stages-and-default-probabilities), [§4.4 Deal Move API](spec.md#44-deals), [§5.3 Stage Mapping](spec.md#53-brand-series-and-stage-mapping), [§6.6 Pipeline](spec.md#66-pipeline-pipeline) | 4, 5, 7, 8 | Cross-column & intra-column DnD, live totals |
| **Phase 8** | Vitest, Playwright E2E, and browser walkthrough | [§8.2 Frontend Tests](spec.md#82-frontend-unit-tests-vitest), [§8.3 E2E Tests](spec.md#83-end-to-end-browser-tests-e2e-playwright-test--chrome), [§8.4 Walkthrough](spec.md#84-manual-browser-walkthrough-success-criterion-9), [§9 Traceability](spec.md#9-traceability-to-docsintentmd) | 1–9 | `npm test` green + manual Chrome sign-off |

### Phase checklist

- [x] **Phase 1**: Repository scaffolding and toolchain wiring (`spec.md` §1, §2, §5.1)
- [x] **Phase 2**: Database schema, domain services, and seed data (`spec.md` §3.1, §3.2, §7)
- [x] **Phase 3**: REST API routers and backend `pytest` suite (`spec.md` §4.1–§4.5, §8.1)
- [x] **Phase 4**: Brand design system and Mockup 4 application shell (`spec.md` §5.1–§5.4, §6.1, §6.7)
- [x] **Phase 5**: Dashboard following Mockup 4 (`spec.md` §4.1, §5.3, §6.2)
- [x] **Phase 6**: Organizations, Contacts, Deals, and timelines (`spec.md` §3.2, §4.2–§4.5, §6.3–§6.5, §6.7)
- [x] **Phase 7**: Six-column Pipeline board following Mockup 4 (`spec.md` §3.2, §4.4, §5.3, §6.6)
- [x] **Phase 8**: Vitest, Playwright E2E suite, and manual browser walkthrough (`spec.md` §8.2–§8.4, §9)

---

### Phase 1: Repository scaffolding and toolchain wiring
**Spec links:** [§1 Scope and Non-Goals](spec.md#1-scope-and-non-goals) ([In scope](spec.md#in-scope), [Out of scope](spec.md#out-of-scope-for-later-phases)), [§2 System Architecture](spec.md#2-system-architecture-and-project-layout) ([Repository layout](spec.md#repository-layout), [Library selections](spec.md#library-selections), [Local runtime and database isolation](spec.md#local-runtime-and-database-isolation), [Root npm scripts](spec.md#root-npm-scripts-mac-linux-windows)), [§5.1 Offline typography](spec.md#51-typography-locally-bundled-offline)

- [x] Initialize `pyproject.toml` with `uv` (Python 3.12, FastAPI, Uvicorn, SQLAlchemy 2.x, Pydantic v2, pytest, httpx) within the MVP scope boundaries ([§1](spec.md#1-scope-and-non-goals)).
- [x] Initialize root `package.json` (workspace `frontend`, `concurrently`, `@playwright/test`) and `frontend/` React + TypeScript + Vite project with TanStack Table, Recharts, `@dnd-kit`, Lucide, `@fontsource` fonts, and Vitest.
- [x] Wire cross-platform root scripts (`npm run dev`, `npm run seed`, `npm test`) and Vite `/api` proxy.
- [x] Verify `GET /api/health` responds through Vite proxy and local fonts bundle with zero network calls.

### Phase 2: Database schema, domain services, and seed data
**Spec links:** [§3.1 Tables](spec.md#31-tables) ([`organizations`](spec.md#organizations), [`contacts`](spec.md#contacts), [`deals`](spec.md#deals), [`activities`](spec.md#activities)), [§3.2 Domain Rules](spec.md#32-domain-rules) ([Stages & probabilities](spec.md#pipeline-stages-and-default-probabilities), [Stage changes & close date](spec.md#stage-changes-probability-and-close-date), [Deal-org-contact consistency](spec.md#deal-organization-and-main-contact-consistency), [Pipeline card ordering](spec.md#pipeline-card-ordering), [Timelines](spec.md#timelines), [Overdue boundary](spec.md#overdue-boundary), [Cascade & unlink deletion](spec.md#cascade-and-unlink-deletion-rules), [Duplicate detection](spec.md#duplicate-detection)), [§7 Sample Data](spec.md#7-sample-data-specification)

- [x] Implement `backend/app/config.py` (`DATABASE_URL` with `ACCOUNTABLE_DB_PATH` fallback), `backend/app/db.py` (engine/connection lifecycle with SQLite-only `PRAGMA foreign_keys = ON` connect hook), `backend/app/tables.py` (SQLAlchemy Core `Table` definitions and constraints, zero raw SQL), and `backend/app/deps.py` (`get_conn`) per [§2](spec.md#local-runtime-and-database-isolation) and [§3.1](spec.md#31-tables).
- [x] Implement `backend/app/seed.py` with date-relative realistic sample data, first-run auto-seed on empty DB, and `--reset` CLI for `npm run seed` per [§7](spec.md#7-sample-data-specification).
- [x] Implement all domain services (`organizations`, `contacts`, `deals`, `activities`, `dashboard`, `search`), enforcing stage default probabilities, close-date transitions, dense pipeline `position` reordering, Deal-Organization-Contact consistency (including unlinking mismatched deals when a Contact's `organization_id` changes per [§4.3](spec.md#43-contacts)), deduplicated Contact timelines, `< today` overdue boundaries, read-only `stage_change` entries, and transactional cascade/unlink deletion + delete-impact previews per [§3.2](spec.md#32-domain-rules).

### Phase 3: REST API routers and backend test suite
**Spec links:** [§4 REST API Specification](spec.md#4-rest-api-specification) ([§4.1 System & Overview](spec.md#41-system-and-overview), [§4.2 Organizations](spec.md#42-organizations), [§4.3 Contacts](spec.md#43-contacts), [§4.4 Deals](spec.md#44-deals), [§4.5 Activities](spec.md#45-activities)), [§8.1 Backend Unit and API Tests](spec.md#81-backend-unit-and-api-tests-pytest)

- [x] Implement all `/api` routers and Pydantic v2 schemas in `backend/app/routers/` and `backend/app/schemas.py` per [§4.1–§4.5](spec.md#4-rest-api-specification).
- [x] Wire startup DB initialization and auto-seeding in `backend/app/main.py` per [§7](spec.md#7-sample-data-specification).
- [x] Write and run the full `pytest` suite against an isolated temporary SQLite DB per [§8.1](spec.md#81-backend-unit-and-api-tests-pytest), verifying every API endpoint and edge case before building UI screens.

### Phase 4: Brand design system and Mockup 4 application shell
**Spec links:** [§5 Brand and Visual Design System](spec.md#5-brand-and-visual-design-system) ([§5.1 Typography](spec.md#51-typography-locally-bundled-offline), [§5.2 Color Tokens](spec.md#52-color-tokens), [§5.3 Stage Mapping](spec.md#53-brand-series-and-stage-mapping), [§5.4 Surfaces](spec.md#54-surfaces-and-visual-rules)), [§6.1 Application Shell and Global Search](spec.md#61-application-shell-and-global-search), [§6.7 Modals, Forms, Validation, and Keyboard Ergonomics](spec.md#67-modals-forms-validation-and-keyboard-ergonomics)

- [x] Implement `tokens.css` and `global.css` matching Mockup 4 (`04-command-horizon-*`) and [§5.1–§5.4](spec.md#5-brand-and-visual-design-system) (`#F0F4F5` canvas, borderless `#FFFFFF` panels, Midnight `#073B4C` left command rail, locally bundled Instrument Sans / Instrument Serif / JetBrains Mono).
- [x] Build `AppShell`, `GlobalSearch` (with `/` and `Cmd/Ctrl+K` shortcut + grouped dropdown), and global API error banner with Retry per [§6.1](spec.md#61-application-shell-and-global-search).
- [x] Build reusable `DataTable` (TanStack Table), `Modal` (`Esc`/`Enter`), `DeleteConfirmDialog` (with live `/delete-impact` counts), `DuplicateWarning`, and `Badges` per [§5.3](spec.md#53-brand-series-and-stage-mapping) and [§6.7](spec.md#67-modals-forms-validation-and-keyboard-ergonomics).

### Phase 5: Dashboard (Mockup 4 template)
**Spec links:** [§4.1 System and Overview (`GET /api/dashboard`)](spec.md#41-system-and-overview), [§5.3 Brand Series and Stage Mapping](spec.md#53-brand-series-and-stage-mapping), [§6.2 Dashboard (`/`)](spec.md#62-dashboard-)

- [x] Build `DashboardPage` matching `04-command-horizon-dashboard.html` and [§6.2](spec.md#62-dashboard-):
  - Top showcase row: centered geometric 5-stage `SalesFunnelCard` + 2×2 `KpiBentoGrid` (Midnight emphasis tile for Expected open revenue).
  - Equal 6:6 `WonChartsRow`: Recharts `LineChart` (12-month revenue won in Sea Green) and `BarChart` (12-month deals won in Marigold).
  - Bottom 7:5 row: `FollowUpsTable` with inline `Mark done` (updating KPIs immediately) and 10-item `RecentActivityList` (including stage-change audit entries).

### Phase 6: Organizations, Contacts, and Deals (tables, details, forms, timelines)
**Spec links:** [§3.2 Domain Rules](spec.md#32-domain-rules), [§4.2 Organizations](spec.md#42-organizations), [§4.3 Contacts](spec.md#43-contacts), [§4.4 Deals](spec.md#44-deals), [§4.5 Activities](spec.md#45-activities), [§6.3 Organizations](spec.md#63-organizations-organizations-and-organizationsid), [§6.4 Contacts](spec.md#64-contacts-contacts-and-contactsid), [§6.5 Deals](spec.md#65-deals-deals-and-dealsid), [§6.7 Modals & Forms](spec.md#67-modals-forms-validation-and-keyboard-ergonomics)

- [x] Implement `OrganizationsPage`, `OrganizationDetailPage` (with quick-add pre-linked Contact and Deal buttons), and `OrganizationFormModal` (with duplicate name warning) per [§6.3](spec.md#63-organizations-organizations-and-organizationsid) and [§6.7](spec.md#67-modals-forms-validation-and-keyboard-ergonomics).
- [x] Implement `ContactsPage` (with All/Lead/Qualified/Customer status filter), `ContactDetailPage` (showing optional org, linked deals, and combined deduplicated timeline), and `ContactFormModal` (with duplicate email warning) per [§6.4](spec.md#64-contacts-contacts-and-contactsid).
- [x] Implement `DealsPage` (with overdue `< today` highlights), `DealDetailPage` (metrics strip + timeline), and `DealFormModal` (organization-filtered Main Contact that clears on org change, auto-probability and Won/Lost close-date rules) per [§6.5](spec.md#65-deals-deals-and-dealsid).
- [x] Implement `ActivityFormModal` and `ActivityTimeline` (newest-first, edit/delete/inline `Mark done` for user entries, read-only display for `stage_change` entries) per [§4.5](spec.md#45-activities), [§6.4](spec.md#64-contacts-contacts-and-contactsid), and [§6.5](spec.md#65-deals-deals-and-dealsid).

### Phase 7: Six-column Pipeline board (Mockup 4 template)
**Spec links:** [§3.2 Pipeline stages & ordering](spec.md#pipeline-stages-and-default-probabilities), [§4.4 Deals (`POST /api/deals/{id}/move`)](spec.md#44-deals), [§5.3 Brand Series and Stage Mapping](spec.md#53-brand-series-and-stage-mapping), [§6.6 Pipeline (`/pipeline`)](spec.md#66-pipeline-pipeline)

- [x] Build `PipelinePage` matching `04-command-horizon-pipeline.html` and [§6.6](spec.md#66-pipeline-pipeline):
  - `PipelineMeterBar` showing live Open Pipeline value, Expected Revenue, open deal count, and proportional 4-stage color bar.
  - Six `@dnd-kit` columns (`New`, `Qualified`, `Proposal`, `Negotiation`, `Won`, `Lost`) with white header cards, column totals, expected revenue, and `+` quick-add buttons pre-selecting that stage.
  - Draggable compact `DealCard` components supporting cross-column stage moves and exact within-column drop positioning with optimistic UI updates, live total recalculation, and error rollback.

### Phase 8: Frontend unit tests, Playwright E2E suite, and manual browser walkthrough
**Spec links:** [§8.2 Frontend Unit Tests](spec.md#82-frontend-unit-tests-vitest), [§8.3 End-to-End Browser Tests](spec.md#83-end-to-end-browser-tests-e2e-playwright-test--chrome), [§8.4 Manual Browser Walkthrough](spec.md#84-manual-browser-walkthrough-success-criterion-9), [§9 Traceability to `docs/intent.md`](spec.md#9-traceability-to-docsintentmd)

- [x] Write and pass all Vitest frontend unit tests per [§8.2](spec.md#82-frontend-unit-tests-vitest).
- [x] Configure `e2e/playwright.config.ts` with isolated test DB and write all Playwright E2E specs per [§8.3](spec.md#83-end-to-end-browser-tests-e2e-playwright-test--chrome).
- [x] Run `npm test` end to end (pytest + Vitest + Playwright) and verify the user's local database is untouched.
- [x] Perform the manual real-browser walkthrough in Chrome/Chromium at `1280px` and `1440px` across every screen and flow per [§8.4](spec.md#84-manual-browser-walkthrough-success-criterion-9), checking brand fidelity and zero console or network errors.
- [x] Update `docs/STATUS.md` with clear instructions to run, seed, and test the app.

---

## Risks

1. **Drag-and-drop position persistence and edge cases (`@dnd-kit`)**
   - *Risk*: Dropping a card into an empty column, at index `0`, at the bottom of a column, or reordering within the same column can easily miscalculate target indices or desync optimistic UI state from backend `position` values.
   - *Mitigation*: Keep dense 0-based `position` per stage on the backend inside one transaction (`POST /api/deals/{id}/move`), return canonical updated column data, reconcile frontend state from the response, and cover intra-column + cross-column + empty-column drops in both `pytest` and Playwright E2E.

2. **Cascade vs. unlink deletion and dual-linked activity integrity**
   - *Risk*: Deleting a Contact could accidentally delete Deals or dual-linked activities, or SQLite foreign-key constraints could fire in the wrong order during transactional cleanup.
   - *Mitigation*: Execute every delete inside an explicit SQLAlchemy Core transaction in strict dependency order (unlink/update dual-linked rows before deleting orphaned activities and parent rows), share the same query logic between `GET .../delete-impact` and `DELETE`, and test every combination in `pytest` and E2E.

3. **SQLAlchemy Core "no raw SQL" discipline**
   - *Risk*: Complex queries (deduplicated Contact timelines joining direct + main-contact deal activities, 12-month won aggregations, case-insensitive search/duplicate checks) might tempt developers into `text(...)` raw SQL.
   - *Mitigation*: Express all queries with SQLAlchemy Core constructs (`select`, `func.lower`, `or_`, `and_`, `in_`, `distinct`, `desc`), using Python date bucketing for the 12-month won series over the small local dataset (`<=` a few hundred deals).

4. **True offline runtime (zero CDN requests)**
   - *Risk*: Mockup 4's static HTML references Google Fonts over HTTPS; copying that link into the built app would violate the offline requirement.
   - *Mitigation*: Bundle `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, and `@fontsource/jetbrains-mono` plus Lucide SVG icons in Vite, remove all external font `<link>` tags from `frontend/index.html`, and assert zero external requests in Playwright E2E.

5. **Overdue `< today` timezone and calendar-date drift**
   - *Risk*: Comparing UTC timestamps against local `YYYY-MM-DD` dates can flip a deal or follow-up due today into overdue late in the evening.
   - *Mitigation*: Store `close_date` and `follow_up_date` as plain `YYYY-MM-DD` strings and compute `today` using local calendar date consistently in both backend (`date.today().isoformat()`) and frontend date helpers, with unit tests on `< today`, `== today`, `> today`, and `null`.

6. **Cross-platform scripts and Chrome/Chromium discovery for Playwright**
   - *Risk*: Shell syntax (`&&`, env var prefixes like `VAR=1 cmd`) differs on Windows vs. Mac/Linux, and Linux/WSL2 machines may have Chromium (`/snap/bin/chromium` or `/usr/bin/chromium-browser`) instead of `/opt/google/chrome/chrome`.
   - *Mitigation*: Use Node-based cross-platform scripts in root `package.json` (`concurrently` + small Node runner for `npm test` setting `ACCOUNTABLE_DB_PATH` cleanly via `process.env`), and configure `e2e/playwright.config.ts` to prefer installed `channel: 'chrome'` with automatic fallback to detected system Chromium when Chrome is absent.

7. **Desktop viewport fit at `1280px` with Midnight rail + 6 Pipeline columns**
   - *Risk*: With the `212px` Midnight left rail, a `1280px` viewport leaves `1068px` for 6 Pipeline columns (~`168px` each), which can crowd card text or totals if margins are too wide.
   - *Mitigation*: Keep Pipeline column padding and gaps tight (`10px` gap, `minmax(160px, 1fr)`), test visual rendering at both `1280x800` and `1440x900` in Playwright, and verify zero horizontal overflow.

---

## Proof

The MVP is proven complete when `npm test` passes cleanly (leaving the user's local database untouched) and the manual browser walkthrough passes with zero console errors.

### 1. Backend unit and API tests (`pytest` against isolated temp SQLite DB)

- **Schema & seed (`test_seed.py`)**: Auto-seeds on empty DB; does not overwrite existing data on restart; `--reset` restores exact baseline counts (8 orgs, 18 contacts, 24 deals, 28+ activities across all statuses/stages/overdue states).
- **Organizations (`test_organizations.py`)**: Create/read/update/list with computed `contact_count`, `deal_count`, and `open_deal_value`; blank name rejected (`422`); duplicate names allowed; `delete-impact` returns exact counts; `DELETE` cascades to contacts, deals, and all linked activities atomically.
- **Contacts (`test_contacts.py`)**: Create with optional organization (`None`) and default status `lead`; filter by `?status=` and `?organization_id=`; duplicate emails allowed; changing `organization_id` unlinks deals from the old organization; `delete-impact` and `DELETE` unlink deals (preserving deals), delete contact-only activities, and clear `contact_id` on dual-linked activities so they remain on surviving deals.
- **Deals & Pipeline (`test_deals_and_pipeline.py`)**: Rejects negative/non-integer `value`, out-of-range `probability`, or `contact_id` belonging to a different organization; default stage probabilities applied on create; manual probability preserved on non-stage edit; stage move via `PATCH` or `POST /move` updates probability to new stage default, sets `close_date` to today on `Won`/`Lost`, preserves `close_date` when moving back to an open stage, and creates a read-only `stage_change` activity; intra-column and cross-column moves maintain dense 0-based `position`; `delete-impact` and `DELETE` preserve dual-linked activities on surviving contacts and compact column positions; `< today` overdue calculation (excluding `== today`, `null`, `Won`, `Lost`).
- **Activities & Timelines (`test_activities_and_timelines.py`)**: Requires `contact_id` or `deal_id` (or both); supports note/call/email CRUD and inline `is_done` toggle; rejects editing or deleting `is_system` `stage_change` entries with `400`; Contact timeline combines direct + main-contact deal activities (including stage changes), deduplicated by ID, ordered newest first (`occurred_at DESC, id DESC`).
- **Dashboard & Global Search (`test_dashboard_and_search.py`)**: Verifies exact KPI math (`open_pipeline_value`, `open_expected_revenue`, `won_revenue_12m`, `won_deals_12m`, `open_follow_ups`, `overdue_follow_ups`), 12-month zero-filled won series, 5-stage current funnel snapshot, latest 10 recent activities, follow-up sorting (overdue -> due today -> upcoming), and grouped case-insensitive `/api/search?q=` matching across orgs, contacts, and deals.

### 2. Frontend unit tests (`Vitest` + Testing Library)

- **Formatting & helpers (`format.test.ts`)**: Whole-USD `$` formatting (`$0`, `$252,000`), expected revenue rounding, overdue boundary (`< today` true, `== today` false, `> today` false, `null` false), and trimmed case-insensitive duplicate detection for org names and contact emails.
- **Forms & validation (`forms.test.tsx`)**: Inline required-field errors on Organization, Contact, Deal, and Activity forms; non-blocking Marigold duplicate warnings for Organization name and Contact email; Deal form filters Main Contact to chosen Organization, clears Main Contact when Organization changes, auto-fills probability on stage change, and preserves custom probability when editing other fields.
- **Delete confirmation (`deleteDialog.test.tsx`)**: Renders exact cascade and unlink counts returned by `/delete-impact` for Organizations, Contacts, and Deals before enabling confirmation.
- **Dashboard components (`dashboard.test.tsx`)**: Renders KPIs, funnel values, overdue/due-today badges, inline `Mark done` optimistic/API update, and empty follow-up state.
- **Shell, keyboard ergonomics & errors (`shellAndShortcuts.test.tsx`)**: `/` and `Cmd/Ctrl+K` focus global search, `Esc` closes open modal/dropdown, and unreachable API displays the Raspberry error banner with Retry.

### 3. End-to-end browser tests (`e2e/` Playwright Test with Chrome/Chromium)

Executed automatically by `npm test` against an isolated temporary SQLite database:

- **`dashboard.spec.ts`**: App opens at `/` with seeded data on KPIs, line chart, bar chart, 5-stage sales funnel, open follow-ups, and 10 recent activities; zero external network requests (fully offline); zero browser console/page errors; fits cleanly at `1280px` and `1440px` without horizontal overflow.
- **`crud-and-search.spec.ts`**: Full add, per-table search, column sort, edit, and reload persistence for Organizations, Contacts (including status filter and standalone contact with no org), and Deals (including optional contact, org-filtered contact picker, and overdue badge); Organization detail quick-add pre-links Contact/Deal; Contact detail displays linked Deals; top-bar global search (focused via `Ctrl+K` / `/`) finds and navigates directly to an Organization, Contact, and Deal.
- **`deletions.spec.ts`**: Delete confirmation dialog displays exact live counts before confirming; deleting a Contact unlinks its Deal (Deal remains intact) and keeps a dual-linked activity on the Deal; deleting a Deal keeps a dual-linked activity on the Contact; deleting an Organization cascades to its Contacts, Deals, and activities.
- **`pipeline.spec.ts`**: Dragging a deal across columns updates its stage, resets probability to stage default, sets close date to today when moved to `Won` (and preserves close date when dragged back to `Negotiation`), updates board and column totals/expected revenue immediately, logs a read-only `"Moved from ... to ..."` entry in its timeline and Dashboard recent activity, and reflects in the Deals table; dragging a card to a new slot within the same column persists exact order after reload; clicking `+` in a column creates a deal at that stage; overdue open deals stand out on cards.
- **`activities-and-followups.spec.ts`**: Logging a note/call/email with a follow-up date on a Deal appears newest-first on both the Deal timeline and its main Contact's timeline; user activities can be edited and deleted while `stage_change` entries have no edit/delete actions; new follow-up appears on Dashboard and marking it done inline immediately removes it from open follow-ups and decrements the Dashboard KPI; marking a deal Won updates Dashboard won revenue and charts.
- **`validation-and-seed.spec.ts`**: Empty states (no search matches / empty list), inline validation errors, duplicate org name and contact email warnings that still allow saving, `Esc` closing modals, and `npm run seed` restoring the baseline sample dataset.

### 4. Manual browser walkthrough (Success Criterion 9)

- Start the app with `npm run dev`, open it in Chrome at `1280px` and `1440px`, and exercise every section and user flow end to end by eye against Mockup 4 and the brand guidelines, confirming zero console errors and confirming `npm run seed` restores sample data cleanly.
