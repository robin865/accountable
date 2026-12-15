# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- **`docs/spec.md` (read this first)**: the authoritative specification of the whole product as it stands today
- `docs/changes/<branch name>/`: each change has its own folder with its `intent.md` and `plan.md`; read **only** the current change's folder and ignore folders for other changes
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: coding and testing guidelines to follow
- `docs/STATUS.md`: how to run the app and what's done so far
- `docs/REVIEW.md`: review policy applied before merging changes
- `docs/IMPROVE.md`: follow at Deploy, after the review fixes and before the merge

## Testing and Checks

- Run `npm run check` to run all quality gates: frontend formatting (Prettier), frontend linting (ESLint with TypeScript, React Hooks, accessibility, and max cyclomatic complexity 15), frontend type-checking (`tsc`), backend formatting and linting (`ruff format --check` and `ruff check` with `C901` max complexity 15), backend type-checking (`ty`), secret scanning (`gitleaks`), and the full `npm test` suite (requiring at least 80% unit test coverage for both backend and frontend). Exits non-zero if any check fails.
- Run `npm run check:quick` to run all of the above checks without the Playwright browser end-to-end tests.
- Run `npm run format` to auto-format both frontend (Prettier) and backend (`ruff format`).
- Run `npm test` to execute all backend unit tests (`pytest` with >=80% coverage), frontend unit tests (`Vitest` with >=80% coverage), and browser end-to-end tests (`Playwright`). It runs against isolated temporary databases (leaving local user data untouched) and exits non-zero if any suite fails.

## Before Review

- Sync `docs/spec.md` and the current `docs/changes/<branch name>/plan.md` against the actual diff: remove unused tokens or dead code you added, and document every new token, file, endpoint, or behavior.
- Every route mounts its own `<AppShell>`; verify cross-page state and error/fallback paths survive route navigation and component remounts (including when `localStorage` or API calls fail).

Update `docs/STATUS.md` when you finish a piece of work
