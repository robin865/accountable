# Specification: Accountable MVP

This document specifies the functional requirements, data model, API contract, visual design system, and verification plan for the Accountable MVP. It implements `docs/intent.md` using the stack in `docs/TECH_STACK.md` and the Accountable brand guidelines.

---

## 1. Scope and Non-Goals

### In scope

- Single-user local sales CRM running on the user's computer with persistent SQLite storage.
- Six sections: **Dashboard**, **Organizations**, **Contacts**, **Deals**, **Pipeline**, and **Activities**.
- Four record types: **Organization**, **Contact**, **Deal**, and **Activity** (including read-only system stage-change entries).
- Top-bar global search plus per-table search, column sorting, and Contact status filtering.
- Full create, edit, and confirmed delete flows with exact cascade and unlink rules.
- Interactive six-column Pipeline board with drag-and-drop stage moves, within-column card ordering, and live board/column totals.
- Fully offline runtime (all fonts, icons, and assets bundled locally).
- Realistic sample data seeded automatically on first launch and resettable with one command.

### Out of scope (for later phases)

- Sign-in, user accounts, multi-user sharing, or actor attribution.
- Dark mode and phone/mobile layouts (MVP targets light mode on desktop viewports `>= 1280px`).
- AI features, email/calendar/phone integrations, currencies other than US dollars, reports beyond the dashboard, tags or custom fields, customizable pipeline stages, and data import/export.
- Cloud deployment (Supabase and Render are planned after MVP).

---

## 2. System Architecture and Project Layout

### Repository layout

```text
accountable/
├── package.json              # Root scripts (dev, test, seed) and npm workspace config
├── pyproject.toml            # Python 3.12 dependencies managed by uv
├── uv.lock
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app, startup DB init + auto-seed, routers
│   │   ├── config.py         # Settings (DATABASE_URL / ACCOUNTABLE_DB_PATH, CORS)
│   │   ├── db.py             # SQLAlchemy Core engine and connection lifecycle
│   │   ├── tables.py         # SQLAlchemy Core MetaData and Table definitions
│   │   ├── deps.py           # FastAPI dependencies (DB connection; future auth)
│   │   ├── seed.py           # Deterministic sample dataset generator + CLI entrypoint
│   │   ├── schemas.py        # Pydantic v2 request/response models
│   │   ├── services/         # Domain logic (deals, deletes, timelines, dashboard, search)
│   │   └── routers/          # FastAPI route handlers under /api
│   ├── data/                 # Local SQLite database file (gitignored)
│   └── tests/                # pytest backend unit and API tests
├── frontend/
│   ├── package.json          # Workspace package (React, Vite, TypeScript, Vitest)
│   ├── index.html
│   └── src/
│       ├── main.tsx          # Entry point + local @fontsource imports
│       ├── api/              # Base HTTP transport (client.ts) and CRM calls (crm.ts)
│       ├── components/       # Layout shell, modals, tables, charts, cards, badges
│       ├── pages/            # Dashboard, Organizations, Contacts, Deals, Pipeline, details
│       ├── hooks/            # Keyboard shortcuts, data fetching, duplicate checks
│       ├── styles/           # Brand CSS custom properties and global light-mode styles
│       └── __tests__/        # Vitest unit/component tests
├── e2e/
│   ├── playwright.config.ts  # Uses installed Chrome, starts app against isolated test DB
│   └── tests/                # End-to-end Playwright specs
└── docs/
    ├── intent.md
    ├── TECH_STACK.md
    ├── spec.md
    └── STATUS.md
```

### Library selections

Prefer mature, well-supported libraries over custom code:

- **Backend**: FastAPI, Uvicorn, SQLAlchemy 2.x Core (`Table`, `MetaData`, `select`, `insert`, `update`, `delete` with zero raw SQL), Pydantic v2, pytest, httpx.
- **Frontend**: React 19, TypeScript, Vite, React Router (`react-router-dom`), TanStack Table (`@tanstack/react-table`) for sortable/searchable tables, Recharts (`recharts`) for dashboard charts, `@dnd-kit/core` and `@dnd-kit/sortable` for pipeline drag-and-drop, Lucide React (`lucide-react`) for bundled SVG icons.
- **Offline typography**: `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, and `@fontsource/jetbrains-mono` bundled directly by Vite so no runtime network requests are ever made.
- **Root scripts**: `concurrently` (cross-platform) to run backend and frontend together via `npm run dev`.

### Local runtime and database isolation

- Backend serves JSON API at `http://127.0.0.1:8001/api` by default (overridable via `API_PORT`).
- Frontend Vite dev server runs at `http://localhost:5173` (loopback `127.0.0.1` by default, opt-in LAN via `VITE_HOST`) and proxies `/api` requests to the backend.
- Database connection is controlled by `DATABASE_URL` (supporting future Supabase Postgres), falling back to local SQLite via `ACCOUNTABLE_DB_PATH` (default `backend/data/accountable.db`).
- On SQLite engines, `PRAGMA foreign_keys = ON` is enabled via a SQLAlchemy Core engine connect event (no raw SQL queries in application logic; foreign key enforcement and transaction integrity are handled cleanly in the service layer).
- All backend tests (`pytest`) and browser tests (`e2e/`) unset `DATABASE_URL` and point `ACCOUNTABLE_DB_PATH` to a dedicated temporary database file so running `npm test` never alters the user's data.

### Root npm scripts (Mac, Linux, Windows)

- `npm run dev`: Runs `scripts/run-dev.mjs` to start FastAPI (`uv run uvicorn backend.app.main:app --reload --host 127.0.0.1 --port ${API_PORT:-8001}`) and Vite (`npm --workspace frontend run dev`) together.
- `npm run seed`: Resets the configured SQLite database to the sample dataset (`uv run python -m backend.app.seed --reset`).
- `npm test`: Runs `scripts/run-tests.mjs` to execute backend `pytest`, frontend `vitest run`, and Playwright E2E tests sequentially and exit non-zero if any suite fails.

---

## 3. Data Model and Business Rules

All tables are defined with SQLAlchemy Core (`MetaData` and `Table`). Timestamps are stored as ISO-8601 UTC strings (`YYYY-MM-DDTHH:MM:SSZ`), and calendar dates (`close_date`, `follow_up_date`) are stored as ISO date strings (`YYYY-MM-DD`).

### 3.1 Tables

#### `organizations`

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | Integer | PK, autoincrement | |
| `name` | String(200) | NOT NULL | Required; trimmed on save. Duplicates allowed with warning. |
| `website` | String(500) | Nullable | Optional |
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
| `status` | String(20) | NOT NULL, default `'lead'` | One of `'lead'`, `'qualified'`, `'customer'` |
| `created_at` | String(32) | NOT NULL | ISO-8601 UTC |
| `updated_at` | String(32) | NOT NULL | ISO-8601 UTC |

Index on `organization_id` and `status`.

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
| `close_date` | String(10) | Nullable | Expected or actual close date (`YYYY-MM-DD`) |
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
| `occurred_at` | String(32) | NOT NULL | Defaults to current UTC timestamp |
| `follow_up_date` | String(10) | Nullable | Optional (`YYYY-MM-DD`); never set on system entries |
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

- **Expected revenue** for a deal is `round(value * probability / 100)`.
- **Open pipeline value** is the sum of `value` across deals in `New`, `Qualified`, `Proposal`, and `Negotiation`.
- **Open expected revenue** is the sum of `round(value * probability / 100)` across those same four open stages.

#### Stage changes, probability, and close date

- When creating a deal, if `probability` is omitted it defaults to the stage's default probability.
- When moving a deal to a different stage via pipeline drag-and-drop (`POST /api/deals/{id}/move`):
  1. `probability` is updated to the new stage's default probability.
  2. If the new stage is `Won` or `Lost`, `close_date` is set to today (`YYYY-MM-DD`).
  3. If moving from `Won` or `Lost` back to an open stage, `close_date` is kept intact and remains editable.
  4. A read-only system activity is created automatically: `type = 'stage_change'`, `is_system = True`, `deal_id = deal.id`, `contact_id = None`, `description = "Moved from <old_stage> to <new_stage>"`, `occurred_at = now`.
- When editing a deal (`PATCH /api/deals/{id}`):
  - If `stage` does not change, any manually entered `probability` is preserved.
  - If `stage` changes, the UI immediately updates the form's probability field to the new stage's default (and sets close date to today when switching to `Won` or `Lost`), while allowing the user to adjust before saving. On the server, if `stage` changes and `probability` is not explicitly provided, it resets to the new stage default; if moving to `Won` or `Lost` and `close_date` was not explicitly edited, it sets `close_date` to today; and a read-only `stage_change` activity is always created.
- Moving a deal within its own column only updates `position` values and does not change `probability`, `close_date`, or log a stage-change entry.

#### Deal organization and main contact consistency

- On create or update of a deal, if `contact_id` is provided, the backend verifies that the contact exists and belongs to `organization_id` (otherwise returns `400`).
- In the Deal form, the Main Contact select lists only contacts whose `organization_id` matches the selected organization (plus a blank option). Changing the selected organization clears the Main Contact field.

#### Pipeline card ordering

- Each stage column maintains dense 0-based `position` values (`0, 1, 2, ...`).
- Creating a deal appends it at the end of its stage column (`max(position) + 1`, or `0` if empty).
- `POST /api/deals/{id}/move` accepts `{ "stage": "...", "position": <int> }`, clamps `position` to `[0, len(target_column)]`, removes the deal from its old column (closing the gap if changing stages), inserts it at `position` in the target column, and re-writes dense `position` integers inside one transaction.

#### Timelines

- **Deal timeline**: all activities where `deal_id == deal.id`, ordered by `occurred_at DESC, id DESC`.
- **Contact timeline**: all activities where `contact_id == contact.id` OR `deal_id IN (SELECT id FROM deals WHERE contact_id == contact.id)`, deduplicated by `activity.id`, ordered by `occurred_at DESC, id DESC`.
  - Because `stage_change` entries have `deal_id = deal.id` and `contact_id = None`, they automatically appear on the deal's timeline and on its current main contact's timeline without duplication.
- **Organization timeline**: all activities where `contact_id IN (SELECT id FROM contacts WHERE organization_id == org.id)` OR `deal_id IN (SELECT id FROM deals WHERE organization_id == org.id)`, deduplicated by `activity.id`, ordered by `occurred_at DESC, id DESC`.
- **Global Activities log**: all activities across the entire database, ordered by `occurred_at DESC, id DESC`, filterable by type (`note` / `call` / `email` / `stage_change`), `organization_id`, `contact_id`, `deal_id`, follow-up status (`open` / `overdue` / `done`), and text search (`q` across description, contact name, deal name, and organization name).
- **Dashboard recent activity**: latest 10 activities across the entire database (both user-logged and `stage_change`), ordered by `occurred_at DESC, id DESC`, enriched with linked contact name, deal name, and organization context, with a `View all` link to `/activities`.

#### Overdue boundary

- `today` is the local calendar date (`YYYY-MM-DD`). The frontend passes local date or both client and local backend agree on local system date.
- An open deal (`stage` in `New`, `Qualified`, `Proposal`, `Negotiation`) is **overdue** if and only if `close_date IS NOT NULL AND close_date < today`. Deals with no close date, or deals due today (`close_date == today`), are not overdue.
- An open follow-up (`follow_up_date IS NOT NULL AND is_done == False`) is:
  - **Overdue** when `follow_up_date < today`
  - **Due today** (upcoming) when `follow_up_date == today`
  - **Upcoming** when `follow_up_date > today`

#### Cascade and unlink deletion rules

All deletions execute inside a single database transaction:

1. **Delete Organization (`id`)**:
   - Find all contacts with `organization_id == id` and all deals with `organization_id == id`.
   - Delete all activities where `contact_id IN (org_contact_ids)` OR `deal_id IN (org_deal_ids)`.
   - Delete those deals, then those contacts, then the organization.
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

#### Duplicate detection

- **Organization name**: trimmed, case-insensitive exact match against existing organizations (excluding self when editing).
- **Contact email**: when non-empty, trimmed, case-insensitive exact match against existing contacts (excluding self when editing).
- Duplicates are **allowed**; the UI displays an inline Marigold warning banner naming the matching record(s) without blocking submission.

---

## 4. REST API Specification

Base path: `/api`. All request and response bodies are UTF-8 JSON. Validation errors return `422`, business rule errors return `400`, missing resources return `404`, and server errors return `500` with `{ "detail": "<message>" }`.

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
  - Trimmed case-insensitive substring match returning grouped results (up to 8 per group):
    - `organizations`: matches `name` or `industry`
    - `contacts`: matches `name`, `email`, or `job_title`
    - `deals`: matches `name`
  - Empty `q` returns empty arrays.

### 4.2 Organizations

- `GET /api/organizations` — returns list with computed `contact_count`, `deal_count`, `open_deal_count`, and `open_deal_value`.
- `POST /api/organizations` — creates organization (`201`). Validates non-empty `name`.
- `GET /api/organizations/{id}` — returns organization plus `contacts` list, `deals` list, and rolled-up deduplicated `timeline` across all of the organization's contacts and deals.
- `PATCH /api/organizations/{id}` — updates fields (`200`).
- `GET /api/organizations/{id}/delete-impact` — returns `{ "contacts_to_delete": N, "deals_to_delete": N, "activities_to_delete": N }`.
- `DELETE /api/organizations/{id}` — cascade-deletes (`204`).

### 4.3 Contacts

- `GET /api/contacts` — optional query filters `?status=lead|qualified|customer` and `?organization_id=<id>`. Includes `organization_name` and `deal_count`.
- `POST /api/contacts` — creates contact (`201`). Validates non-empty `name` and valid `status`.
- `GET /api/contacts/{id}` — returns contact, `organization` summary (or `null`), `deals` where `deal.contact_id == id`, and combined `timeline`.
- `PATCH /api/contacts/{id}` — updates contact (`200`). If `organization_id` changes, unlink `contact_id = NULL` on any deal where `deal.contact_id == id` and `deal.organization_id != new_organization_id` so the Deal -> Organization -> Main Contact invariant always holds.
- `GET /api/contacts/{id}/delete-impact` — returns `{ "deals_to_unlink": N, "activities_to_delete": N, "activities_to_unlink": N }`.
- `DELETE /api/contacts/{id}` — executes contact unlink/delete rules (`204`).

### 4.4 Deals

- `GET /api/deals` — returns all deals ordered by `stage`, `position ASC`, enriched with `organization_name`, `contact_name`, `expected_revenue`, and `is_overdue`.
- `POST /api/deals` — creates deal (`201`). Validates `name`, `organization_id`, `stage`, `value >= 0`, `0 <= probability <= 100`, and contact-belongs-to-organization when `contact_id` is set.
- `GET /api/deals/{id}` — returns deal details, `organization` summary, `contact` summary (or `null`), and `timeline`.
- `PATCH /api/deals/{id}` — updates deal (`200`); applies stage-change rules and appends a read-only `stage_change` activity when `stage` changes.
- `POST /api/deals/{id}/move` — body `{ "stage": "<Stage>", "position": <int> }`. Atomically reorders cards, applies stage-change probability/close-date/audit rules when stage changes, and returns the updated deal plus updated board column summaries (`200`).
- `GET /api/deals/{id}/delete-impact` — returns `{ "activities_to_delete": N, "activities_to_unlink": N }`.
- `DELETE /api/deals/{id}` — executes deal unlink/delete rules (`204`).

### 4.5 Activities

- `GET /api/activities` — returns enriched activities ordered newest first (`occurred_at DESC, id DESC`), each including linked `contact_name`, `deal_name`, `organization_id`, and `organization_name`. Supports optional query filters: `?type=note|call|email|stage_change`, `?organization_id=<id>`, `?contact_id=<id>`, `?deal_id=<id>`, `?follow_up=all|open|overdue|done`, and `?q=<search>`.
- `POST /api/activities` — creates a user activity (`type` in `'note' | 'call' | 'email'`). Validates non-empty `description` and at least one of `contact_id` or `deal_id` (`201`).
- `PATCH /api/activities/{id}` — edits user activity fields including toggling `is_done`, updating `follow_up_date`, `type`, `description`, `occurred_at`, or links (`200`). Rejects `is_system == True` with `400`.
- `DELETE /api/activities/{id}` — deletes user activity (`204`). Rejects `is_system == True` with `400`.

---

## 5. Brand and Visual Design System

The MVP uses **light mode only** and adheres strictly to the Accountable brand guidelines.

### 5.1 Typography (locally bundled, offline)

| Role | Font family | Usage |
| --- | --- | --- |
| Headings and body | `Instrument Sans` | Page titles, navigation, section headings, table text, buttons, form inputs, labels |
| Accent | `Instrument Serif` | Subtle brand tagline in the sidebar header or empty-state accent copy |
| Numbers, code, and identifiers | `JetBrains Mono` | All currency amounts (`$45,000`), probabilities (`75%`), KPI figures, chart axes/tooltips, dates, and counts |

Use `tabular-nums` on `JetBrains Mono` numerical columns so currency values and percentages align cleanly in tables, KPI cards, and pipeline column headers.

### 5.2 Color Tokens

| Token | Hex | On-color text | Usage |
| --- | --- | --- | --- |
| `--color-page` | `#F0F4F5` | `#073B4C` | Application page background |
| `--color-surface` | `#FFFFFF` | `#073B4C` | Panels, cards, tables, modals, sidebar |
| `--color-ink` | `#073B4C` | — | Primary Midnight ink on light backgrounds |
| `--color-ink-muted` | `#4A6B76` | — | Secondary labels, captions, table headings (derived from Midnight) |
| `--color-primary` | `#06D6A0` | `#073B4C` | Primary action buttons, active states, 1st chart/stage series (Sea Green) |
| `--color-primary-text` | `#048A67` | — | Darkened Sea Green for small readable text/links on light backgrounds |
| `--color-secondary` | `#FFC145` | `#073B4C` | 2nd chart/stage series, due-today badges, duplicate warnings (Marigold) |
| `--color-secondary-text` | `#9A6B00` | — | Darkened Marigold for small readable text on light backgrounds |
| `--color-tertiary` | `#F78C6B` | `#073B4C` | 3rd chart/stage series (Coral) |
| `--color-tertiary-text` | `#B84A27` | — | Darkened Coral for small readable text on light backgrounds |
| `--color-info` | `#118AB2` | `#FFFFFF` | Informational badges, 4th chart/stage series, active links (Cerulean) |
| `--color-alert` | `#EF476F` | `#FFFFFF` | Overdue indicators, destructive confirmations, error banners, Lost stage, 5th series (Raspberry) |
| `--color-ink-dark-bg` | `#CDD8DB` | — | Sea Mist ink on dark Midnight surfaces (left command rail, Midnight KPI emphasis tile, and future dark mode) |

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
  - `Note`: Soft Sea Mist tint `#E4ECEE` with Midnight `#073B4C` text
  - `Call`: Sea Green `#06D6A0` with Midnight `#073B4C` text
  - `Email`: Cerulean `#118AB2` with White `#FFFFFF` text
  - `Stage change`: Soft neutral `#EDF2F4` with muted Midnight text and lock/audit icon

### 5.4 Surfaces and Visual Rules

- **Rounded panels with no outline**: Cards, modals, tables, and pipeline columns use `#FFFFFF` backgrounds on `#F0F4F5` with `12px`–`16px` border radius and **no outer border**. Use subtle elevation (`0 2px 8px rgba(7, 59, 76, 0.05)`) only where separation helps (e.g., dropdowns, modals, dragged cards).
- **No single-edge borders**: Never place accent borders on one edge of a card (no left-edge color strips on KPI cards or pipeline cards) and no single-line hairline border across the top of the page.
- **No gradient overuse**: Use clean flat solid colors across surfaces, charts, badges, and buttons.
- **Copy and tone**: Plain business English, short labels, no jargon, no exclamation marks. Every monetary figure displays its currency symbol (`$0`, `$48,500`, `$1,240,000`).

---

## 6. Screen-by-Screen UI and Interaction Design

Visual layout and surface hierarchy follow **Mockup 4** (`docs/mockups/04-command-horizon-dashboard.html`, `docs/mockups/04-command-horizon-pipeline.html`, and `docs/mockups/04-command-horizon-activities.html`).

### 6.1 Application Shell and Global Search

- **Viewport target**: Modern desktop browsers (Chrome primary) at `>= 1280px` width.
- **Midnight left command rail** (`212px` fixed width, full-height Midnight `#073B4C` rail with Sea Mist `#CDD8DB` ink, no edge borders):
  - Brand mark (Sea Green `#06D6A0` square dot + `Accountable` in Instrument Sans bold white + quiet Instrument Serif italic subtitle such as `Daily sales desk`).
  - Six navigation items with icons: `Dashboard`, `Organizations`, `Contacts`, `Deals`, `Pipeline`, `Activities`. Active item uses a rounded Sea Green `#06D6A0` pill with Midnight `#073B4C` text; hover uses subtle white tint.
  - Compact workspace/date footer card at the bottom of the rail.
- **Page header bar** (sits directly on `#F0F4F5` canvas, no top or bottom hairline border):
  - Current section heading and quiet Instrument Serif italic subtitle on the left.
  - **Global search input** and primary action button(s) on the right (rounded white input, placeholder `Search orgs, contacts, deals`, shortcut hint `/` or `Ctrl K` / `Cmd K`).
  - Typing queries `GET /api/search?q=...` (debounced ~150ms) and opens a rounded white dropdown with grouped results under `Organizations`, `Contacts`, and `Deals`. Clicking a result (or pressing Arrow keys + Enter) navigates straight to its detail page (`/organizations/:id`, `/contacts/:id`, `/deals/:id`). Shows `No matching records` when empty.
- **Global API error banner**: If a request fails because the backend is unreachable or returns an error, display a clear Raspberry alert banner with a `Retry` button rather than failing silently.

### 6.2 Dashboard (`/`)

Landing page following `04-command-horizon-dashboard.html`:

1. **Top Showcase Row** (`1.25fr : 1fr` asymmetric grid):
   - **Sales Funnel by Stage** (left rounded white panel): Centered geometric 5-stage horizontal funnel across `New`, `Qualified`, `Proposal`, `Negotiation`, and `Won` in the brand stage palette, showing deal count on the left, proportional rounded stage bar with `$` total in the center, and expected `$` revenue on the right (all figures in `JetBrains Mono`). Clicking a stage navigates to `/pipeline`.
   - **2×2 KPI Bento Grid** (right four rounded tiles, large `JetBrains Mono` figures):
     - **Expected open revenue** (Midnight `#073B4C` emphasis tile with Sea Green `#06D6A0` headline figure and Sea Mist `#CDD8DB` subtext): total weighted `$` value across open deals (`value * probability`).
     - **Open pipeline value**: total `$` value of open deals plus Raspberry pill when overdue open deals exist.
     - **Won revenue (12 months)**: total `$` won and count of deals won over the last 12 months.
     - **Open follow-ups**: total open follow-ups, with a Raspberry `N overdue` pill whenever `overdue_follow_ups > 0` and due-today count.
2. **Equal 6:6 Trend Charts Row** (2-column grid of rounded white cards):
   - **Monthly revenue won (Line Chart)**: Recharts `LineChart` over the last 12 months in Sea Green (`#06D6A0` stroke, darkened `#048A67` peak callout/tooltip text, `$` formatted Y-axis and tooltips in `JetBrains Mono`).
   - **Deals won by month (Bar Chart)**: Recharts `BarChart` over the last 12 months in Marigold (`#FFC145` rounded-top bars, integer deal counts in `JetBrains Mono`).
3. **Bottom 7:5 Operational Row**:
   - **Open follow-ups** (left, 7 cols): Tabular list of all open follow-ups sorted overdue first, then due today, then upcoming. Each row has an inline checkbox/`Mark done` control, description, clickable link to the contact or deal, and due date badge (Raspberry pill for `< today`, Marigold `Due today` pill for `== today`, plain date for future). Marking done calls `PATCH /api/activities/{id}` with `{ "is_done": true }` and immediately updates the list and KPI count. Shows a clean empty state when no follow-ups remain.
   - **Recent activity** (right, 5 cols): Latest 10 entries (logged activities and automatic stage changes), newest first, with type pill, description, timestamp, link to the related contact or deal, and a `View all` link to `/activities`.

### 6.3 Organizations (`/organizations` and `/organizations/:id`)

- **List page**:
  - Toolbar: search input (matches name, industry, website) and primary `Add Organization` button.
  - TanStack Table with sortable columns: `Name` (links to `/organizations/:id`), `Industry`, `Website`, `Contacts`, `Open Deals` (count + `$` value), and row `Edit` / `Delete` icon buttons.
  - Empty states for zero organizations and zero search matches.
- **Detail page (`/organizations/:id`)** (following `04-command-horizon-organization-detail.html`):
  - Header with organization name, website (external link if valid), industry, notes, and `Edit` / `Delete` buttons.
  - **Contacts panel**: list/table of linked contacts with status badges and `+ Add Contact` button (opens Contact modal with `organization_id` pre-selected).
  - **Deals panel**: list/table of linked deals with stage badges, `$` values, close dates, overdue indicators, and `+ Add Deal` button (opens Deal modal with `organization_id` pre-selected).
  - **Activity Timeline panel**: rolled-up, deduplicated timeline newest first combining all activities linked to any of the organization's contacts or deals (including read-only stage changes), with a `Log activity` button scoped to this organization's contacts and deals plus inline `Edit`, `Delete`, and follow-up `Mark done` controls on user activities.

### 6.4 Contacts (`/contacts` and `/contacts/:id`)

- **List page**:
  - Toolbar: search input (matches name, email, phone, job title, organization), status filter segmented control (`All`, `Lead`, `Qualified`, `Customer`), and `Add Contact` button.
  - TanStack Table with sortable columns: `Name` (links to `/contacts/:id`), `Status` badge, `Organization` (links to org or `—` when blank), `Job Title`, `Email`, `Phone`, and row `Edit` / `Delete` actions.
- **Detail page (`/contacts/:id`)**:
  - Header with contact name, status badge, job title, email, phone, linked organization (if any), and `Edit` / `Delete` buttons.
  - **Deals panel**: deals where this contact is the main contact, showing stage, `$` value, probability, close date, and overdue indicator.
  - **Activity Timeline panel**:
    - Inline `Log Activity` button/form (type: Note / Call / Email, description, occurred-at defaulting to now, optional deal selector from this contact's deals, optional follow-up date).
    - Timeline list sorted newest first (`occurred_at DESC`), showing both activities linked directly to this contact and activities (including read-only stage changes) on deals where they are the main contact.
    - User activities show `Edit`, `Delete`, and (when a follow-up date is present) an inline `Mark done` toggle. System stage-change entries display a `Stage change` pill with no edit or delete controls.

### 6.5 Deals (`/deals` and `/deals/:id`)

- **List page**:
  - Toolbar: search input (matches deal name, organization, main contact, stage) and `Add Deal` button.
  - TanStack Table with sortable columns: `Name` (links to `/deals/:id`), `Organization`, `Main Contact` (`—` when blank), `Stage` badge, `Value` (`$...`), `Probability` (`...%`), `Expected Revenue` (`$...`), `Close Date` (open deals with `close_date < today` display a Raspberry `Overdue` pill alongside the date), and row `Edit` / `Delete` actions.
- **Detail page (`/deals/:id`)**:
  - Header with deal name, stage badge, overdue badge (if open and `< today`), `Edit` / `Delete` buttons.
  - Key metrics strip: `Value` (`$...`), `Probability` (`...%`), `Expected Revenue` (`$...`), `Close Date`, `Organization` (link), `Main Contact` (link or `None`).
  - **Activity Timeline panel**:
    - `Log Activity` form pre-linked to this deal (and optionally also linking to the deal's main contact if present).
    - Timeline newest first with user activities (editable, deletable, follow-up completable) and read-only stage-change entries.

### 6.6 Pipeline (`/pipeline`)

Board layout following `04-command-horizon-pipeline.html`:

- **Unified Open Pipeline Stage-Mix Meter panel** (rounded white panel above the board):
  - Displays live **Open pipeline** (`$...`), **Expected revenue** (`$...` in darkened Sea Green), and **Open deals** count in `JetBrains Mono`, alongside a stage percentage legend and a single full-width proportional color bar across the four open stages (`New`, `Qualified`, `Proposal`, `Negotiation`), recalculating immediately on every card move, create, edit, or delete.
- **Six-column Kanban board** (`New`, `Qualified`, `Proposal`, `Negotiation`, `Won`, `Lost`):
  - Designed to display all six columns cleanly at `>= 1280px` desktop widths inside recessed `#E6EEF0` rounded trays.
  - **Column header card** (rounded white card at top of each tray): Stage color swatch, stage name, deal count, `+` button to add a new deal pre-set to that stage, column total value (`$...`), and column expected revenue (`$...`).
  - **Compact deal cards**: Rounded white cards (no outline, no side border) showing:
    - Prominent Raspberry `Overdue` pill at top on open deals where `close_date < today`
    - Deal name (clickable link to `/deals/:id`) top-left and `$` value top-right in `JetBrains Mono`
    - Organization name
    - Close date (highlighted in Raspberry when overdue, or `No close date`) and probability tag (`...%`, highlighted in soft Marigold when manually customized)
  - **Empty column state**: Shows a quiet drop zone cue when a column has zero deals.
  - **Drag-and-drop (`@dnd-kit`)**:
    - Drag any card across columns to change its stage, or up/down inside its own column to drop it at any exact slot.
    - Drop indicator clearly shows target position; dragging renders a clean elevated `DragOverlay`.
    - On drop: optimistic UI update updates card order, stage, probability (to new stage default if stage changed), close date (to today if moved to `Won`/`Lost`), and board/column totals + stage-mix meter immediately; calls `POST /api/deals/{id}/move`; reconciles with server response or rolls back and shows an error banner on failure.

### 6.7 Modals, Forms, Validation, and Keyboard Ergonomics

- **Create / Edit modals** for Organization, Contact, Deal, and Activity:
  - Inline validation messages below required or invalid fields (e.g., blank name, negative or non-integer deal value, probability outside `0–100`, activity with neither contact nor deal).
  - Real-time trimmed, case-insensitive duplicate warnings (Marigold banner) on Organization `name` and Contact `email` that warn without preventing save.
  - Deal form auto-populates `probability` from the selected stage's default when `stage` changes (and sets `close_date` to today when switching to `Won` or `Lost`), while keeping user overrides when stage does not change.
- **Delete confirmation dialog**:
  - Fetches `GET /api/{resource}/{id}/delete-impact` before confirming.
  - Explicitly lists exact counts in plain business English, for example:
    - Organization: `Deleting Acme Corp will also delete 3 contacts, 4 deals, and 9 activities.`
    - Contact: `Deleting Jane Doe will unlink 2 deals (the deals will be kept), delete 3 contact-only activities, and keep 1 shared activity on its deal.`
    - Deal: `Deleting Annual License will delete 4 deal-only activities and keep 1 shared activity on its contact.`
  - Raspberry `Delete` confirm button and neutral `Cancel` button.
- **Keyboard ergonomics**:
  - `Esc` closes any open modal, delete confirmation dialog, or global search dropdown.
  - `Enter` submits active single-line forms (while allowing newlines inside `<textarea>` notes/descriptions).
  - `/` (when not typing in an input/textarea/select) or `Cmd+K` / `Ctrl+K` focuses the top-bar global search input.

### 6.8 Activities (`/activities`)

Global chronological activity log following `04-command-horizon-activities.html`:

- Header with `Activities` heading, Instrument Serif subtitle, global search, and primary `Log activity` button.
- Filter toolbar inside the rounded white panel:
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

## 8. Verification Plan

### 8.1 Backend Unit and API Tests (`pytest`)

Run against a temporary SQLite file via `ACCOUNTABLE_DB_PATH`:
- CRUD validation for Organizations, Contacts, Deals, and Activities (required fields, whole-dollar `value >= 0`, `probability` `0–100`, activity link requirement, deal contact-organization match).
- Stage transition behavior: probability auto-update on stage move, manual probability retained on non-stage edits, `close_date` auto-set on `Won`/`Lost`, `close_date` preserved when reopening to an open stage, automatic read-only `stage_change` activity creation.
- Pipeline `move` endpoint: cross-column moves and within-column reordering persist exact dense `position` values.
- Delete impact previews and exact cascade/unlink rules for Organizations, Contacts (unlinking deals, keeping dual-linked activities on deals), and Deals (keeping dual-linked activities on contacts).
- System `stage_change` activity edit/delete rejection (`400`).
- Contact timeline aggregation (direct + main-contact deal activities, deduplicated, newest first).
- Dashboard aggregation accuracy (12-month won series, 5-stage funnel snapshot, open pipeline value/expected revenue, overdue `< today` boundary, latest 10 recent activities).
- Global search grouped matching across orgs, contacts, and deals.
- Seed idempotency / reset behavior.

### 8.2 Frontend Unit Tests (`Vitest`)

- Currency (`$`) and overdue date (`< today` vs `== today` vs `null`) helpers.
- Inline form validation and trimmed case-insensitive duplicate warnings for Organization name and Contact email.
- Deal form auto-probability update on stage change and Main Contact filtering/reset when Organization changes.
- Delete confirmation dialog rendering exact cascade/unlink counts.
- Keyboard shortcuts (`Esc`, `/` or `Cmd/Ctrl+K`) and API error banner rendering on network failure.

### 8.3 End-to-End Browser Tests (`e2e/` Playwright Test + Chrome)

Starts backend and frontend against an isolated test database and verifies:
- Initial load lands on Dashboard with seeded KPIs, line chart, bar chart, sales funnel, recent activity, and open follow-ups, with zero external font/CDN requests and zero browser console errors.
- CRUD + search + sort + persistence across page reload for Organizations, Contacts (including status filter and optional org), and Deals (including optional contact and overdue highlight).
- Global search finds and navigates to Organizations, Contacts, and Deals.
- Cascade/unlink deletion confirmation and resulting state (deleting a Contact keeps its Deal unlinked; deleting an Organization cascades).
- Pipeline drag-and-drop across columns (updating stage, probability, close date, board/column totals, and logging read-only stage-change entry) and reordering within a column persisting across reload; adding a deal straight into a column.
- Logging an activity with a follow-up on a Contact/Deal, seeing it on timelines (including deal activity on main contact's timeline), and marking the follow-up done inline on the Dashboard.
- Empty states, inline validation, duplicate warnings, and `npm run seed` reset.

### 8.4 Manual Browser Walkthrough (Success Criterion 9)

Before marking the MVP complete, walk through every screen and user flow by eye in Chrome at `>= 1280px` width, verifying brand adherence (fonts, colors, rounded borderless white cards on `#F0F4F5`, no single-edge borders, no gradient overuse, `$` formatting, plain English copy) and zero console/network errors.

---

## 9. Traceability to `docs/intent.md`

| Success Criterion | Covered in Spec |
| --- | --- |
| 1. One-command start, lands on Dashboard with sample data, offline | Sections 2, 5.1, 6.2, 7 |
| 2. CRUD, per-table + global search, sort, persistence, cascade/unlink delete dialog, seed reset | Sections 2, 3.2, 4, 6.1, 6.3–6.5, 6.7 |
| 3. Contact status filter, optional links, filtered deal contact, org quick-add, linked record views | Sections 3.2, 4.2–4.4, 6.3–6.5 |
| 4. 6-column Pipeline drag/reorder persistence, defaults, close date rules, live totals, quick-add, overdue | Sections 3.2, 4.4, 6.6 |
| 5. Contact/deal timelines newest first, deal activities on contact timeline, read-only stage changes, inline Dashboard follow-ups | Sections 3.2, 4.1, 4.5, 6.2, 6.4–6.5 |
| 6. Accurate Dashboard KPIs, 12-month won charts, 5-stage funnel, latest 10 recent activity | Sections 4.1, 6.2 |
| 7. Empty states, inline validation, duplicate warnings, keyboard ergonomics, API error feedback | Sections 3.2, 6.1, 6.7 |
| 8. Brand compliance at desktop `>= 1280px` with line chart, bar chart, and pipeline visual | Sections 5, 6.2, 6.6 |
| 9. Real browser end-to-end walkthrough with zero console errors | Section 8.3, 8.4 |
