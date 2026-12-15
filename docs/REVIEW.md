# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Correctness:** The code does what it's meant to. New PRs should reference tickets and/or provide descriptions highlighting the changes and those should be what the new code does.
- **Bugs:** the code does what it's meant to, including when something goes wrong (check error/fallback paths across component remounts, route navigation, and stale async responses).
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't. Also standard web-security practices are checked for.
- **Matches spec.md and plan.md:** the change does what those documents say, with nothing missing and nothing extra — check both directions (unused tokens/code claimed by `spec.md`, and implemented tokens, files, or behaviors omitted from `spec.md` or `plan.md`).
- **Undocumented code:** flag any code that `docs/spec.md` doesn't describe.
- **Standards:** the change follows the coding and testing guidelines in `docs/STANDARDS.md`, and tests would actually fail if the specific mechanism or constraint they claim to prove (e.g., pre-paint scripts, rollback, cancellation) were removed.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.