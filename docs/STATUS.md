The MVP is built. `docs/spec.md` describes the product as it stands, and `docs/changes/mvp/` has the MVP's intent and plan. It is waiting for the product owner's sign-off, including on how it looks.

## Running it

You need [Node](https://nodejs.org) 24 or later and [uv](https://docs.astral.sh/uv/getting-started/installation/). Then, from this folder:

| Command | What it does |
|---|---|
| `npm run dev` | Installs what's missing, starts the app at http://localhost:5173, and stops it on Ctrl+C. The first start takes a minute or two and needs the internet; later ones don't. |
| `npm run seed` | Puts the sample data back. It asks first and saves a backup in `data/backups/`. Add `-- --yes` to skip the question. |
| `npm run check` | Checks the formatting, lint, types and secrets, then runs `npm test`. This also needs Google Chrome and [gitleaks](https://github.com/gitleaks/gitleaks#installing). |
| `npm run check:quick` | The same, without the end-to-end tests, so it doesn't need Chrome. |
| `npm run format` | Fixes the formatting. |
| `npm test` | Runs every test, and fails if any test fails, a `test.only` is left in or unit test coverage is under 80%. This also needs Google Chrome. |

While the app is running, http://localhost:5173/api/docs lists every API request and lets you try them. They change your real data.

Your data is in `data/accountable.db`. The tests never use it.

## Not tested

- Mac and Linux. The scripts are written for them, but have only been run on Windows.

## Needed before deploying

- **Time zones.** Times are saved as the computer's local time, which would be wrong on a server. The proposal in `docs/spec.md`, under Open questions, needs the product owner's decision.

## Done

- **MVP built**, all eight phases: backend and business rules, sample data and reset, the five sections, record pages, the pipeline board, and the dashboard. Tests cover every requirement in the plan except those it marks as checked by eye or by hand.
- **Checked by the coding agent on Windows, 22 Dec 2026, outside `npm test`:** first install and start from a clean copy; starting with the network blocked; 1,000 records of each kind; layout at 1024, 1280, 1440 and 1920 pixels; the main steps in Edge; comparison with the mockup. A second comparison, screen by screen at 1440 pixels, fixed small differences in icons, charts, spacing, forms and record pages. Choices made along the way are now part of `docs/spec.md`.
- **Fixed after a review against `docs/REVIEW.md`:** a close date typed for a deal due today is no longer replaced when its stage changes; the backend only answers to `127.0.0.1` and `localhost`; FastAPI's `/docs` and `/redoc` pages, which load scripts from the internet, are off; pressing an item in a card's "Move to" menu can no longer drag the card; a time the computer can't convert gives a field message, not a server error.
- **Date rules added:** activities can't be in the future, new follow-ups can't be in the past, and a close date must fit its stage: today or later while open, today or earlier once Won or Lost. Dates already saved never block an edit. See "Dates" in `docs/spec.md`.
- **Docs reorganized for future changes:** `docs/spec.md` now describes the whole product and is the authority. Each change has a folder in `docs/changes/`, named after its branch, and the MVP's intent and plan moved to `docs/changes/mvp/`.
- **Coding standards linked:** `AGENTS.md` points to `docs/STANDARDS.md`, and `docs/REVIEW.md` has a pass that checks each change against it. Breaking a standard is a nit.
- **Code and tests aligned with the standards:** no change to how the app looks or behaves. Functions take at most two parameters, long ones are split up, numbers have names, imports are in order, replaceable libraries sit behind one file each, and repeated tests are tables of cases. Each component has its own folder and styles, imports use the `@/` alias, API entry points only delegate, and high-level code is kept apart from detail.
- **API documentation page:** Swagger UI at `/api/docs`, served from this computer so it works offline. It replaces FastAPI's own pages, which are still off.
- **`npm run check` added:** Prettier, ESLint, ruff, tsc, ty, gitleaks and `npm test`, with unit test coverage of at least 80% and a complexity of at most 15. What it found is fixed with no rule turned off, and the frontend's screens now have unit tests as well as end-to-end tests. See Testing in `docs/spec.md`.
- **Hooks added:** a lefthook pre-commit hook, and two for Claude Code: one runs `npm run check:quick` when it finishes a turn, the other blocks edits to `.env`. See Testing in `docs/spec.md`.
- **Dark mode built:** a "Dark mode" switch at the bottom of the sidebar, remembered by the browser. Light mode is still the default and looks as it did. Every colour is now a token in `tokens.css`, and a unit test fails if any other file sets one. The accessibility tests run in both modes, and `e2e/dark-mode.spec.ts` covers the switch. Checked outside `npm test` on Windows, 24 Dec 2026: light mode against screenshots from before the change, no flash of light on a reload in `npm run dev` or the built app, 1024 to 1920 pixels wide, a short window, and the main steps in Edge. Screenshots of both modes are in `docs/changes/dark-mode/`.

Before the build, when the intent and plan were still in `docs/`:

- `docs/intent.md` clarified after an interview: deletion rules, required links, stage probabilities, Won/Lost automation, timelines, dashboard periods, header search, date format and data volume. A second pass added reset safety, setup prerequisites, offline assets, browser support, accessibility, form validation, reopening deals, org-mismatch handling, sign-off and the test bar. A third pass settled stage-change entries, the funnel's meaning, the Won/Lost columns and orphan deals on the pipeline.
- `docs/spec.md` written: design and requirements for the MVP (data model, business rules, API, screens, brand-based visual design, sample data, tests), with open concerns listed at the top for the product owner.
- Spec concerns all accepted: `docs/intent.md` now covers the funnel's scope, required close dates, activity times, money format, contrast, the lost-reason prompt, Won/Lost moves, bundled fonts and Chrome for `npm test`.
- **Preferred design: `mockups/Mockup 1.html`**, chosen by the product owner on 22 Dec 2026 after several rounds of changes. Build the look and layout from it; `docs/spec.md` has the result. `Mockup 2.html` and `Mockup 3.html` are the alternatives not chosen. All three are throwaway HTML with sample data, separate from the app.
- `docs/plan.md` written: files, eight build phases, risks and tests. It lists the choices the spec left open, for the product owner to confirm before the build.
