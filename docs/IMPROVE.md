# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected, and what the checks caught. Compare them against prior review findings in `docs/STATUS.md` and recent git history to see which mistakes have happened more than once.
2. For a mistake that has happened twice, add a short, concrete rule to `AGENTS.md` or `docs/REVIEW.md`, or suggest a change to `docs/STANDARDS.md` for the person to make. If a tool can catch it reliably, add it to the checks instead. Skip one-off mistakes so the harness stays concise.
3. Update or remove anything out of date across `AGENTS.md`, `docs/spec.md`, `docs/TECH_STACK.md`, `docs/REVIEW.md`, and `docs/STATUS.md`, and verify with `npm run check:quick` (or `npm run check` if checks changed).
4. Improve this file, so that the next round makes a better change. Keep this as the last step.
