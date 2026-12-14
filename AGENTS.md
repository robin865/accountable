# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- **`docs/spec.md` (read this first)**: the authoritative specification of the whole product as it stands today
- `docs/changes/<branch name>/`: each change has its own folder with its `intent.md` and `plan.md`; read **only** the current change's folder and ignore folders for other changes
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: coding and testing guidelines to follow
- `docs/STATUS.md`: how to run the app and what's done so far
- `docs/REVIEW.md`: review policy applied before merging changes

## Testing

- Run `npm test` to execute all backend unit tests (`pytest`), frontend unit tests (`Vitest`), and browser end-to-end tests (`Playwright`). It runs against isolated temporary databases (leaving local user data untouched) and exits non-zero if any suite fails.

Update `docs/STATUS.md` when you finish a piece of work
