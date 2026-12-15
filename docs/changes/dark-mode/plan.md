# Plan: dark mode

## Files that change

### Frontend styles and tokens
- `frontend/src/styles/tokens.css` — Add the `[data-theme="dark"]` token block alongside `:root`, set `color-scheme: light` / `color-scheme: dark`, and define all semantic tokens in one place (page, surface, soft surface, elevated surface, tray and drag-over tray, neutral activity badges, hover tint, checkbox ring, chart grid/zero-bar, modal backdrop/shadows, fixed Midnight rail/emphasis and on-brand ink tokens, and lightened dark-mode text accents). Light-mode `:root` values stay unchanged.
- `frontend/src/styles/global.css` — Replace all remaining hardcoded hex/rgba values, decouple Midnight-only uses (`.command-rail`, `.bento-tile.emphasis`, `.rail-link.active`, `.btn-primary`, `.pill-primary`, `.pill-marigold`, `.done-btn.checked`, `.error-banner button`) from `--color-ink` so they stay readable in dark mode while keeping light mode pixel-identical, remove dead `.won-summary-chip` rules, and add styles for the theme toggle button in the left command rail footer.

### Theme initialization, state, and shell toggle
- `frontend/index.html` — Add a small inline `<script>` in `<head>` that reads `localStorage` (`accountable-theme`) inside `try/catch` and sets `data-theme="dark"` on `<html>` before first paint when dark mode is saved, preventing a light-mode flash on reload without consulting `prefers-color-scheme`.
- `frontend/src/hooks/useTheme.ts` *(new)* — Theme preference helpers and React hook (`light` default, `localStorage` persistence under `accountable-theme`, DOM `data-theme` synchronization, safe fallback when storage is unavailable or holds invalid values).
- `frontend/src/components/layout/AppShell.tsx` — Render the accessible theme toggle button (`Moon` / `Sun` Lucide icon, `Dark mode` / `Light mode` action label) in the left command rail footer above the workspace/date card so it appears on every page across all six sections while leaving the top header bar unchanged.

### Theme-aware charts and inline color references
- `frontend/src/components/dashboard/WonChartsRow.tsx` — Replace all hardcoded hex/rgba chart colors (gridlines, axis ticks, zero-value bar stubs, line/bar fills, dot fills, peak label, tooltip container and text styles) with CSS custom properties from `tokens.css`.
- `frontend/src/utils/format.ts` — Route `STAGE_COLORS` fills and on-brand text through `tokens.css` custom properties so no color hexes remain scattered outside `tokens.css`.
- `frontend/src/pages/DealsPage.tsx` and `frontend/src/components/pipeline/DealCard.tsx` — Switch overdue close-date inline text styling from `--color-alert` to `--color-alert-text` (identical `#EF476F` in light mode, high-contrast `#FF7A9A` in dark mode).

### Tests, documentation, and visual artifacts
- `frontend/src/__tests__/setup.ts` — Provide an in-memory `localStorage` fallback for Vitest environments where jsdom's storage shim is missing `getItem`/`setItem`.
- `frontend/src/__tests__/theme.test.tsx` *(new)* — Unit and component tests for `useTheme` and the `AppShell` toggle.
- `e2e/tests/dark-mode.spec.ts` *(new)* — End-to-end Playwright test covering default light mode, toggling dark mode across sections, computed dark tokens, reload persistence without flash, and toggling back to light mode.
- `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` *(new)* — Required light and dark screenshots of the Dashboard and Pipeline screens.
- `docs/STATUS.md` — Update completed work summary once verified.

No backend files change and no new dependencies are added.

---

## Order of work

### Phase 1: Single-source color tokens and CSS refactor
1. Expand `frontend/src/styles/tokens.css` with all light (`:root`) and dark (`[data-theme="dark"]`) tokens matching `docs/spec.md` §5.2, plus `color-scheme` declarations.
2. Audit and update `frontend/src/styles/global.css` to remove every hardcoded color/shadow/backdrop, switch fixed Midnight surfaces and on-brand dark text off `--color-ink` onto `--color-rail` / `--color-on-brand`, and wire neutral badges (`Note`, `Stage change`), links (`--color-info-text`), form errors (`--color-alert-text`), focused inputs (`--color-surface`), hover rows, pipeline trays, empty column states, and elevated overlays to tokens.
3. Update `frontend/src/utils/format.ts`, `frontend/src/pages/DealsPage.tsx`, and `frontend/src/components/pipeline/DealCard.tsx` so all colors reference `tokens.css`.

### Phase 2: Theme state, pre-paint initialization, and command-rail toggle
1. Add the synchronous pre-paint initialization script to `frontend/index.html`.
2. Implement `frontend/src/hooks/useTheme.ts` with safe `localStorage` read/write and `document.documentElement.dataset.theme` updates.
3. Add the theme toggle button to the left command rail footer in `frontend/src/components/layout/AppShell.tsx` and style it in `frontend/src/styles/global.css`.

### Phase 3: Charts, dialogs, and messages
1. Update `frontend/src/components/dashboard/WonChartsRow.tsx` so both Recharts charts (gridlines, axis ticks, dots, peak label, zero-value stubs, and tooltip background/text/shadow) use `tokens.css` custom properties.
2. Verify modals, delete confirmation dialogs, duplicate warning banners, API error banners, global search dropdown, and native date/datetime inputs inherit the active mode cleanly in both light and dark themes.

### Phase 4: Automated tests, screenshots, and full check
1. Add unit tests in `frontend/src/__tests__/theme.test.tsx` and end-to-end tests in `e2e/tests/dark-mode.spec.ts`.
2. Run `npm run check` and fix any formatting, lint, complexity, type, coverage, or test failures.
3. Walk through all six sections plus dialogs and banners in Chrome (`>= 1280px`) in both modes, capture and save the four required Dashboard and Pipeline screenshots in `docs/changes/dark-mode/`, and update `docs/STATUS.md`.

---

## Risks

1. **Inverted contrast on fixed Midnight surfaces and bright brand pills**: Today `.command-rail`, `.bento-tile.emphasis`, `.btn-primary`, `.rail-link.active`, and `.pill-primary` / `.pill-marigold` reuse `--color-ink`. When `--color-ink` changes to Sea Mist `#CDD8DB` in dark mode, missing any of these selectors would turn the rail light or make text unreadable on Sea Green/Marigold. Mitigation: introduce explicit `--color-rail` and `--color-on-brand` (`#073B4C`) tokens and audit every `--color-ink` reference in `global.css`.
2. **Light-mode visual regressions**: Adding new tokens or refactoring `global.css` could subtly alter light-mode shadows, hover states, or input focus backgrounds. Mitigation: keep every `:root` hex and rgba value identical to the existing stylesheet and visually verify light-mode screenshots alongside dark mode.
3. **Recharts SVG and tooltip CSS variable support**: Recharts sets default inline styles on tooltip labels/items and renders SVG attributes (`fill`, `stroke`) that can fall back to black text if not explicitly bound. Mitigation: set `contentStyle`, `labelStyle`, and `itemStyle` explicitly via CSS tokens and verify rendered SVG and tooltip contrast in Chrome during E2E and browser walkthrough.
4. **Pure `#000000` overlays blending into `#000000` panels**: Without outer borders, dropdowns, chart tooltips, modals, and dragged pipeline cards could merge visually with `#000000` panels behind them. Mitigation: use `--color-surface-elevated` (`#081419`), `--color-backdrop` (`rgba(2, 14, 19, 0.72)`), and `--shadow-overlay` for floating layers, and verify visually on Dashboard and Pipeline.
5. **Flash of light mode on dark reload or storage errors**: Relying solely on React `useEffect` would briefly paint `#F0F4F5` before switching to `#04232E`, and throwing `localStorage` calls (e.g., restricted environments) could break rendering. Mitigation: set `data-theme="dark"` synchronously in `frontend/index.html` inside `try/catch` and mirror the same guard in `useTheme.ts`.
6. **ESLint complexity and coverage gates**: `npm run check` enforces max cyclomatic complexity 15 and `>= 80%` unit test coverage. Mitigation: keep `useTheme.ts` and `WonChartsRow.tsx` helpers small and single-purpose, and cover all theme branches in `theme.test.tsx`.

---

## Proof

### Frontend unit tests (`Vitest` — `frontend/src/__tests__/theme.test.tsx`)
- Defaults to light mode on initial load when `localStorage` is empty, even if `window.matchMedia("(prefers-color-scheme: dark)")` matches.
- Restores dark mode immediately when `localStorage` contains `accountable-theme = "dark"` and applies `data-theme="dark"` to `document.documentElement`.
- Falls back safely to light mode when `localStorage` holds an unrecognized value or throws on access.
- Clicking the left command rail footer toggle in `AppShell` switches between light and dark modes, updates button label (`Dark mode` / `Light mode`), updates `document.documentElement.dataset.theme`, and writes the new value to `localStorage`.
- Existing unit tests (`shellAndShortcuts.test.tsx`, `dashboard.test.tsx`, `forms.test.tsx`, `deleteDialog.test.tsx`, `listPages.test.tsx`, `detailAndPipelinePages.test.tsx`, `format.test.ts`, `apiAndCommon.test.tsx`) continue to pass with `>= 80%` frontend coverage.

### End-to-end browser tests (`Playwright` — `e2e/tests/dark-mode.spec.ts`)
- Opens the app in a fresh browser context (including with browser `colorScheme: "dark"` emulated) and verifies light mode is active by default (`data-theme` not `"dark"`, computed body background `#F0F4F5` / `rgb(240, 244, 245)`).
- Verifies the theme toggle is visible in the left command rail footer on every section (`/`, `/organizations`, `/contacts`, `/deals`, `/pipeline`, `/activities`).
- Clicks the toggle to enable dark mode and verifies `data-theme="dark"`, computed dark-mode backgrounds (`#04232E` page, `#000000` panels, `#073B4C` left rail and Dashboard emphasis tile), chart/modal/dialog rendering, and zero console errors.
- Reloads the page (`page.reload()`) and verifies dark mode is remembered immediately (both `localStorage` and `data-theme="dark"` remain set after reload, with dark computed styles on Dashboard and Pipeline).
- Toggles back to light mode, reloads again, and verifies light mode is restored and remembered.

### Full quality gate and visual verification
- `npm run check` exits `0` (Prettier, ESLint, `tsc`, `ruff`, `ty`, `gitleaks`, `pytest`, `Vitest`, and `Playwright` all pass).
- Four visual walkthrough screenshots saved in `docs/changes/dark-mode/`:
  - `dashboard-light.png`
  - `dashboard-dark.png`
  - `pipeline-light.png`
  - `pipeline-dark.png`
