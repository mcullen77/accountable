# Plan: the Accountable MVP

How to build what `docs/intent.md` and `docs/spec.md` describe. If they disagree, the order is `intent.md`, then `spec.md`, then this file. The look and layout come from `mockups/Mockup 1.html`, as spec decision 18 explains.

Nothing is built yet: the repo has documents and mockups only, so almost every file below is new.

## Files that change

### Root

| File | Purpose |
|---|---|
| `package.json`, `package-lock.json` | Scripts, `frontend` as an npm workspace, Playwright |
| `pyproject.toml`, `uv.lock`, `.python-version` | Backend dependencies, pytest settings, Python 3.12 |
| `playwright.config.ts` | Installed Chrome (`channel: 'chrome'`), number of workers, traces on failure |
| `scripts/dev.mjs` | `npm run dev`: install what's missing, start both servers, stop both cleanly. Uses only Node's built-in modules |
| `scripts/test.mjs` | `npm test`: runs every suite and fails if any fails |
| `scripts/processes.mjs` | Shared helpers: start a process, wait for a URL, check a port, stop a process and its children |
| `.gitignore` | Add `data/` (`*.db` is already ignored) |

npm scripts: `dev`, `seed`, `test`, plus `test:backend`, `test:frontend` and `test:e2e` to run one suite.

### Backend (`backend/`)

Two layers: routes handle HTTP, and services do the work.

```
backend/
  main.py       the app: registers the routes, turns errors into responses
  config.py     ACCOUNTABLE_DB, ACCOUNTABLE_TODAY, today() and now()
  db.py         engine, SQLite settings, first-start creation
  tables.py     the four tables, constraints and indexes
  models.py     Pydantic requests and responses
  rules.py      pure rules: probabilities, expected revenue, late, overdue, furthest stage
  errors.py     NotFound, Conflict and FieldError
  routes/       organizations, contacts, deals, activities, views
  services/     organizations, contacts, deals, activities,
                timeline, pipeline, dashboard, search
  seed.py       builds the sample data for a given day
  reset.py      npm run seed: confirm, back up, reload
  tests/        see Proof
```

`routes/views.py` holds the read-only routes: meta, dashboard, pipeline and search. `move_deal` is in `services/deals.py`.

Rules that keep it easy to extend:

1. **Calls go one way:** routes, then services, then `rules.py` and `tables.py`. Services never import FastAPI, so tests, the seed and later features can call them directly.
2. **A route is thin.** It opens one transaction with `with engine.begin() as conn:`, calls a service and returns the result. Services take `conn` and `today` as arguments and never commit. The transaction is opened in the route itself, not in a FastAPI `yield` dependency, which can commit after the response is sent and let the next request read old data.
3. **Services raise the errors in `errors.py`.** `main.py` turns them into 404, 409 and 422 in one place.
4. **Services don't import each other in circles.** `contacts` and `organizations` may call `deals` to clear a main contact. `deals` calls neither: it updates the contact's status through `tables.py`.
5. **Only `db.py` and `reset.py` know the database is SQLite.** Other code uses SQLAlchemy Core with nothing SQLite-only, such as its date functions; months are grouped in Python. That keeps the later move to Supabase small.

Adding a kind of record later, such as products, means one file in `routes/`, one in `services/`, a table, its models and one line in `main.py`. Existing services change only where the new record links to them.

### Frontend (`frontend/`)

| File or folder | Purpose |
|---|---|
| `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `public/favicon.svg` | Setup, the `/api` proxy, Vitest settings, the Sea Green mark as the icon |
| `src/main.tsx`, `src/App.tsx` | Providers and routes |
| `src/styles/tokens.css`, `src/styles/base.css` | Colours, spacing and fonts from the mockup; focus ring; reduced motion |
| `src/api/` | Typed client, query and mutation hooks, one shared "refresh after a change" function |
| `src/lib/` | `format.ts` (money, dates, percentages), `rules.ts` (late, overdue, column totals), `schemas.ts` (Zod) |
| `src/components/` | Layout, sidebar, header search, data table, dialog, confirm dialog, form fields, searchable select, stage badge, count pill, late badge, timeline, activity dialog, lost-reason dialog, empty, loading and error states |
| `src/features/dashboard/` | Stat tiles, revenue line chart, deals-won bar chart, funnel, open pipeline by stage, follow-ups, recent activity |
| `src/features/pipeline/` | Board, column, card, keyboard movement |
| `src/features/{deals,organizations,contacts}/` | Table page, record page and form for each |

Styling is CSS Modules plus the tokens file, so the mockup's CSS carries over without adding a styling library.

### End-to-end tests (`e2e/`)

`fixtures.ts` (servers, database, console-error check), one spec file per success criterion 1 to 6, `accessibility.spec.ts` and `commands.spec.ts`.

### Documents

- `docs/STATUS.md`: how to install, run, reset and test; what's done.
- `docs/spec.md`: brought into line with the choices listed under Risks.
- Unchanged: `README.md`, `docs/intent.md`, `docs/TECH_STACK.md`, `mockups/`, `course/`.

## Order of work

Rules and data come first, then the screens, simplest first. Tests are written in the same phase as the code they cover. A phase is finished when its tests and all earlier ones pass. Commits are left to the product owner; the end of each phase is a good place for one.

### Phase 1: Skeleton

1. Set up the npm workspace, the uv project and the libraries in the spec. Commit both lock files.
2. Write `scripts/dev.mjs`. It should:
   - run `npm install` only when `package-lock.json` differs from the last install, and `uv sync --frozen`
   - stop with a clear message if uv is missing or port 8000 or 5173 is taken
   - wait until both servers answer before printing the URL
   - stop both servers, and their child processes, on Ctrl+C.
3. Show a page that reads `GET /api/meta` through the proxy.
4. Get one trivial test passing in each of pytest, Vitest and Playwright, run by `npm test`.

**Done when** `npm run dev` works from a fresh clone, Ctrl+C leaves nothing running, and `npm test` fails if any one suite fails.

### Phase 2: Data and business rules

1. `tables.py`, `db.py`, `config.py`, `errors.py` and `rules.py`.
2. Create, read, update and delete for the four kinds of record, including the main-contact and delete rules.
3. `move_deal`, the only code that changes a stage. The edit form, the deal page and the board all go through it.
4. Timelines, pipeline, dashboard figures and search.

Follow the five backend rules under Files that change.

**Done when** every business rule in the spec has a passing pytest test.

### Phase 3: Sample data, reset and API

1. `seed.py`, with a fixed random seed and every date relative to the day given.
2. First start: build the database in a temporary file, then rename it into place, so an interrupted start can't leave half a database. Seed only when the file is missing. A database the user has emptied stays empty.
3. `reset.py`: ask, back up with SQLite's backup function, then empty and refill in one transaction.
4. All the routes in the spec, with a message per field for validation errors.

**Done when** the API tests pass and the seed's consistency test passes for several start dates.

### Phase 4: App shell and shared components

1. Tokens, bundled fonts, sidebar with count pills, header, and page routes.
2. The data table, dialogs, form fields, searchable select, badges, toasts, and empty, loading and error states.
3. Header search.

**Done when** the shell matches the mockup side by side, and search works by mouse and keyboard.

### Phase 5: Tables, forms and record pages

1. Organizations, then Contacts, then Deals: table, form, delete confirmation, record page.
2. The warnings shown before a main contact is cleared.
3. Timeline, activity dialog, and marking follow-ups done.
4. The stage selector on the deal page, with the lost-reason dialog.

**Done when** the end-to-end tests for criteria 2, 3 and 5 pass, apart from the dashboard steps.

### Phase 6: Pipeline

1. Board, columns, cards and totals, with no dragging.
2. The "Move to" menu and "Add deal" in each column.
3. Dragging by mouse, with the change shown at once and undone if the save fails.
4. Dragging by keyboard, including into an empty column.
5. The lost-reason dialog on drop. Cancel puts the card back.

The menu comes before dragging, so the board is fully usable before the riskiest step starts.

**Done when** the end-to-end tests for criterion 4 pass.

### Phase 7: Dashboard

1. Stat tiles and the two Recharts charts.
2. The funnel and the open pipeline by stage. The funnel is a small SVG, because the mockup's continuous shape isn't a Recharts one.
3. Follow-ups and recent activity.
4. A text summary and hidden table for each chart.

**Done when** the end-to-end tests for criteria 1, 5 and 6 pass.

### Phase 8: Finish

1. Accessibility checks on every screen; fix what they find.
2. Try 1,000 records of each kind in a temporary database; fix anything slow.
3. Start the installed app with networking off and confirm that nothing is requested from another host.
4. Walk through every section and action in a real browser, by mouse and then by keyboard, at 1280 and 1920 pixels wide. Check 1024 for layout. Repeat the main steps in Edge.
5. Compare each screen with the mockup and share screenshots of all of them.
6. Update `docs/STATUS.md` and `docs/spec.md`.

**Done when** `npm test` passes, the walkthrough shows no console errors, and the product owner has signed off.

## Risks

### What could go wrong

Riskiest first.

| Risk | What we do about it |
|---|---|
| **Dragging.** dnd-kit doesn't handle keyboard moves between columns, or into empty ones, by itself. A refresh arriving mid-move can make cards jump. | Build it last in its phase, on top of a working menu. Write a custom keyboard movement function. Send moves one at a time, cancel refreshes in flight, and refresh only after the last move. |
| **A stage change skips a rule**, because it can come from four places. | One function, `move_deal`, with tests through both the edit and move routes. |
| **Hidden Won and Lost deals break card order.** Older deals keep a position but aren't on the board. | Renumber the whole column, hidden deals included. Test a drop at the top, middle and bottom with hidden deals present. |
| **Date bugs** at month ends, on 1 January, on 29 February or when the app is open past midnight. | One source of "today". Seed and month tests run for all of those dates. The browser rechecks "today" every minute and on focus. |
| **Losing the user's data** in a reset or a test run. | Back up before touching anything and stop if the backup fails. Refill in one transaction. The test setup refuses to start on `data/accountable.db`. |
| **Starting and stopping on Windows.** `npm` is a `.cmd` file, and stopping `uv` can leave Python holding the port. | Run npm through Node, and stop the whole process tree. Test on Windows. Mac and Linux can't be tested on this machine, so `STATUS.md` will say so until someone has. |
| **New major versions.** npm currently offers TanStack Table 9, React Router 8, Vite 8 and TypeScript 7, and many examples online are for older versions. | Read the installed version's docs before using each one. Lock files pin what was tested. If a library blocks progress, use its previous major version and note it in the spec. |
| **Dashboard and board disagree**, because the board also works out totals in the browser. | The end-to-end test compares the board, the dashboard and the API after a move. |
| **Contrast.** The mockup's colours haven't been measured. | Automated contrast checks on every screen. Darken the token if one fails. |
| **Slow pages at 1,000 deals**, mainly the board. | Measure in Phase 8. Memoize cards first; draw only visible cards if that isn't enough. |
| **Console errors from expected failures.** Chrome logs every 4xx response, and the tests fail on any console error. | Forms catch mistakes before sending. A test that needs an error response names the exact message it expects. |
| **Unsafe website links**, such as `javascript:` addresses. | Accept only `http` and `https`, checked in the backend. |

### Choices the spec leaves open

Raise any you disagree with before the build starts.

1. **Creating a deal directly in Won** makes its main contact a customer, as moving it there would. There's no stage-change entry. The intent only covers moving.
2. **New deals in Won or Lost** suggest today as the close date, not today plus 30 days.
3. **Changing the stage in the edit form** updates the probability shown and, for Won or Lost, sets the close date to today. Both can be changed before saving, and what the form shows is what's saved. In the API, leaving either out gives the default.
4. **Choosing Lost in the edit form** shows the optional reason field in the form, not a second dialog.
5. **Changing stage from the form or deal page** puts the deal at the top of its new column, as the "Move to" menu does.
6. **Money** must be whole dollars in the API too, so expected revenue is always an exact number of cents. The limit is $1 billion a deal.
7. **Times are stored to the minute**, so a logged activity and a stage change in the same minute appear in the order they were made.
8. **Removing a follow-up date** also clears "done". An activity can't be moved to another contact or deal.
9. **Sidebar counts** are added to `GET /api/meta`. The spec has no route for them.
10. **Table rows** have visible Edit and Delete buttons, as in the mockup, not the spec's menu. Tables show 25 rows, as in the spec, not the mockup's 12.
11. **Header search** is a drop-down under the search box, as in the mockup, built with cmdk.
12. **`npm test`** runs pytest, Vitest and the frontend build at the same time, then Playwright. The spec says "in turn". Every suite still runs, even if another fails.
13. **One extra library**, `@axe-core/playwright`, for the accessibility checks.

### Decided against

- **More backend layers,** such as repository classes, a base service or a folder per feature with its own routes, models and tables. With four kinds of record they add files without removing work. `models.py` and `tables.py` stay as single files until one is hard to work in; splitting them later is a simple move.
- **Storing totals or lateness in the database.** They could go out of date, and working them out is quick at this size.
- **Database migrations.** There's only one version of the tables. Add them with the first change to a released database.
- **A test-only reset route in the API.** The tests restore the sample database from outside the app, before each test.
- **Running browser tests against Vite's development server.** They use the built app, which is faster and steadier. One test covers `npm run dev`.

## Proof

`npm test` runs everything here except the manual checks. Tests use temporary databases and their own ports.

### Backend unit tests (pytest)

| File | What it proves |
|---|---|
| `test_rules.py` | Each stage's usual probability; expected revenue; late means open and before today, so not today and not Won or Lost; overdue is before today, upcoming is today or later |
| `test_move_deal.py` | Probability follows the stage; the entry's text and time; Won and Lost set the close date; Won makes the contact a customer, and works with no contact; Lost keeps its reason; Won to Lost and back; reopening keeps the close date, status and reason; every move raises or keeps `furthest_stage` correctly; a failure part-way changes nothing |
| `test_positions.py` | Drop at the top, middle and bottom; reorder in a column adds no entry and keeps a hand-set probability; hidden Won and Lost deals; a `before_deal_id` from another column is refused |
| `test_deals.py` | Close dates: today or later while open, today or earlier once Won or Lost, and a saved date left alone. Default and typed probability; typed values win when the stage changes in the same save; organization required; a deal with no organization can still be moved; creating in each stage |
| `test_main_contact.py` | Only the deal's organization's contacts are accepted; cleared when the deal's organization changes, or the contact moves or is left with none |
| `test_deletes.py` | Each delete rule, what is kept as well as what goes, and that the counts in the confirmation are right |
| `test_activities.py` | No activity in the future and no new follow-up in the past, with saved dates left alone. Exactly one of contact and deal; follow-up and done; stage-change entries can't be edited or deleted |
| `test_timelines.py` | What each timeline includes; newest first, with ties in order; no duplicates; a contact who moves takes their history; a new main contact sees the deal's history |
| `test_dashboard.py` | Twelve months including empty ones, across a year end; open pipeline totals; the funnel for won, lost, reopened and created-as-Lost deals; it never widens; follow-up order; 15 recent activities |
| `test_pipeline.py` | A deal closed 90 days ago shows and one closed 91 days ago doesn't; column and board totals |
| `test_search.py` | Any letter case; `%` and `_` treated as text; five of each kind at most |
| `test_api.py` | Every route's normal answer; 404s; a message per field for bad email, website, value, probability and lengths; spaces trimmed; `javascript:` refused |
| `test_seed.py` | The counts in the spec; main contacts, probabilities, histories and `furthest_stage` are consistent; nothing that already happened is dated in the future; runs for 1 January, 29 February, a month end and an ordinary day |
| `test_structure.py` | Services and rules don't import FastAPI or the routes; `deals` doesn't import `contacts` or `organizations` |
| `test_database.py` | Created and seeded when missing; changes survive a restart; an emptied database isn't refilled; the test setup refuses to use `data/accountable.db` |
| `test_reset.py` | "No" changes nothing; `--yes` skips the question; the backup holds the old data; a failed backup stops the reset; a failed refill keeps the old data |

### Frontend unit tests (Vitest)

| File | What it proves |
|---|---|
| `format.test.ts` | $48,200, $48.2k and $1.2M, including the rounding between k and M; 22 Dec 2026 and 22 Dec 2026, 14:05; no date shifts by time zone |
| `rules.test.ts` | Late and overdue at the boundaries; column and board totals after a move |
| `schemas.test.ts` | Each form's required fields, limits and exact messages; the date rules, and saved dates left alone |
| `DataTable.test.tsx` | Sorting text, money and dates; `aria-sort`; search returns to page 1; paging; the empty message |
| `DealForm.test.tsx` | Stage updates probability; the contact picker follows the organization; the warning about losing the main contact; suggested close dates; the close date's rule follows the stage |
| `useToday.test.tsx` | The date changes when the app is left open past midnight |
| `keyboardMovement.test.ts` | Arrow keys within a column, across columns and into an empty one |

### End-to-end tests (Playwright, installed Chrome)

`ACCOUNTABLE_TODAY` is fixed. Each worker has its own ports, backend and database, and the sample data is restored before each test, so tests can run side by side in any order. There are at most four workers, and never more than half the processor's cores. Every test fails on a console error or a request to another host. A missing Chrome gives a clear message.

| File | What it proves |
|---|---|
| `1-start.spec.ts` | The app opens on the dashboard with both charts, the funnel, follow-ups and activity filled in; every other section has data |
| `2-records.spec.ts` | For each of organizations, contacts and deals: add, search, sort, edit, delete, cancel a delete; changes survive a refresh and a backend restart; confirmations give the right consequences and counts; form errors appear beside the field; header search opens each kind by mouse and keyboard |
| `3-links.spec.ts` | Contact status filter; each record page shows its linked records; the organization's timeline shows each activity once; moving a contact warns, then clears them from the deal; a deal whose organization was deleted shows "No organization" and needs one before it saves; "New" on an organization's page fills in the organization |
| `4-pipeline.spec.ts` | Drag to another column changes stage and probability in the Deals table; Won and Lost effects; lost reason given, left blank and cancelled, and shown on the deal page only while it is Lost; reorder survives a refresh; totals change on drop; add in a column; late deals marked; older Won and Lost deals hidden; "Move to" menu; keyboard move within, across and cancelled; a failed save puts the card back |
| `5-timelines.spec.ts` | Log, edit and delete an activity; newest first; stage-change entries appear with no edit controls; deal activity shows on the main contact and organization; follow-ups are upcoming or overdue until marked done, from the dashboard and from the timeline |
| `6-dashboard.spec.ts` | Every figure matches one worked out independently from the records; winning a deal and adding a follow-up change them; the board and dashboard agree |
| `accessibility.spec.ts` | No axe failures, contrast included, on every screen and dialog; late, overdue, stage and contact status each have a word as well as a colour; focus stays in a dialog and returns afterwards |
| `commands.spec.ts` | `npm run dev` starts, serves the dashboard and stops with nothing left running; `npm run seed` brings back the sample data while the app is running, and the backup exists |

### Manual checks

Passing tests isn't enough (criterion 8). The Phase 8 walkthrough, the offline start, the Edge check, the 1,000-record check and the comparison with the mockup are done by the coding agent, with screenshots of every screen. The product owner then signs off, including on how it looks.

### Requirements and their tests

Each requirement has an ID to use in test names, such as `P4: Lost asks for a reason`, so a failing test points to the requirement it breaks. "Criterion" is the success criterion in `intent.md`. "Source" is the section of `intent.md`, or of `spec.md` where it says so. Names starting with `test_` are pytest, names with a number or listed as `accessibility` or `commands` are Playwright, and the rest are Vitest.

**Starting, saving and resetting**

| ID | Requirement | Source | Criterion | Tests |
|---|---|---|---|---|
| S1 | One command installs what's missing and starts the app | Constraints | 1 | `commands`; fresh clone by hand |
| S2 | Opens on the dashboard, with sample data in every section | Sample data | 1 | `1-start`, `test_seed`, `test_database` |
| S3 | Sample data is realistic, consistent and dated relative to today | Sample data | 1 | `test_seed` |
| S4 | Every change survives a refresh and a restart | Constraints | 2 | `2-records`, `test_database` |
| S5 | Reset asks first, backs up, then restores the sample data; a flag skips the question | Constraints | 2 | `test_reset`, `commands` |
| S6 | Nothing is loaded from the internet while running | Constraints | 1 | Every Playwright test; offline start by hand |
| S7 | "Today" is the computer's local date, even past midnight | Constraints | 4, 5, 6 | `test_rules`, `useToday` |
| S8 | Works on Mac, Linux and Windows | Constraints | 1 | Windows only: `commands`. **Mac and Linux not tested** |
| S9 | Works in Chrome and Edge | Constraints | 8 | Chrome: every Playwright test. Edge: by hand |
| S10 | Comfortable with about 1,000 records of each kind | Affected users | - | By hand, Phase 8 |

**Records, tables and search**

| ID | Requirement | Source | Criterion | Tests |
|---|---|---|---|---|
| R1 | Add, edit and delete organizations, contacts and deals | Five sections | 2 | `2-records`, `test_api` |
| R2 | Every table can be searched, sorted and paged | Five sections | 2 | `DataTable`, `2-records` |
| R3 | Header search finds all three kinds from any screen and opens the one picked | Five sections | 2 | `test_search`, `2-records` |
| R4 | Contacts can be filtered by status | Five sections | 3 | `3-links`, `test_api` |
| R5 | Each record's page shows its linked records | Five sections | 3 | `3-links`, `test_api` |
| R6 | Forms check input and say clearly what's wrong | Look and feel | 2 | `schemas`, `test_api`, `2-records` |
| R7 | A contact needs no organization; a deal must have one | Four kinds of record | 2 | `schemas`, `test_deals`, `test_api` |
| R8 | A deal left without an organization says so, needs one when next saved, and can still be moved | Five sections | 2, 4 | `test_deals`, `3-links` |
| R9 | Only contacts of the deal's organization can be its main contact | Four kinds of record | 3 | `test_main_contact`, `DealForm` |
| R10 | The main contact is cleared when either organization changes, with a warning before saving | Four kinds of record | 3 | `test_main_contact`, `DealForm`, `3-links` |

**Deleting**

| ID | Requirement | Source | Criterion | Tests |
|---|---|---|---|---|
| D1 | Deleting asks first and says what happens to linked records | Five sections | 2 | `test_deletes`, `2-records` |
| D2 | Organization: contacts and deals stay; its deals lose their main contact | Deleting | 2 | `test_deletes`, `2-records` |
| D3 | Contact: deals stay with no main contact; the contact's own activities go | Deleting | 2 | `test_deletes`, `2-records` |
| D4 | Deal: its activities and stage-change entries go | Deleting | 2 | `test_deletes`, `2-records` |

**Pipeline and stage changes**

| ID | Requirement | Source | Criterion | Tests |
|---|---|---|---|---|
| P1 | Dragging to another column changes the stage, shown in the Deals table too | Five sections | 4 | `4-pipeline`, `test_move_deal` |
| P2 | A move sets the stage's usual probability; one set by hand lasts until the next move | Four kinds of record | 4 | `test_rules`, `test_move_deal`, `test_deals`, `test_positions`, `DealForm` |
| P3 | Won or Lost sets the close date to today, and it can still be edited | Activities and stage changes | 4 | `test_move_deal`, `test_deals`, `4-pipeline` |
| P4 | Lost asks for an optional reason; cancelling changes nothing | Activities and stage changes | 4 | `test_move_deal`, `4-pipeline` |
| P5 | The reason shows in the entry, and on the deal while it is Lost | Activities and stage changes | 4 | `test_move_deal`, `4-pipeline` |
| P6 | Won makes the main contact a customer | Activities and stage changes | 4 | `test_move_deal`, `4-pipeline` |
| P7 | Moves between Won and Lost, and reopening, follow their own rules | Activities and stage changes | 4 | `test_move_deal` |
| P8 | A card stays where it's dropped, including within its own column | Five sections | 4 | `test_positions`, `4-pipeline` |
| P9 | Board and column totals change as soon as a card moves | Five sections | 4 | `rules`, `test_pipeline`, `4-pipeline` |
| P10 | A deal added in a column starts at that stage | Five sections | 4 | `test_deals`, `4-pipeline` |
| P11 | Late deals stand out in the table and on the board | Five sections | 4 | `test_rules`, `rules`, `4-pipeline` |
| P12 | Won and Lost columns show only the last 90 days | Five sections | 4 | `test_pipeline`, `4-pipeline` |
| P13 | The board works without dragging, and by keyboard | Activities and stage changes | 4 | `keyboardMovement`, `4-pipeline` |
| P14 | An open deal's new close date is today or later, and a Won or Lost deal's is today or earlier; a saved date is left alone | Dates in the past and the future | 5 | `test_deals`, `test_api`, `schemas`, `DealForm`, `4-pipeline` |

**Activities and follow-ups**

| ID | Requirement | Source | Criterion | Tests |
|---|---|---|---|---|
| A1 | Log, edit and delete a note, call or email on a contact or deal | Activities and stage changes | 5 | `test_activities`, `5-timelines` |
| A2 | Each change of stage adds an entry by itself | Activities and stage changes | 5 | `test_move_deal`, `5-timelines` |
| A3 | Stage-change entries can't be edited or deleted | Activities and stage changes | 5 | `test_activities`, `5-timelines` |
| A4 | Timelines are newest first | Success criteria | 5 | `test_timelines`, `5-timelines` |
| A5 | Deal activity also shows on its main contact's timeline | Activities and stage changes | 5 | `test_timelines`, `5-timelines` |
| A6 | An organization's timeline combines contacts and deals, each activity once and labelled | Five sections | 3 | `test_timelines`, `3-links` |
| A7 | Timelines follow current links, so a contact takes their history with them | Five sections | 3 | `test_timelines` |
| A8 | Follow-ups are upcoming or overdue until marked done, from the dashboard or a timeline | Activities and stage changes | 5 | `test_rules`, `rules`, `test_activities`, `5-timelines` |
| A9 | An activity can't be in the future, and a new follow-up can't be in the past; a saved date is left alone | Dates in the past and the future | 5 | `test_activities`, `test_api`, `schemas`, `5-timelines` |

**Dashboard**

| ID | Requirement | Source | Criterion | Tests |
|---|---|---|---|---|
| B1 | Deals and revenue won for each of the last 12 months, by close date | Five sections | 6 | `test_dashboard`, `6-dashboard` |
| B2 | Open pipeline and expected revenue | Five sections | 6 | `test_rules`, `test_dashboard`, `6-dashboard` |
| B3 | The funnel counts each deal up to the furthest stage it reached | Five sections | 6 | `test_move_deal`, `test_dashboard`, `6-dashboard` |
| B4 | Recent activity and follow-ups, in the right order | Five sections | 5, 6 | `test_dashboard`, `5-timelines` |
| B5 | Figures reflect a deal just won or a follow-up just added | Success criteria | 6 | `6-dashboard` |
| B6 | A line chart, a bar chart and a visual of the pipeline | Five sections | 1, 7 | `1-start`; look checked by eye |

**Look, accessibility and safety**

| ID | Requirement | Source | Criterion | Tests |
|---|---|---|---|---|
| L1 | Follows the brand and the chosen mockup | Look and feel | 7 | By eye, then product owner's sign-off |
| L2 | Everything can be used by keyboard | Look and feel | 8 | `2-records`, `4-pipeline`, `accessibility`; full walkthrough by hand |
| L3 | Labels on every field, and readable contrast | Look and feel | 7 | `accessibility` |
| L4 | Status is never shown by colour alone | Look and feel | 7 | `accessibility` |
| L5 | Dates and money are shown in the agreed formats | Look and feel | 7 | `format` |
| L6 | No errors in the browser console | Success criteria | 8 | Every Playwright test; walkthrough by hand |
| L7 | Website links can't run code | This plan, Risks | - | `test_api` |
| L8 | Tests never touch the user's data | `spec.md`, Architecture | 9 | `test_database` |
| L9 | Business rules live in plain backend functions, separate from the routes | `spec.md`, Architecture | - | `test_structure` |

Criterion 9, that `npm test` passes with a browser test for each of criteria 1 to 6, is met by the whole suite. S1, S6, S9, S10, B6, L1, L2 and L6 also need checks by hand, and for S10 and L1 those are the only proof. S8 is the only one with a known gap.
