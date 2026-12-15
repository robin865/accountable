# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle in the footer of the left command rail, visible on every page across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice in browser `localStorage` (applied before first paint so reloads do not flash light mode, with no backend changes).
- Light mode looks exactly as it does today, apart from the toggle in the left command rail footer (top header bar stays unchanged).
- Colors stay in one place, as tokens, with no scattered overrides.
- Dark mode follows the brand guidelines strictly: `#04232E` page background, `#000000` panels and cards, and `#CDD8DB` Sea Mist ink, while keeping Midnight `#073B4C` distinct for the left command rail and the Dashboard's "Expected open revenue" emphasis KPI tile.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
