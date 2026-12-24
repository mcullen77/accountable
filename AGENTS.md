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

## Testing

Run `npm test` from this folder before you call a piece of work done, and fix any failures. It runs every unit test (pytest and Vitest), the frontend build and every end-to-end test (Playwright), and fails if any of them fail. It takes about two minutes and needs uv and Google Chrome.
