# Specification: Accountable

This document is the authoritative specification of Accountable as it stands today. It covers the problem Accountable solves, product scope, system architecture, data model, business rules, REST API contract, visual design system, screen-by-screen behavior, sample data, and automated verification, built on the stack in `docs/TECH_STACK.md` and the Accountable brand guidelines.

---

## 1. Problem, Product Overview, and Scope

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes, and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer, or what needs doing next.

### Product

Accountable is a business management system: a sales CRM built to grow into a full Business OS, including ERP. Today it is a complete single-user local sales CRM running on the user's own computer — a private Salesforce focused on everyday CRM essentials, designed to feel sharp, modern, and professional.

- **Target user and scale**: One salesperson managing up to a few hundred organizations, contacts, and deals on their own computer every day, with no external systems connected yet. Server-side pagination is not required at this scale.
- **Operating environment**: Light mode (default) and dark mode (choice remembered in browser `localStorage`), designed for modern desktop browsers (Chrome primary) at a minimum viewport width of `1280px`, running completely offline with no external CDN or internet dependencies.

### Included today

- Single-user local sales CRM running on the user's computer with persistent SQLite storage.
- Six sections: **Dashboard**, **Organizations**, **Contacts**, **Deals**, **Pipeline**, and **Activities**.
- Light and dark mode with a theme toggle in the left command rail footer on every page, defaulting to light mode and persisting the choice in `localStorage`.
- Four record types: **Organization**, **Contact**, **Deal**, and **Activity** (including read-only system stage-change entries).
- Top-bar global search plus per-table search, column sorting, Contact status filtering, and global Activities filtering.
- Full create, edit, and confirmed delete flows with exact cascade and unlink rules.
- Interactive six-column Pipeline board with drag-and-drop stage moves, within-column card ordering, and live board/column totals.
- Fully offline runtime (all fonts, icons, and assets bundled locally).
- Realistic date-relative sample data seeded automatically on first launch and resettable with one command.

### Currently out of scope (planned for future changes)

- Sign-in, user accounts, multi-user sharing, or actor attribution.
- Automatic OS/device dark mode syncing (`prefers-color-scheme`) and phone/mobile layouts.
- AI features, email/calendar/phone integrations, currencies other than US dollars, reports beyond the dashboard, tags or custom fields, customizable pipeline stages, and data import/export.
- Cloud deployment (Supabase Postgres and Render).

---

## 2. System Architecture and Project Layout

### Repository layout

```text
accountable/
├── package.json              # Root scripts (dev, test, seed, check, check:quick, format) and npm workspace config
├── pyproject.toml            # Python 3.12 dependencies managed by uv
├── uv.lock
├── scripts/
│   ├── run-dev.mjs           # Validates API_PORT and launches API + Vite via concurrently
│   ├── run-tests.mjs         # Runs pytest, Vitest, and Playwright sequentially
│   ├── run-check.mjs         # Runs formatting, lint, typecheck, gitleaks, and test gates
│   ├── run-format.mjs        # Auto-formats frontend (Prettier) and backend (ruff)
│   ├── summary.mjs           # Parses test reports and prints the check/test summary table
│   └── *.test.mjs            # Node unit tests for summary and hook scripts
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app, startup DB init + auto-seed, exception handlers, routers
│   │   ├── config.py         # Settings (DATABASE_URL / ACCOUNTABLE_DB_PATH, CORS)
│   │   ├── db.py             # SQLAlchemy Core engine and connection lifecycle
│   │   ├── tables.py         # SQLAlchemy Core MetaData and Table definitions
│   │   ├── deps.py           # FastAPI dependencies (DB connection; future auth)
│   │   ├── seed.py           # Deterministic date-relative sample dataset + CLI entrypoint
│   │   ├── schemas.py        # Pydantic v2 request/response models and validators
│   │   ├── services/         # Domain logic (organizations, contacts, deals, activities, dashboard, search)
│   │   └── routers/          # FastAPI route handlers under /api
│   ├── data/                 # Local SQLite database file (gitignored)
│   └── tests/                # pytest backend unit, API, and scale tests
├── frontend/
│   ├── package.json          # Workspace package (React, Vite, TypeScript, Vitest)
│   ├── vite.config.ts        # Dev server (127.0.0.1:5173 default), /api proxy, Vitest config
│   ├── index.html            # Shell HTML with inline pre-paint theme initialization script
│   └── src/
│       ├── main.tsx          # Entry point + local @fontsource imports
│       ├── App.tsx           # Client-side routes (unknown paths redirect to /)
│       ├── api/              # Base HTTP transport (client.ts) and CRM calls (crm.ts)
│       ├── components/       # Layout shell, modals, tables, charts, pipeline, timeline, badges
│       ├── pages/            # Dashboard, Organizations, Contacts, Deals, Pipeline, Activities, details
│       ├── hooks/            # Keyboard shortcuts and theme preference state
│       ├── types/            # Shared TypeScript API/domain types (crm.ts)
│       ├── utils/            # Currency, dates, rounding, duplicate checks, safe URL helpers (format.ts)
│       ├── styles/           # Brand CSS custom properties for light/dark modes (tokens.css) and theme-aware styles (global.css)
│       └── __tests__/        # Vitest unit/component tests
├── e2e/
│   ├── playwright.config.ts  # Uses installed Chrome, starts app against isolated temp DB
│   ├── global-teardown.ts    # Removes temporary E2E SQLite files after runs
│   └── tests/                # End-to-end Playwright specs
└── docs/
    ├── spec.md               # Authoritative specification of the current product
    ├── TECH_STACK.md         # Technology stack and conventions
    ├── STANDARDS.md          # Coding and testing guidelines
    ├── STATUS.md             # How to run the app and completed work
    ├── REVIEW.md             # Pre-merge review policy
    ├── IMPROVE.md            # Deploy-stage harness improvement checklist
    ├── mockups/              # Reference HTML/PNG UI mockups
    └── changes/
        └── <branch>/         # Per-change intent.md and plan.md (read only for the active change)
```

### Library selections

Prefer mature, well-supported libraries over custom code:

- **Backend**: FastAPI, Uvicorn, SQLAlchemy 2.x Core (`Table`, `MetaData`, `select`, `insert`, `update`, `delete` with zero raw SQL), Pydantic v2, pytest, httpx.
- **Frontend**: React 19, TypeScript, Vite, React Router (`react-router-dom`), TanStack Table (`@tanstack/react-table`) for sortable/searchable tables, Recharts (`recharts`) for dashboard charts, `@dnd-kit/core` and `@dnd-kit/sortable` for pipeline drag-and-drop, Lucide React (`lucide-react`) for bundled SVG icons.
- **Offline typography**: `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, and `@fontsource/jetbrains-mono` bundled directly by Vite so no runtime network requests are ever made.
- **Root scripts**: `concurrently` (cross-platform) to run backend and frontend together via `npm run dev`.

### Local runtime and database isolation

- Backend serves JSON API at `http://127.0.0.1:8001/api` by default (overridable via `API_PORT`, validated by `scripts/run-dev.mjs` as an integer TCP port `1`–`65535`). CORS allows `http://localhost:5173` and `http://127.0.0.1:5173`.
- Frontend Vite dev server runs at `http://localhost:5173` (bound to loopback `127.0.0.1` by default; opt-in LAN exposure via `VITE_HOST=true` or a custom host) and proxies `/api` requests to `VITE_API_TARGET` (default `http://127.0.0.1:${API_PORT}`).
- Database connection is controlled by `DATABASE_URL` (supporting future Supabase Postgres), falling back to local SQLite via `ACCOUNTABLE_DB_PATH` (default `backend/data/accountable.db`).
- On SQLite engines, `PRAGMA foreign_keys = ON` is enabled via a SQLAlchemy Core engine connect event (no raw SQL queries in application logic; foreign key enforcement and transaction integrity are handled cleanly in the service layer).
- All backend tests (`pytest`) and browser tests (`e2e/`) unset `DATABASE_URL` and point `ACCOUNTABLE_DB_PATH` to a dedicated temporary database file (cleaned up by `e2e/global-teardown.ts` after E2E runs) so running `npm test` never alters the user's data.

### Root npm scripts (Mac, Linux, Windows)

- `npm run dev`: Runs `scripts/run-dev.mjs` (validating `API_PORT` and spawning `concurrently` directly via `process.execPath` for Windows/Mac/Linux compatibility) to start FastAPI (`uv run uvicorn backend.app.main:app --reload --host 127.0.0.1 --port ${API_PORT:-8001}`) and Vite (`npm --workspace frontend run dev`) together.
- `npm run seed`: Resets the configured SQLite database to the sample dataset (`uv run python -m backend.app.seed --reset`).
- `npm test`: Runs `scripts/run-tests.mjs` to execute backend `pytest`, frontend `vitest run`, and Playwright E2E tests sequentially and exit non-zero if any suite fails.

---

## 3. Data Model and Business Rules

All tables are defined with SQLAlchemy Core (`MetaData` and `Table`). Timestamps are stored as ISO-8601 UTC strings (`YYYY-MM-DDTHH:MM:SSZ`), and calendar dates (`close_date`, `follow_up_date`) are stored as strict ISO calendar date strings (`YYYY-MM-DD`).

### 3.1 Tables

#### `organizations`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | Integer | PK, autoincrement | |
| `name` | String(200) | NOT NULL | Required; trimmed on save. Duplicates allowed with warning. |
| `website` | String(500) | Nullable | Optional; when set, must be a valid `http://` or `https://` URL with host |
| `industry` | String(120) | Nullable | Optional |
| `notes` | Text | Nullable | Optional |
| `created_at` | String(32) | NOT NULL | ISO-8601 UTC |
| `updated_at` | String(32) | NOT NULL | ISO-8601 UTC |

#### `contacts`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | Integer | PK, autoincrement | |
| `name` | String(200) | NOT NULL | Required; trimmed on save |
| `email` | String(320) | Nullable | Optional; trimmed on save. Duplicates allowed with warning. |
| `phone` | String(60) | Nullable | Optional |
| `job_title` | String(150) | Nullable | Optional |
| `organization_id` | Integer | Nullable, FK -> `organizations.id` | Optional relationship |
| `status` | String(20) | NOT NULL, default `'lead'` | One of `'lead'`, `'qualified'`, `'customer'`. A lead is a contact with status `'lead'` (no separate leads table). |
| `created_at` | String(32) | NOT NULL | ISO-8601 UTC |
| `updated_at` | String(32) | NOT NULL | ISO-8601 UTC |

Indexes on `organization_id` and `status`.

#### `deals`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | Integer | PK, autoincrement | |
| `name` | String(200) | NOT NULL | Required; trimmed on save |
| `organization_id` | Integer | NOT NULL, FK -> `organizations.id` | Required relationship |
| `contact_id` | Integer | Nullable, FK -> `contacts.id` | Optional; must belong to `organization_id` when set |
| `stage` | String(20) | NOT NULL | One of `'New'`, `'Qualified'`, `'Proposal'`, `'Negotiation'`, `'Won'`, `'Lost'` |
| `value` | Integer | NOT NULL, CHECK `value >= 0` | Whole US dollars |
| `probability` | Integer | NOT NULL, CHECK `0 <= probability <= 100` | Percentage (`0` to `100`) |
| `close_date` | String(10) | Nullable | Expected or actual close date (valid calendar `YYYY-MM-DD`) |
| `position` | Integer | NOT NULL, default `0` | 0-based order within the deal's `stage` column |
| `created_at` | String(32) | NOT NULL | ISO-8601 UTC |
| `updated_at` | String(32) | NOT NULL | ISO-8601 UTC |

Indexes on `(stage, position)`, `organization_id`, and `contact_id`.

#### `activities`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | Integer | PK, autoincrement | |
| `type` | String(20) | NOT NULL | `'note'`, `'call'`, `'email'`, or `'stage_change'` |
| `is_system` | Boolean | NOT NULL, default `False` | `True` for automatic stage changes; read-only |
| `contact_id` | Integer | Nullable, FK -> `contacts.id` | At least one of `contact_id` or `deal_id` must be non-null |
| `deal_id` | Integer | Nullable, FK -> `deals.id` | At least one of `contact_id` or `deal_id` must be non-null |
| `description` | Text | NOT NULL | Required; trimmed on save |
| `occurred_at` | String(32) | NOT NULL | ISO-8601 UTC timestamp; defaults to current UTC time on create |
| `follow_up_date` | String(10) | Nullable | Optional valid calendar date (`YYYY-MM-DD`); never set on system entries |
| `is_done` | Boolean | NOT NULL, default `False` | Marks follow-up complete |
| `created_at` | String(32) | NOT NULL | ISO-8601 UTC |
| `updated_at` | String(32) | NOT NULL | ISO-8601 UTC |

CHECK constraint: `contact_id IS NOT NULL OR deal_id IS NOT NULL`. Indexes on `contact_id`, `deal_id`, `occurred_at`, and `(is_done, follow_up_date)`.

---

### 3.2 Domain Rules

#### Pipeline stages and default probabilities

| Order | Stage | Default probability | Category |
| --- | --- | --- | --- |
| 1 | `New` | `10` | Open |
| 2 | `Qualified` | `25` | Open |
| 3 | `Proposal` | `50` | Open |
| 4 | `Negotiation` | `75` | Open |
| 5 | `Won` | `100` | Closed (won) |
| 6 | `Lost` | `0` | Closed (lost) |

- **Expected revenue** for a deal uses half-up integer rounding: `(value * probability + 50) // 100` on the backend, matching `Math.round((value * probability) / 100)` on the frontend.
- **Open pipeline value** is the sum of `value` across deals in `New`, `Qualified`, `Proposal`, and `Negotiation`.
- **Open expected revenue** is the sum of expected revenue across those same four open stages.

#### Stage changes, probability, and close date

- When creating a deal:
  - If `probability` is omitted, it defaults to the stage's default probability.
  - If `close_date` is omitted and the stage is `Won` or `Lost`, `close_date` defaults to today (`YYYY-MM-DD`).
- When moving a deal to a different stage via pipeline drag-and-drop (`POST /api/deals/{id}/move`):
  1. `probability` is updated to the new stage's default probability.
  2. If the new stage is `Won` or `Lost`, `close_date` is set to today (`YYYY-MM-DD`).
  3. If moving from `Won` or `Lost` back to an open stage, `close_date` is kept intact and remains editable.
  4. A read-only system activity is created automatically: `type = 'stage_change'`, `is_system = True`, `deal_id = deal.id`, `contact_id = None`, `description = "Moved from <old_stage> to <new_stage>"`, `occurred_at = now`.
- When editing a deal (`PATCH /api/deals/{id}`):
  - If `stage` does not change, any manually entered `probability` is preserved.
  - If `stage` changes, the UI immediately updates the form's probability field to the new stage's default (and sets close date to today when switching to `Won` or `Lost`), while allowing the user to adjust before saving. On the server, if `stage` changes:
    - `probability` resets to the new stage default if not explicitly provided.
    - If moving to `Won` or `Lost` and `close_date` was not explicitly provided, `close_date` is set to today.
    - The deal is appended to the end of the new stage column, `position` values in the old stage column are re-compacted, and a read-only `stage_change` activity is created.
- Moving a deal within its own column only updates `position` values and does not change `probability`, `close_date`, or log a stage-change entry.

#### Deal organization and main contact consistency

- On create or update of a deal, if `contact_id` is provided, the backend verifies that the contact exists and belongs to `organization_id` (otherwise returns `400`).
- On update of a contact (`PATCH /api/contacts/{id}`), if `organization_id` changes, any deal where `deal.contact_id == contact.id` and `deal.organization_id != new_organization_id` (or all linked deals when `organization_id` is cleared) has `contact_id` set to `NULL` so the Deal -> Organization -> Main Contact invariant always holds.
- In the Deal form, the Main Contact select lists only contacts whose `organization_id` matches the selected organization (plus a blank option). Changing the selected organization clears the Main Contact field.

#### Pipeline card ordering

- Each stage column maintains dense 0-based `position` values (`0, 1, 2, ...`).
- Creating a deal appends it at the end of its stage column (`max(position) + 1`, or `0` if empty).
- `POST /api/deals/{id}/move` accepts `{ "stage": "...", "position": <int> }`, clamps `position` to `[0, len(target_column)]`, removes the deal from its old column (re-compacting its positions if changing stages), inserts it at `position` in the target column, and re-writes dense `position` integers inside one transaction.

#### Timelines

- **Deal timeline**: all activities where `deal_id == deal.id`, ordered by `occurred_at DESC, id DESC`.
- **Contact timeline**: all activities where `contact_id == contact.id` OR `deal_id IN (SELECT id FROM deals WHERE contact_id == contact.id)`, deduplicated by `activity.id`, ordered by `occurred_at DESC, id DESC`.
  - Because `stage_change` entries have `deal_id = deal.id` and `contact_id = None`, they automatically appear on the deal's timeline and on its current main contact's timeline without duplication.
- **Organization timeline**: all activities where `contact_id IN (SELECT id FROM contacts WHERE organization_id == org.id)` OR `deal_id IN (SELECT id FROM deals WHERE organization_id == org.id)`, deduplicated by `activity.id`, ordered by `occurred_at DESC, id DESC`.
- **Global Activities log**: all activities across the entire database, ordered by `occurred_at DESC, id DESC`, filterable by type (`note` / `call` / `email` / `stage_change`), `organization_id`, `contact_id`, `deal_id`, follow-up status (`open` / `overdue` / `done`), and text search (`q` across description, contact name, deal name, and organization name).
- **Dashboard recent activity**: latest 10 activities across the entire database (both user-logged and `stage_change`), ordered by `occurred_at DESC, id DESC`, enriched with linked contact name, deal name, and organization context, with a `View all` link to `/activities`.

#### Overdue boundary

- `today` is the local calendar date (`YYYY-MM-DD`).
- An open deal (`stage` in `New`, `Qualified`, `Proposal`, `Negotiation`) is **overdue** if and only if `close_date IS NOT NULL AND close_date < today`. Deals with no close date, or deals due today (`close_date == today`), are not overdue.
- An open follow-up (`follow_up_date IS NOT NULL AND is_done == False`) is:
  - **Overdue** when `follow_up_date < today`
  - **Due today** (upcoming) when `follow_up_date == today`
  - **Upcoming** when `follow_up_date > today`

#### Cascade and unlink deletion rules

All deletions execute inside a single database transaction:

1. **Delete Organization (`id`)**:
   - Find all contacts with `organization_id == id` and all deals with `organization_id == id`, and record the distinct stages of those deals.
   - Delete all activities where `contact_id IN (org_contact_ids)` OR `deal_id IN (org_deal_ids)`.
   - Delete those deals, then those contacts, then the organization.
   - Re-compact `deals.position` across every affected stage column.
2. **Delete Contact (`id`)**:
   - Unlink deals: set `contact_id = NULL` where `deals.contact_id == id`.
   - Preserve dual-linked activities: set `contact_id = NULL` where `activities.contact_id == id AND activities.deal_id IS NOT NULL`.
   - Delete contact-only activities: delete from `activities` where `contact_id == id AND deal_id IS NULL`.
   - Delete the contact.
3. **Delete Deal (`id`)**:
   - Preserve dual-linked activities: set `deal_id = NULL` where `activities.deal_id == id AND activities.contact_id IS NOT NULL`.
   - Delete deal-only activities: delete from `activities` where `deal_id == id AND contact_id IS NULL`.
   - Delete the deal and re-compact `position` in its former stage column.
4. **Delete / Edit Activity (`id`)**:
   - If `is_system == True`, reject with HTTP `400` (`"System stage-change entries cannot be modified or deleted"`).

#### Input validation, safety, and duplicate detection

- **Organization website**: validated on both backend and frontend to accept only `http://` or `https://` URLs with a non-empty host (`netloc`), rejecting unsafe schemes such as `javascript:`. Frontend rendering additionally validates links through `getSafeExternalUrl()` and renders external links with `target="_blank" rel="noopener noreferrer"`.
- **Calendar dates (`close_date`, `follow_up_date`)**: validated as real calendar dates in `YYYY-MM-DD` format (`date.fromisoformat()`), rejecting invalid dates (e.g., `2026-02-30`).
- **Activity `occurred_at`**: validated as an ISO-8601 date-time string and normalized to UTC `YYYY-MM-DDTHH:MM:SSZ`. Blank/omitted values default to server UTC `now` on `POST`; blank values are rejected on `PATCH`.
- **Global search wildcard safety**: `GET /api/search` escapes SQL `LIKE` wildcards (`autoescape=True`) so `%` and `_` are matched literally.
- **Duplicate detection**:
  - **Organization name**: trimmed, case-insensitive exact match against existing organizations (excluding self when editing).
  - **Contact email**: when non-empty, trimmed, case-insensitive exact match against existing contacts (excluding self when editing).
  - Duplicates are **allowed**; the UI displays an inline Marigold warning banner naming the matching record without blocking submission.

---

## 4. REST API Specification

Base path: `/api`. All request and response bodies are UTF-8 JSON. Validation errors return `422`, business rule errors return `400`, missing resources return `404`, and unhandled server errors return `500` with `{ "detail": "Internal server error" }`.

### 4.1 System and Overview

- `GET /api/health` -> `200 { "status": "ok" }`
- `GET /api/dashboard` -> `200`:
  ```json
  {
    "kpis": {
      "open_pipeline_value": 245000,
      "open_expected_revenue": 112500,
      "open_deal_count": 14,
      "overdue_open_deals": 3,
      "won_revenue_12m": 310000,
      "won_deals_12m": 9,
      "open_follow_ups": 8,
      "overdue_follow_ups": 3,
      "due_today_follow_ups": 2
    },
    "monthly_won": [
      { "month": "2026-01", "label": "Jan 2026", "deals_won": 1, "revenue_won": 28000 }
    ],
    "sales_funnel": [
      { "stage": "New", "deal_count": 4, "total_value": 62000, "expected_revenue": 6200 },
      { "stage": "Qualified", "deal_count": 4, "total_value": 78000, "expected_revenue": 19500 },
      { "stage": "Proposal", "deal_count": 3, "total_value": 55000, "expected_revenue": 27500 },
      { "stage": "Negotiation", "deal_count": 3, "total_value": 50000, "expected_revenue": 37500 },
      { "stage": "Won", "deal_count": 9, "total_value": 310000, "expected_revenue": 310000 }
    ],
    "recent_activities": [],
    "open_follow_ups": []
  }
  ```
  - `monthly_won` returns the last 12 calendar months (inclusive of the current month), zero-filling months with no won deals, bucketed by `close_date` (falling back to `updated_at` if a won deal has no `close_date`).
  - `sales_funnel` returns current snapshot totals for `New`, `Qualified`, `Proposal`, `Negotiation`, and `Won`.
  - `recent_activities` returns the latest 10 activities (`occurred_at DESC, id DESC`).
  - `open_follow_ups` returns all activities with `follow_up_date IS NOT NULL AND is_done == False`, ordered by `follow_up_date ASC, id ASC`, each including `is_overdue` and `is_due_today` booleans plus linked `contact_name` and `deal_name`.

- `GET /api/search?q=<query>` -> `200`:
  - Trimmed case-insensitive literal substring match (with SQL `LIKE` wildcards escaped) returning grouped results (up to 8 per group):
    - `organizations`: matches `name` or `industry`
    - `contacts`: matches `name`, `email`, or `job_title`
    - `deals`: matches `name`
  - Empty `q` returns empty arrays.

### 4.2 Organizations

- `GET /api/organizations` — returns list with computed `contact_count`, `deal_count`, `open_deal_count`, and `open_deal_value`.
- `POST /api/organizations` — creates organization (`201`). Validates non-empty `name` and optional `http://`/`https://` `website`.
- `GET /api/organizations/{id}` — returns organization plus `contacts` list, `deals` list, and rolled-up deduplicated `timeline` across all of the organization's contacts and deals.
- `PATCH /api/organizations/{id}` — updates fields (`200`).
- `GET /api/organizations/{id}/delete-impact` — returns `{ "contacts_to_delete": N, "deals_to_delete": N, "activities_to_delete": N }`.
- `DELETE /api/organizations/{id}` — cascade-deletes and compacts `deals.position` for affected stages (`204`).

### 4.3 Contacts

- `GET /api/contacts` — optional query filters `?status=lead|qualified|customer` and `?organization_id=<id>`. Includes `organization_name` and `deal_count`.
- `POST /api/contacts` — creates contact (`201`). Validates non-empty `name` and valid `status`.
- `GET /api/contacts/{id}` — returns contact, `organization` summary (or `null`), `deals` where `deal.contact_id == id`, and combined `timeline`.
- `PATCH /api/contacts/{id}` — updates contact (`200`). If `organization_id` changes, unlink `contact_id = NULL` on any deal where `deal.contact_id == id` and `deal.organization_id != new_organization_id` so the Deal -> Organization -> Main Contact invariant always holds.
- `GET /api/contacts/{id}/delete-impact` — returns `{ "deals_to_unlink": N, "activities_to_delete": N, "activities_to_unlink": N }`.
- `DELETE /api/contacts/{id}` — executes contact unlink/delete rules (`204`).

### 4.4 Deals

- `GET /api/deals` — returns all deals ordered by `stage`, `position ASC`, enriched with `organization_name`, `contact_name`, `expected_revenue`, and `is_overdue`.
- `POST /api/deals` — creates deal (`201`). Validates `name`, `organization_id`, `stage`, `value >= 0`, `0 <= probability <= 100`, valid calendar `close_date`, and contact-belongs-to-organization when `contact_id` is set.
- `GET /api/deals/{id}` — returns deal details, `organization` summary, `contact` summary (or `null`), and `timeline`.
- `PATCH /api/deals/{id}` — updates deal (`200`); applies stage-change rules and appends a read-only `stage_change` activity when `stage` changes.
- `POST /api/deals/{id}/move` — body `{ "stage": "<Stage>", "position": <int> }`. Atomically reorders cards, applies stage-change probability/close-date/audit rules when stage changes, and returns the updated deal plus updated board column summaries (`200`).
- `GET /api/deals/{id}/delete-impact` — returns `{ "activities_to_delete": N, "activities_to_unlink": N }`.
- `DELETE /api/deals/{id}` — executes deal unlink/delete rules (`204`).

### 4.5 Activities

- `GET /api/activities` — returns enriched activities ordered newest first (`occurred_at DESC, id DESC`), each including linked `contact_name`, `deal_name`, `organization_id`, and `organization_name`. Supports optional query filters: `?type=note|call|email|stage_change`, `?organization_id=<id>`, `?contact_id=<id>`, `?deal_id=<id>`, `?follow_up=all|open|overdue|done`, and `?q=<search>`.
- `POST /api/activities` — creates a user activity (`type` in `'note' | 'call' | 'email'`). Validates non-empty `description`, optional ISO-8601 `occurred_at`, optional calendar `follow_up_date`, and at least one of `contact_id` or `deal_id` (`201`).
- `PATCH /api/activities/{id}` — edits user activity fields including toggling `is_done`, updating `follow_up_date`, `type`, `description`, `occurred_at`, or links (`200`). Rejects `is_system == True` with `400` and rejects blank `occurred_at`.
- `DELETE /api/activities/{id}` — deletes user activity (`204`). Rejects `is_system == True` with `400`.

---

## 5. Brand and Visual Design System

Accountable supports **light mode** (default) and **dark mode**, adhering strictly to the Accountable brand guidelines. All theme colors live in one place as CSS custom properties in `frontend/src/styles/tokens.css` (`:root` for light mode and `[data-theme="dark"]` for dark mode), with no scattered component-level theme overrides. Light mode looks identical to the original light-only design apart from the toggle in the left command rail footer.

### 5.1 Typography (locally bundled, offline)

| Role | Font family | Usage |
| --- | --- | --- |
| Headings and body | `Instrument Sans` | Page titles, navigation, section headings, table text, buttons, form inputs, labels |
| Accent | `Instrument Serif` | Subtle brand tagline in the sidebar header or empty-state accent copy |
| Numbers, code, and identifiers | `JetBrains Mono` | All currency amounts (`$45,000`), probabilities (`75%`), KPI figures, chart axes/tooltips, dates, and counts |

Use `tabular-nums` on `JetBrains Mono` numerical columns so currency values and percentages align cleanly in tables, KPI cards, and pipeline column headers.

### 5.2 Color Tokens

All UI surfaces, text, badges, charts, dialogs, banners, inputs, and shadows consume tokens from `frontend/src/styles/tokens.css`. Small-text accent tokens are darkened on light backgrounds and lightened on dark backgrounds per the brand guidelines so text in dark mode maintains clear readability (`>= 4.5:1` contrast against dark surfaces).

| Token | Light (`:root`) | Dark (`[data-theme="dark"]`) | On-color text | Usage |
| --- | --- | --- | --- | --- |
| `--color-page` | `#F0F4F5` | `#04232E` | `--color-ink` | Application page background |
| `--color-surface` | `#FFFFFF` | `#000000` | `--color-ink` | Panels, cards, tables, inputs |
| `--color-surface-soft` | `#F5F8F9` | `#0C1C23` | `--color-ink` | Nested input fills, subtle controls, table row fills |
| `--color-surface-elevated` | `#FFFFFF` | `#081419` | `--color-ink` | Floating overlays (modals, search dropdown, chart tooltips, dragged card) so overlays stay distinct above `#000000` panels without borders |
| `--color-row-hover` | `#EDF3F5` | `#132A35` | `--color-ink` | Data-table row hover fill |
| `--color-tray` | `#E6EEF0` | `#092E3B` | `--color-ink` | Pipeline column trays and recessed containers |
| `--color-tray-over` | `#DCE8EC` | `#113F4F` | `--color-ink` | Pipeline column tray highlight during drag-over |
| `--color-tray-empty` | `rgba(255, 255, 255, 0.45)` | `rgba(0, 0, 0, 0.35)` | `--color-ink-subtle` | Empty pipeline column drop-zone cue |
| `--color-ink` | `#073B4C` | `#CDD8DB` | — | Primary ink (Midnight on light, Sea Mist on dark) |
| `--color-ink-muted` | `#4A6B76` | `#91ACB5` | — | Secondary labels, captions, table headings |
| `--color-ink-subtle` | `#6E8B94` | `#7F9CA6` | — | Subtle metadata, axis ticks, placeholders |
| `--color-rail` | `#073B4C` | `#073B4C` | `--color-ink-dark-bg` | Left command rail and Dashboard "Expected open revenue" emphasis KPI tile (stays Midnight in both modes) |
| `--color-rail-hover` | `rgba(255, 255, 255, 0.08)` | `rgba(255, 255, 255, 0.08)` | `--color-on-dark` | Left command rail link and theme toggle hover tint |
| `--color-rail-card` | `rgba(255, 255, 255, 0.06)` | `rgba(255, 255, 255, 0.06)` | `--color-ink-dark-bg` | Left command rail footer cards (theme toggle and workspace/date card) |
| `--color-ink-dark-bg` | `#CDD8DB` | `#CDD8DB` | — | Sea Mist ink on Midnight surfaces (`--color-rail`) |
| `--color-on-brand` | `#073B4C` | `#073B4C` | — | Fixed Midnight ink on bright brand fills (`--color-primary`, `--color-secondary`, `--color-tertiary`, and API error banner `Retry` button) |
| `--color-on-dark` | `#FFFFFF` | `#FFFFFF` | — | Fixed white ink on dark/brand fills (`--color-rail` headings, `--color-info`, `--color-stage-won`, `--color-alert`) |
| `--color-primary` | `#06D6A0` | `#06D6A0` | `--color-on-brand` | Primary action buttons, active states, 1st chart/stage series (Sea Green) |
| `--color-primary-text` | `#048A67` | `#4FEBC2` | — | Readable Sea Green for small text, expected revenue figures, chart peak labels |
| `--color-stage-won` | `#048A67` | `#048A67` | `--color-on-dark` | Fixed Deep Sea Green fill for the `Won` pipeline stage badge and funnel bar |
| `--color-secondary` | `#FFC145` | `#FFC145` | `--color-on-brand` | 2nd chart/stage series, due-today badges (Marigold) |
| `--color-secondary-text` | `#9A6B00` | `#FFD57A` | — | Readable Marigold for small text and warning copy |
| `--color-secondary-tint` | `#FFF3D1` | `#2E2308` | `--color-secondary-text` | Duplicate warning banners and customized probability pills |
| `--color-tertiary` | `#F78C6B` | `#F78C6B` | `--color-on-brand` | 3rd chart/stage series (Coral) |
| `--color-tertiary-text` | `#B84A27` | `#FFA98F` | — | Readable Coral for small text |
| `--color-info` | `#118AB2` | `#118AB2` | `--color-on-dark` | Informational badges, 4th chart/stage series (Cerulean) |
| `--color-info-text` | `#118AB2` | `#4CC3E8` | — | Active links and informational text |
| `--color-alert` | `#EF476F` | `#EF476F` | `--color-on-dark` | Overdue badges, destructive confirmations, API error banners, Lost stage, 5th series (Raspberry) |
| `--color-alert-text` | `#EF476F` | `#FF7A9A` | — | Inline form/search validation errors and overdue date text |
| `--color-badge-note-bg` | `#E4ECEE` | `#122B35` | `--color-ink` | `Note` activity badge fill |
| `--color-badge-stage-bg` | `#EDF2F4` | `#0E242C` | `--color-ink-muted` | `Stage change` activity badge fill |
| `--color-checkbox-ring` | `#B3C5CC` | `#3C6270` | — | Unchecked inline follow-up completion checkbox border ring |
| `--color-chart-grid` | `#E6EEF0` | `#163A47` | — | Horizontal chart gridlines |
| `--color-chart-bar-zero` | `#D7E2E5` | `#163A47` | — | Zero-value bar stubs on monthly deals chart |
| `--color-backdrop` | `rgba(7, 59, 76, 0.36)` | `rgba(2, 14, 19, 0.72)` | — | Modal and confirmation dialog backdrop scrim |
| `--shadow-overlay` | `0 10px 28px rgba(7, 59, 76, 0.14)` | `0 12px 32px rgba(0, 0, 0, 0.65)` | — | Elevation for search dropdown, chart tooltips, and dragged cards |
| `--shadow-modal` | `0 18px 44px rgba(7, 59, 76, 0.18)` | `0 18px 48px rgba(0, 0, 0, 0.75)` | — | Elevation for modal and delete confirmation dialogs |

### 5.3 Brand Series and Stage Mapping

When multiple categories sit side by side, follow the brand order: **Sea Green -> Marigold -> Coral -> Cerulean -> Raspberry**.

- **Pipeline stages and sales funnel**:
  1. `New`: Sea Green `#06D6A0` fill, Midnight `#073B4C` text
  2. `Qualified`: Marigold `#FFC145` fill, Midnight `#073B4C` text
  3. `Proposal`: Coral `#F78C6B` fill, Midnight `#073B4C` text
  4. `Negotiation`: Cerulean `#118AB2` fill, White `#FFFFFF` text
  5. `Won`: Deep Sea Green `#048A67` fill, White `#FFFFFF` text (positive closed state anchored to Primary)
  6. `Lost`: Raspberry `#EF476F` fill, White `#FFFFFF` text (5th color, closed-lost state)
- **Contact status badges**:
  - `Lead`: Cerulean `#118AB2` (White text)
  - `Qualified`: Marigold `#FFC145` (Midnight text)
  - `Customer`: Sea Green `#06D6A0` (Midnight text)
- **Activity type badges**:
  - `Note`: `--color-badge-note-bg` (`#E4ECEE` light / `#122B35` dark) with `--color-ink` text
  - `Call`: Sea Green `#06D6A0` with Midnight `#073B4C` text
  - `Email`: Cerulean `#118AB2` with White `#FFFFFF` text
  - `Stage change`: `--color-badge-stage-bg` (`#EDF2F4` light / `#0E242C` dark) with `--color-ink-muted` text and lock/audit icon

### 5.4 Surfaces and Visual Rules

- **Rounded panels with no outline**: Cards, modals, tables, and pipeline column cards use `--color-surface` backgrounds (`#FFFFFF` on `#F0F4F5` in light mode; `#000000` on `#04232E` in dark mode) with `12px`–`16px` border radius and **no outer border**. Use token-driven elevation (`--shadow-overlay`, `--shadow-modal`, `--color-surface-elevated`, and `--color-backdrop`) only where separation helps (e.g., dropdowns, modals, chart tooltips, dragged cards).
- **No single-edge borders**: Never place accent borders on one edge of a card (no left-edge color strips on KPI cards or pipeline cards) and no single-line hairline border across the top of the page.
- **No gradient overuse**: Use clean flat solid colors across surfaces, charts, badges, and buttons.
- **Copy and tone**: Plain business English, short labels, no jargon, no exclamation marks. Every monetary figure displays its currency symbol (`$0`, `$48,500`, `$1,240,000`).

### 5.5 Theme Switching and Persistence

- **Default**: Light mode is always the default on a fresh browser session. The app does **not** follow the OS/device `prefers-color-scheme` setting.
- **Persistence**: Selecting light or dark mode writes `'light'` or `'dark'` to browser `localStorage` (key `accountable-theme`) with no backend or database changes. Invalid or inaccessible storage values fall back safely to light mode.
- **No flash on reload**: A small inline script in `frontend/index.html` reads `localStorage` before first paint and sets `data-theme="dark"` on `document.documentElement` when dark mode is saved.
- **Native controls**: `:root` sets `color-scheme: light` and `[data-theme="dark"]` sets `color-scheme: dark` so browser-native date/time pickers and scrollbars match the active theme.

---

## 6. Screen-by-Screen UI and Interaction Design

Visual layout and surface hierarchy follow **Mockup 4** (`docs/mockups/04-command-horizon-dashboard.html`, `docs/mockups/04-command-horizon-pipeline.html`, `docs/mockups/04-command-horizon-activities.html`, and `docs/mockups/04-command-horizon-organization-detail.html`).

### 6.1 Application Shell and Global Search

- **Viewport target**: Modern desktop browsers (Chrome primary) at `>= 1280px` width. Unknown frontend routes redirect to `/`.
- **Midnight left command rail** (`212px` fixed width, full-height Midnight `#073B4C` rail with Sea Mist `#CDD8DB` ink in both light and dark modes, no edge borders):
  - Brand mark (Sea Green `#06D6A0` square dot + `Accountable` in Instrument Sans bold white + quiet Instrument Serif italic subtitle such as `Daily sales desk`).
  - Six navigation items with icons: `Dashboard`, `Organizations`, `Contacts`, `Deals`, `Pipeline`, `Activities`. Active item uses a rounded Sea Green `#06D6A0` pill with Midnight `#073B4C` text; hover uses subtle white tint.
  - Footer area at the bottom of the rail containing the **theme toggle button** (visible on every page across every section, with a Lucide `Moon` / `Sun` icon and plain action label `Dark mode` / `Light mode`, switching modes immediately and persisting to `localStorage`) alongside the compact workspace/date footer card.
- **Page header bar** (sits directly on the `--color-page` canvas, no top or bottom hairline border; unchanged in light mode):
  - Current section heading and quiet Instrument Serif italic subtitle on the left.
  - **Global search input** and primary action button(s) on the right (rounded `--color-surface` input, placeholder `Search orgs, contacts, deals`, shortcut hint `/` or `Ctrl K` / `Cmd K`).
  - Typing queries `GET /api/search?q=...` (debounced ~150ms with stale-response cancellation) and opens a rounded `--color-surface-elevated` dropdown with grouped results under `Organizations`, `Contacts`, and `Deals`. Clicking a result (or pressing Arrow keys + Enter) navigates straight to its detail page (`/organizations/:id`, `/contacts/:id`, `/deals/:id`). Shows `No matching records` when empty, or an error alert (`role="alert"`) if the search request fails.
- **Global API error banner**: If a request fails because the backend is unreachable or returns an error, display a clear Raspberry alert banner (`--color-alert` background with `--color-on-dark` text and a `--color-on-dark` / `--color-on-brand` `Retry` button) rather than failing silently.

### 6.2 Dashboard (`/`)

Landing page following `04-command-horizon-dashboard.html`:

1. **Top Showcase Row** (`1.25fr : 1fr` asymmetric grid):
   - **Sales Funnel by Stage** (left rounded `--color-surface` panel): Centered geometric 5-stage horizontal funnel across `New`, `Qualified`, `Proposal`, `Negotiation`, and `Won` in the brand stage palette, showing deal count on the left, proportional rounded stage bar with `$` total in the center, and expected `$` revenue on the right (all figures in `JetBrains Mono`). Clicking a stage navigates to `/pipeline`.
   - **2×2 KPI Bento Grid** (right four rounded tiles, large `JetBrains Mono` figures):
     - **Expected open revenue** (Midnight `#073B4C` emphasis tile in both light and dark modes, with Sea Green `#06D6A0` headline figure and Sea Mist `#CDD8DB` subtext): total weighted `$` value across open deals (`value * probability`).
     - **Open pipeline value**: total `$` value of open deals plus Raspberry pill when overdue open deals exist.
     - **Won revenue (12 months)**: total `$` won and count of deals won over the last 12 months.
     - **Open follow-ups**: total open follow-ups, with a Raspberry `N overdue` pill whenever `overdue_follow_ups > 0` and due-today count.
2. **Equal 6:6 Trend Charts Row** (2-column grid of rounded `--color-surface` cards, with chart gridlines, axis ticks, dot fills, zero-value stubs, and tooltips reading from `tokens.css` so they follow both light and dark modes):
   - **Monthly revenue won (Line Chart)**: Recharts `LineChart` over the last 12 months in Sea Green (`--color-primary` `#06D6A0` stroke, `--color-primary-text` peak callout/tooltip text, `--color-surface` dot fill, `$` formatted Y-axis and tooltips in `JetBrains Mono`).
   - **Deals won by month (Bar Chart)**: Recharts `BarChart` over the last 12 months in Marigold (`--color-secondary` `#FFC145` rounded-top bars, `--color-chart-bar-zero` zero-month stubs, integer deal counts in `JetBrains Mono`).
3. **Bottom 7:5 Operational Row**:
   - **Open follow-ups** (left, 7 cols): Tabular list of all open follow-ups sorted overdue first, then due today, then upcoming. Each row has an inline checkbox/`Mark done` control, description, clickable link to the contact or deal, and due date badge (Raspberry pill for `< today`, Marigold `Due today` pill for `== today`, plain date for future). Marking done calls `PATCH /api/activities/{id}` with `{ "is_done": true }` and immediately updates the list and KPI count. Shows a clean empty state when no follow-ups remain.
   - **Recent activity** (right, 5 cols): Latest 10 entries (logged activities and automatic stage changes), newest first, with type pill, description, timestamp, link to the related contact or deal, and a `View all` link to `/activities`.

### 6.3 Organizations (`/organizations` and `/organizations/:id`)

- **List page**:
  - Toolbar: search input (matches name, industry, website) and primary `Add Organization` button.
  - TanStack Table with sortable columns: `Name` (links to `/organizations/:id`), `Industry`, `Website` (external link via `getSafeExternalUrl()` with `rel="noopener noreferrer"`), `Contacts`, `Open deals` (`$value (open_deal_count)`), and row `Edit` / `Delete` icon buttons.
  - Empty states for zero organizations and zero search matches.
- **Detail page (`/organizations/:id`)** (following `04-command-horizon-organization-detail.html`):
  - Loads with stale-response cancellation when navigating rapidly between organizations.
  - Header with organization name, website (safe external link if valid), industry, notes, and `Edit` / `Delete` buttons.
  - **Contacts panel**: list/table of linked contacts with status badges and `+ Add Contact` button (opens Contact modal with `organization_id` pre-selected).
  - **Deals panel**: list/table of linked deals with stage badges, `$` values, close dates, overdue indicators, and `+ Add Deal` button (opens Deal modal with `organization_id` pre-selected).
  - **Activity Timeline panel**: rolled-up, deduplicated timeline newest first combining all activities linked to any of the organization's contacts or deals (including read-only stage changes), with a `Log activity` button scoped to this organization's contacts and deals plus inline `Edit`, `Delete`, and follow-up `Mark done` controls on user activities.

### 6.4 Contacts (`/contacts` and `/contacts/:id`)

- **List page**:
  - Toolbar: search input (matches name, email, phone, job title, organization), status filter segmented control (`All`, `Lead`, `Qualified`, `Customer`), and `Add Contact` button.
  - TanStack Table with sortable columns: `Name` (links to `/contacts/:id`), `Status` badge, `Organization` (links to org or `—` when blank), `Job Title`, `Email`, `Phone`, and row `Edit` / `Delete` actions.
- **Detail page (`/contacts/:id`)**:
  - Loads with stale-response cancellation when navigating rapidly between contacts.
  - Header with contact name, status badge, job title, email, phone, linked organization (if any), and `Edit` / `Delete` buttons.
  - **Deals panel**: deals where this contact is the main contact, showing stage, `$` value, probability, close date, and overdue indicator.
  - **Activity Timeline panel**:
    - `Log Activity` button/modal (type: Note / Call / Email, description, `Occurred at` defaulting to now, optional deal selector scoped to this contact's linked deals, optional follow-up date).
    - Timeline list sorted newest first (`occurred_at DESC`), showing both activities linked directly to this contact and activities (including read-only stage changes) on deals where they are the main contact.
    - User activities show `Edit`, `Delete`, and (when a follow-up date is present) an inline `Mark done` toggle. System stage-change entries display a `Stage change` pill with no edit or delete controls.

### 6.5 Deals (`/deals` and `/deals/:id`)

- **List page**:
  - Toolbar: search input (matches deal name, organization, main contact, stage) and `Add Deal` button.
  - TanStack Table with sortable columns: `Name` (links to `/deals/:id`), `Organization`, `Main Contact` (`—` when blank), `Stage` badge, `Value` (`$...`), `Probability` (`...%`), `Expected Revenue` (`$...`), `Close Date` (open deals with `close_date < today` display a Raspberry `Overdue` pill alongside the date), and row `Edit` / `Delete` actions.
- **Detail page (`/deals/:id`)**:
  - Loads with stale-response cancellation when navigating rapidly between deals.
  - Header with deal name, stage badge, overdue badge (if open and `< today`), `Edit` / `Delete` buttons.
  - Key metrics strip: `Value` (`$...`), `Probability` (`...%`), `Expected Revenue` (`$...`), `Close Date`, `Organization` (link), `Main Contact` (link or `None`).
  - **Activity Timeline panel**:
    - `Log Activity` form pre-linked to this deal (and optionally also linking to the deal's main contact if present).
    - Timeline newest first with user activities (editable, deletable, follow-up completable) and read-only stage-change entries.

### 6.6 Pipeline (`/pipeline`)

Board layout following `04-command-horizon-pipeline.html`:

- **Unified Open Pipeline Stage-Mix Meter panel** (rounded `--color-surface` panel above the board):
  - Displays live **Open pipeline** (`$...`), **Expected revenue** (`$...` in `--color-primary-text`: darkened Sea Green on light, lightened Sea Green on dark), and **Open deals** count in `JetBrains Mono`, alongside a stage percentage legend and a single full-width proportional color bar across the four open stages (`New`, `Qualified`, `Proposal`, `Negotiation`), recalculating immediately on every card move, create, edit, or delete.
- **Six-column Kanban board** (`New`, `Qualified`, `Proposal`, `Negotiation`, `Won`, `Lost`):
  - Designed to display all six columns cleanly at `>= 1280px` desktop widths inside recessed rounded trays (`--color-tray`: `#E6EEF0` in light mode, `#092E3B` in dark mode). All deals in every column (including `Won`) are rendered directly with no column collapsing.
  - **Column header card** (rounded `--color-surface` card at top of each tray): Stage color swatch, stage name, deal count, `+` button to add a new deal pre-set to that stage, column total value (`$...`), and column expected revenue (`Exp $...`, shown on every column including `Won` and `Lost`).
  - **Compact deal cards**: Rounded `--color-surface` cards (no outline, no side border) showing:
    - Prominent Raspberry `Overdue` pill at top on open deals where `close_date < today`
    - Deal name (clickable link to `/deals/:id`) top-left and `$` value top-right in `JetBrains Mono`
    - Organization name
    - Close date (highlighted in `--color-alert-text` when overdue, or `No close date`) and probability tag (`...%`, highlighted in `--color-secondary-tint` / `--color-secondary-text` when manually customized)
  - **Empty column state**: Shows a quiet drop zone cue when a column has zero deals.
  - **Drag-and-drop (`@dnd-kit`)**:
    - Drag any card across columns to change its stage, or up/down inside its own column to drop it at any exact slot. Dropping on a column header places the card at index `0`; dropping on a column's empty bottom area places it at the end of that column (including within the same column).
    - Drop indicator clearly shows target position; dragging renders a clean elevated `DragOverlay`.
    - Optimistic drag mutations anchor to the original pre-drag deal state (`originDealRef`); pressing `Escape` (`onDragCancel`) or returning a card to its original slot restores the pre-drag snapshot without mutating state.
    - On drop: optimistic UI update updates card order, stage, probability (to new stage default if stage changed), close date (to today if moved to `Won`/`Lost`), and board/column totals + stage-mix meter immediately; calls `POST /api/deals/{id}/move` through a serialized request queue with sequence guards so back-to-back drags stay ordered; reconciles with server response or rolls back and shows an error banner on failure.

### 6.7 Modals, Forms, Validation, and Keyboard Ergonomics

All modals, delete confirmation dialogs, form controls (including native date/time pickers via `color-scheme`), inline validation messages, and warning banners follow the active light or dark theme tokens from `tokens.css`.

- **Create / Edit modals** for Organization, Contact, Deal, and Activity:
  - Inline validation messages below required or invalid fields (e.g., blank name, invalid `http://`/`https://` website URL, negative or non-integer deal value, probability outside `0–100`, activity with neither contact nor deal, invalid `Occurred at` date-time).
  - Real-time trimmed, case-insensitive duplicate warnings (Marigold `--color-secondary-tint` / `--color-secondary-text` banner) on Organization `name` and Contact `email` that warn without preventing save.
  - Deal form auto-populates `probability` from the selected stage's default when `stage` changes (and sets `close_date` to today when switching to `Won` or `Lost`), while keeping user overrides when stage does not change.
  - Activity form includes an `Occurred at` (`datetime-local`) input; untouched creates omit `occurred_at` so the backend stamps full-second UTC time, and untouched edits preserve existing seconds.
- **Delete confirmation dialog**:
  - Fetches `GET /api/{resource}/{id}/delete-impact` before confirming, clearing stale impact text on open or error.
  - Explicitly lists exact counts in plain business English, for example:
    - Organization: `Deleting Acme Corp will also delete 3 contacts, 4 deals, and 9 activities.`
    - Contact: `Deleting Jane Doe will unlink 2 deals (the deals will be kept), delete 3 contact-only activities, and keep 1 shared activity on their deals.`
    - Deal: `Deleting Annual License will delete 4 deal-only activities and keep 1 shared activity on their contacts.`
  - Raspberry `Delete` confirm button (disabled while loading impact, on impact fetch error, or when impact text is empty) and neutral `Cancel` button.
- **Keyboard ergonomics**:
  - `Esc` closes any open modal, delete confirmation dialog, or global search dropdown.
  - `Enter` submits active single-line forms (while allowing newlines inside `<textarea>` notes/descriptions).
  - `/` (when not typing in an input/textarea/select) or `Cmd+K` / `Ctrl+K` focuses the top-bar global search input.

### 6.8 Activities (`/activities`)

Global chronological activity log following `04-command-horizon-activities.html`:

- Header with `Activities` heading, Instrument Serif subtitle, global search, and primary `Log activity` button.
- Filter toolbar inside the rounded `--color-surface` panel (with debounced search and stale-response cancellation):
  - Search input matching descriptions, contacts, deals, and organizations
  - Segmented type control (`All`, `Note`, `Call`, `Email`, `Stage`)
  - Organization selector (`All organizations` or a specific organization)
  - Follow-up status selector (`All follow-ups`, `Open follow-ups`, `Overdue follow-ups`, `Completed follow-ups`)
  - Live matching count in `JetBrains Mono`
- Full newest-first timeline showing type badge, description, clickable links to linked deal, contact, and organization, follow-up date and status badge (`Overdue` / `Due today` / `Upcoming` / `Done`), timestamp, and inline `Mark done`, `Edit`, and `Delete` actions on user activities (read-only on system `Stage` entries).
- Clean empty state for zero activities or zero filter matches.

---

## 7. Sample Data Specification

The seed module (`backend/app/seed.py`) generates realistic, date-relative sample data so every screen looks alive whenever the database is initialized or reset via `npm run seed`. Dates are computed relative to today so overdue and upcoming items remain accurate over time.

- **Organizations (8)**: Across distinct industries (Software, Healthcare, Logistics, Manufacturing, Retail, Financial Services, Energy, Education), with realistic websites, industries, and notes.
- **Contacts (18)**: Distributed across `lead`, `qualified`, and `customer` statuses; includes 2 contacts with no organization to exercise optional relationships.
- **Deals (24)**: Covering all 6 stages:
  - `Won` (8 deals) spread across the past 10–12 months so monthly won line and bar charts show varied monthly trends.
  - `Lost` (3 deals) across recent past months.
  - `New` (4), `Qualified` (3), `Proposal` (3), `Negotiation` (3) — including deals closing over the next 1–4 months, 3 overdue open deals (`close_date` 5–25 days before today), 2 deals with no main contact, 1 deal with no close date, and 1 open deal with a manually customized probability.
- **Activities (28+)**: Notes, calls, and emails across contacts and deals, including:
  - 3 overdue open follow-ups (`follow_up_date < today`, `is_done = False`)
  - 2 follow-ups due today (`follow_up_date == today`, `is_done = False`)
  - 4 upcoming open follow-ups (`follow_up_date > today`, `is_done = False`)
  - Several completed follow-ups (`is_done = True`)
  - At least 3 dual-linked activities (linked to both a Contact and a Deal)
  - Sample read-only `stage_change` entries on active and won deals so timelines and Dashboard Recent Activity demonstrate automatic audit entries immediately.

Startup behavior: when the backend starts and the database file does not exist (or has no tables/rows), it creates all tables via SQLAlchemy Core `metadata.create_all(engine)` and runs the seeder once. Existing user databases are never overwritten on restart.

---

## 8. Automated Tests and Verification

`npm test` runs all three automated suites sequentially against isolated temporary SQLite databases:

### 8.1 Backend Unit, API, and Scale Tests (`pytest`)

Run against a temporary SQLite file via `ACCOUNTABLE_DB_PATH` (`backend/tests/`):
- CRUD validation for Organizations, Contacts, Deals, and Activities (required fields, `http://`/`https://` website URLs, strict calendar dates, ISO-8601 UTC `occurred_at`, whole-dollar `value >= 0`, `probability` `0–100`, activity link requirement, deal contact-organization match).
- Stage transition behavior: probability auto-update on stage move, manual probability retained on non-stage edits, `close_date` auto-set on `Won`/`Lost`, `close_date` preserved when reopening to an open stage, automatic read-only `stage_change` activity creation.
- Pipeline `move` endpoint: cross-column moves and within-column reordering persist exact dense `position` values; half-up expected revenue rounding.
- Delete impact previews and exact cascade/unlink rules for Organizations (including stage `position` compaction), Contacts (unlinking deals, keeping dual-linked activities on deals), and Deals (keeping dual-linked activities on contacts).
- System `stage_change` activity edit/delete rejection (`400`) and unhandled `500` JSON error contract.
- Contact, Organization rolled-up, and global Activity timeline aggregation and filtering.
- Dashboard aggregation accuracy (12-month won series, 5-stage funnel snapshot, open pipeline value/expected revenue, overdue `< today` boundary, latest 10 recent activities).
- Global search grouped matching with SQL `LIKE` wildcard escaping.
- Seed idempotency / reset behavior and a 500-deal / 2,000-activity scale latency test.

### 8.2 Frontend Unit Tests (`Vitest`)

Run in `frontend/src/__tests__/`:
- Currency (`$`), half-up expected revenue, safe external URL, `datetime-local`, and overdue date (`< today` vs `== today` vs `null`) helpers.
- Theme state and persistence: defaults to light mode (ignoring `prefers-color-scheme`), toggles between light and dark modes, persists to `localStorage`, restores saved dark mode, and falls back safely to light mode on invalid or unavailable storage.
- Inline form validation and trimmed case-insensitive duplicate warnings for Organization name and Contact email.
- Deal form auto-probability update on stage change and Main Contact filtering/reset when Organization changes.
- Delete confirmation dialog rendering exact cascade/unlink counts and guarding against impact fetch failures.
- Keyboard shortcuts (`Esc`, `/` or `Cmd/Ctrl+K`) and API error banner rendering on network failure.

### 8.3 End-to-End Browser Tests (`e2e/` Playwright Test + Chrome)

Starts backend and frontend against an isolated temporary SQLite database (cleaned up by `e2e/global-teardown.ts`) and verifies:
- Initial load lands on Dashboard in light mode with seeded KPIs, line chart, bar chart, sales funnel, recent activity, and open follow-ups, with zero external font/CDN requests and zero browser console errors across all routes including `/activities`.
- Dark mode toggle in the left command rail footer switches between light and dark modes across sections, updates `data-theme` and computed dark-mode tokens (`#04232E` page, `#000000` panels), and remembers the selected mode after a full page reload.
- CRUD + search + sort + persistence across page reload for Organizations, Contacts (including status filter and optional org), and Deals (including optional contact and overdue highlight).
- Global search (including keyboard navigation) finds and navigates to Organizations, Contacts, and Deals.
- Cascade/unlink deletion confirmation and resulting state (deleting a Contact keeps its Deal unlinked; deleting an Organization cascades).
- Pipeline drag-and-drop across columns (updating stage, probability, close date, board/column totals, and logging read-only stage-change entry), column-bottom drops, reordering within a column persisting across reload, reopening `Won` deals, `Escape` drag-cancel rollback, drag-failure rollback, and adding a deal straight into a column.
- Logging, editing, and deleting activities with follow-ups on Contacts/Deals, seeing them on timelines (including deal activity on main contact's timeline, rolled-up organization timeline, and filtered global `/activities` page), and marking follow-ups done inline on the Dashboard.
- Empty states, inline validation (including unsafe website URLs), duplicate org/email warnings, and `npm run seed` reset.

### 8.4 Browser Walkthrough

Changes affecting UI screens or interactive flows should also be walked through by eye in Chrome at `>= 1280px` width in both light mode and dark mode to verify brand adherence (fonts, colors, rounded borderless `#FFFFFF` cards on `#F0F4F5` in light mode and `#000000` cards on `#04232E` with `#CDD8DB` ink and distinct `#073B4C` rail/emphasis tile in dark mode, readable contrast across charts/dialogs/messages, no single-edge borders, no gradient overuse, `$` formatting, plain English copy) and zero console or external network errors.
