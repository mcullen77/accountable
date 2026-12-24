# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it stands today. Read this first
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Read this before writing or changing code
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: the policy each change is reviewed against
- `docs/changes/<branch name>/`: one folder for each change, named after its branch, with its `intent.md` (what the change is for) and `plan.md` (how it's built)

Only read the current change's folder, the one named after the current branch. The others are history, and may be out of date. If a change alters what the product does, update `docs/spec.md` as part of it

Update `docs/STATUS.md` when you finish a piece of work

## Checks

Run `npm run check` from this folder before you call a piece of work done, and fix any failures. It fails if any of these fail:

- Formatting: Prettier and ruff
- Lint: ESLint and ruff, with a cyclomatic complexity of at most 15 for each function
- Types: tsc and ty
- Secrets: gitleaks
- `npm test`: the unit tests (pytest and Vitest) with at least 80% coverage each, the frontend build and the end-to-end tests (Playwright)

It needs uv, gitleaks and Google Chrome. While you work, `npm run check:quick` runs the same without the end-to-end tests, and `npm run format` fixes the formatting.

A lefthook pre-commit hook formats the staged files, then runs lint, types and gitleaks. Don't skip it with `--no-verify`.

Fix the code, not the check: don't loosen a rule, turn one off for a line or lower the coverage without asking first.
