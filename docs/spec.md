# Spec: Accountable

What Accountable is and does today: the whole product, not one change to it. This file is the authority on how the product behaves. Every change updates it, so it always matches the code. The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`).

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one salesperson, running on their own computer. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going, and which follow-ups are due.
- **Pipeline**: deals as cards on a board, one column per stage.
- **Deals**, **Organizations** and **Contacts**: a table of each, and a page for every record.

It keeps four kinds of record:

- **Organization**: a company we do business with. It has many contacts and many deals.
- **Contact**: a person we deal with. A lead is a contact with the lead status, so there is no separate list of leads.
- **Deal**: a potential sale to an organization, with an optional main contact.
- **Activity**: a note, call or email logged on a contact or a deal, with an optional follow-up date. Changes of stage are recorded as activities too.

### Limits

- One person on one computer, with no sign-in.
- Laptop and desktop screens, in light or dark mode, in Chrome and Edge.
- Up to about 1,000 records of each kind.
- US dollars only.
- No internet connection is needed to use it. Fonts, icons and libraries are bundled, and nothing is loaded from another host while it runs.
- Every change is kept after a refresh and a restart.

Not in the product: user accounts; following the device's own dark mode setting; a phone layout; AI features; email, calendar or phone integrations; other currencies; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Architecture

```
browser (React + Vite, port 5173)
   |  /api/* proxied by Vite
FastAPI backend (port 8000)
   |  SQLAlchemy Core
SQLite file: data/accountable.db
```

- Both servers listen on `127.0.0.1` only. As there is no sign-in, the backend also refuses requests for any host name except `127.0.0.1` and `localhost`, so a website can't point its own name at this computer to read the data.
- The API's documentation is at `/api/docs`, on either port. It is Swagger UI, where each request can also be tried out, on the real data. Its files come from the `swagger-ui-dist` package on this computer, so it works offline. FastAPI's own `/docs` and `/redoc` pages stay off, because they load scripts from the internet.

### Backend (`backend/`)

- **Calls go one way:** `routes/`, then `services/`, then `rules.py` and `tables.py`. Services and rules never import FastAPI or the routes. `services/deals.py` doesn't import the contacts or organizations services.
- **Routes are thin.** Each opens one transaction, calls a service and returns the result. Services take the connection and the time as arguments, and never commit.
- **`rules.py` holds the pure rules**, with no database and no clock.
- **`models.py` describes the API's requests and answers**, using the field types and checks in `fields.py`. `api_docs.py` serves the documentation page.
- **Services raise the errors in `errors.py`**, and `error_responses.py` turns them into 404, 409 and 422 responses.
- **Only `db.py` and `reset.py` know the database is SQLite.** Other code uses SQLAlchemy Core with no raw SQL. Foreign keys are on for every connection, and a transaction that writes takes the write lock at its start.
- **Settings** are environment variables: `ACCOUNTABLE_DB` (the database file) and `ACCOUNTABLE_TODAY` (fixes today's date, for tests only). The dev script and the frontend also read `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT`.

### Frontend (`frontend/src/`)

- `api/` has the typed client and the TanStack Query hooks, `lib/` the formats, rules and form schemas, `components/` the shared parts, and `features/` one folder per section. Styling is CSS Modules plus `styles/tokens.css`.
- Each component has a folder, with its styles and any components only it uses. Imports from another folder start with `@/`, which is `src/`.
- All data comes from the JSON API. The frontend repeats the form checks and a few rules so that changes show at once, but the backend is the authority.
- Libraries that might be replaced are used through one place: TanStack Query in `api/`, toasts in `lib/notify.tsx`, forms in `lib/form.ts` and `components/Form/ComboboxField.tsx`, and icons in `components/icons.ts`.
- After any change, everything on screen is refreshed, so figures, counts and timelines always agree.
- The choice of light or dark mode is kept in the browser's local storage, not in the database or the API. See Light and dark mode.

### Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Server data and caching | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts; the funnel is our own SVG |
| Drag and drop | dnd-kit |
| Forms and validation | React Hook Form and Zod |
| Dialogs, menus, popovers | Radix UI |
| Header search and searchable selects | cmdk |
| Icons | lucide-react, plus a few of our own in `components/icons.ts` |
| Fonts | @fontsource packages |
| Toasts | sonner |
| API documentation page | Swagger UI |
| Backend | FastAPI, Uvicorn, SQLAlchemy, Pydantic |
| Tests | Vitest and Testing Library, pytest and httpx2, Playwright Test, @axe-core/playwright |
| Checks | Prettier, ESLint, ruff, tsc, ty, gitleaks |

### Commands

npm scripts in the root `package.json`, written to work the same on Mac, Linux and Windows. `docs/STATUS.md` says how to install what they need.

| Command | What it does |
|---|---|
| `npm run dev` | Checks for Node 24 or later, uv and free ports, with a clear message if one is missing. Installs the npm packages if the lock file has changed, and the Python ones. Starts both servers, prints the address once they answer, and stops both on Ctrl+C. |
| `npm run seed` | Resets the data to the sample data. Asks first, unless given `-- --yes`. |
| `npm run check` | Runs every check, then every test. See Testing. |
| `npm run check:quick` | The same, without the end-to-end tests. |
| `npm run format` | Fixes the formatting. |
| `npm test` | Runs every test. See Testing. |
| `npm run test:backend`, `test:frontend`, `test:e2e` | Run one suite. |

### Creating and resetting the database

- If the database file is missing when the backend starts, it is created with the sample data. It is built in a temporary file and then renamed, so an interrupted start can't leave half a database. A database the user has emptied stays empty.
- `npm run seed` saves a backup to `data/backups/accountable-YYYYMMDD-HHMMSS.db`, then empties and refills the database in one transaction. If either step fails, the old data is kept. It is safe while the app is running, which shows the new data on its next request.
- There are no migrations yet. The first change to the tables needs them, so that existing data is kept.

## Data model

Every table has `id`, `created_at` and `updated_at`. Text is trimmed, and empty optional text is stored as null. Times are local, to the minute, with no time zone (see Open questions).

### organizations

| Field | Rules |
|---|---|
| name | required, up to 200 characters |
| website | optional, up to 500; `http` or `https` only, so a link can never run code; `https://` is added if there is no scheme |
| industry | optional, up to 100; the form suggests industries already in use |
| notes | optional, up to 5,000 |

### contacts

| Field | Rules |
|---|---|
| name | required, up to 200 characters |
| email | optional, up to 254; must be a valid address |
| phone | optional, up to 50 |
| job_title | optional, up to 200 |
| organization_id | optional |
| status | `lead` (the default), `qualified` or `customer` |

### deals

| Field | Rules |
|---|---|
| name | required, up to 200 characters |
| organization_id | required when saving; null only after its organization is deleted |
| main_contact_id | optional; must belong to the deal's organization |
| stage | `new`, `qualified`, `proposal`, `negotiation`, `won` or `lost` |
| value_cents | required; whole dollars from $0 to $1 billion, stored in cents |
| probability | whole number from 0 to 100 |
| close_date | required; see Dates |
| position | order in its stage's column, 0 at the top |
| furthest_stage | the furthest of New to Won it has reached; see Funnel |

### activities

| Field | Rules |
|---|---|
| kind | `note`, `call`, `email` or `stage_change` |
| contact_id, deal_id | exactly one is set; a stage change always has a deal |
| description | required for a note, call or email, up to 5,000 characters |
| occurred_at | date and time; now if left out |
| follow_up_date | optional; never on a stage change |
| done | only an activity with a follow-up date can be done |
| from_stage, to_stage | stage changes only |
| lost_reason | optional, up to 500; only on a change to Lost |

## Business rules

### Stages and probability

| Stage | Usual probability | Open |
|---|---|---|
| New | 10% | yes |
| Qualified | 20% | yes |
| Proposal | 40% | yes |
| Negotiation | 70% | yes |
| Won | 100% | no |
| Lost | 0% | no |

- A new deal takes its stage's usual probability unless another is typed.
- A deal that changes stage takes the new stage's usual probability. One typed in the same save wins.
- A probability set by hand is kept until the stage changes. Reordering a column is not a stage change.

### Changing a deal's stage

A stage can be changed by dragging on the board, from a "Move to" menu, or in the edit form. All of them go through one function, `move_deal`, in one transaction. It:

1. Records a stage change on the deal's timeline, such as "Moved from Proposal to Negotiation", with the lost reason if there is one.
2. Sets the new stage's usual probability.
3. For Won or Lost, sets the close date to today. This includes moves between Won and Lost.
4. For Won, makes the main contact a customer, if there is one.
5. Raises `furthest_stage` if the deal has got further than before.
6. Places the deal in its new column and renumbers both columns, including Won and Lost deals too old to show on the board.

Also:

- Moving to Lost asks for an optional reason. Cancelling leaves the deal where it was. While a deal is Lost, its page shows the latest reason.
- Reopening a Won or Lost deal keeps its close date, its contact's status and the earlier lost reason, so it can show as late until a new date is chosen. Moving from Won to Lost leaves the contact a customer.
- The menus and the edit form put the deal at the top of its new column. A drag puts it where it was dropped.
- Moving a card within its column only changes the order, with no entry.
- **A new deal** goes to the top of its column. One created in Won makes its main contact a customer. Creating a deal records no stage change.

### Expected revenue and late deals

- **Expected revenue** is value times probability. Totals cover open deals only, except in the board's Won and Lost columns, which total their own cards.
- **Late**: an open deal whose close date is before today.

### Dates

| Date | Allowed | Message |
|---|---|---|
| When an activity happened | Now or earlier | "Choose now or earlier. For something still to do, add a follow-up date" |
| Follow-up date | Today or later | "Choose today or later" |
| Close date, open deal | Today or later | "Choose today or later while the deal is open" |
| Close date, Won or Lost deal | Today or earlier | "Choose today or earlier for a deal that is won or lost" |

- Only a date that is entered or changed is checked, so late deals and overdue follow-ups can still be edited. The exception is a deal moving to Won or Lost, whose close date is always checked.
- The forms and the API both check. For when an activity happened, the form checks the day and the backend checks the time.
- **"Today"** is the computer's local date. The frontend gets it from the backend, checks it again every minute, and refreshes everything when it changes.

### Follow-ups

- A follow-up is an activity with a follow-up date that isn't done. It is **overdue** if the date is before today, and **upcoming** otherwise, however far ahead.
- It can be marked done from the dashboard or a timeline, and undone from a timeline.
- Removing the follow-up date also clears "done".

### Main contact

- Only a contact of the deal's organization can be its main contact.
- It is cleared when the deal's organization changes or is deleted, and when the contact is deleted, moves to another organization or is left with none.
- The forms warn before a save that would clear it, such as "Changing the organization will remove Sam Patel as main contact."

### Deals without an organization

They show "No organization". They can still be moved between stages, but an organization must be chosen the next time the form is saved.

### Deleting

| Deleting | Linked records |
|---|---|
| Organization | Its contacts and deals stay, with no organization. Its deals lose their main contact. |
| Contact | Deals where they are the main contact stay, with none. Their own activities are deleted. |
| Deal | Its activities and stage changes are deleted. |

Deleting asks first, and says what will happen with counts, such as "Its 4 contacts and 3 deals will be kept without an organization, and those deals will lose their main contact. This can't be undone." Cancel has the focus.

### Activities and timelines

Timelines are newest first. For the same minute, the last one added comes first.

- **Deal**: its own activities and stage changes.
- **Contact**: their own activities, plus everything on deals where they are the main contact now.
- **Organization**: everything on the contacts and deals linked to it now, each once.

Timelines follow current links: a contact who changes organization takes their own activities with them, and a new main contact sees the deal's history.

Logged activities can be edited and deleted from any timeline they appear on, but can't be moved to another contact or deal. Stage changes are a record of what happened, so they can't be edited or deleted. They go only when their deal is deleted.

### Funnel

- It covers every deal, whenever it closed. Each stage from New to Won shows the total value of the deals that got at least that far, so it narrows from New to Won.
- A deal has reached the stage it was created at, or New if it was created as Lost. Moving to Lost, or back to an earlier stage, doesn't change how far it got.

### Dashboard figures

- **Revenue won** and **deals won** cover Won deals by close date, over the 12 calendar months ending with the current one.
- **Open pipeline** is the number and value of open deals and their expected revenue, in total and by stage, with the number that are late.
- **Follow-ups** lists every overdue one and then every upcoming one, earliest date first.
- **Recent activity** is the 15 newest activities, including stage changes.

### Board

Won and Lost show only deals closed in the last 90 days. Older ones stay in the Deals table.

## API

JSON under `/api`. Dates are `YYYY-MM-DD`, times are ISO 8601 local time and money is in cents. A 404 means the record no longer exists, and a 409 that the request can't be done to it. A 422 has a message for each field in `errors`, which forms show beside the field.

| Method and path | Purpose |
|---|---|
| `GET /api/docs`, `/api/openapi.json` | The documentation page, and the description of the API it reads |
| `GET /api/meta` | Today's date, the stages, and the sidebar's counts |
| `GET /api/dashboard` | Every dashboard figure |
| `GET /api/pipeline` | The board's columns and cards in order, with column and board totals |
| `GET /api/search?q=` | Up to 5 organizations, contacts and deals whose name contains the text, in any letter case. Names that start with it come first |
| `GET`, `POST /api/{kind}` | List and create, where `{kind}` is `organizations`, `contacts` or `deals`. The contacts list takes `?status=` |
| `GET`, `PUT`, `DELETE /api/{kind}/{id}` | Read with linked records, update and delete |
| `GET /api/{kind}/{id}/delete-impact` | The counts for the delete confirmation |
| `GET /api/{kind}/{id}/timeline` | Its timeline |
| `POST /api/deals/{id}/move` | `{stage, before_deal_id, lost_reason}`. Places the deal above `before_deal_id`, or at the bottom if that is null |
| `POST /api/activities`, `PUT`, `DELETE /api/activities/{id}` | Log, edit and delete. Stage changes are refused with a 409 |
| `POST /api/activities/{id}/done` | `{done}` |

- Lists return every row. Tables search, sort and page in the browser.
- When a deal is saved with a new stage, leaving out the probability or the close date gives the stage's default. An open deal has no default close date, so a new one needs a date.

## Screens

### Layout

- **Sidebar**: the wordmark, then Dashboard, Pipeline, Deals, Organizations and Contacts. Each has a count pill: overdue follow-ups and late deals in red, hidden at zero, and the number of records for the rest, in Midnight, or Sea Mist in dark mode. The current section has a pale Sea Green background, or a deep green one in dark mode. The "Dark mode" toggle is at the bottom.
- **Header** on every page: the title, the search box and "New deal".
- **Content**: panels on the page background, white on pale in light mode and black on dark blue in dark mode. Money screens end with "All amounts in US dollars".
- Designed for 1280 to 1920 pixels wide, and works down to 1024. All six pipeline columns fit from 1280; below that the board scrolls sideways. Wide tables also scroll, with Edit and Delete always in view. Up to 1150 the funnel and the open pipeline sit one above the other.
- A page that can't load says so, with "Try again". A missing record or address shows a "Not found" page.

### Light and dark mode

- The app starts in light mode, whatever the device's own setting.
- The "Dark mode" toggle in the sidebar is on every page, including "Not found". It is a switch that is on in dark mode, and it works by mouse and by keyboard.
- The whole app changes at once, without a reload: every section, and the charts, dialogs, menus, messages and the browser's own controls, such as date pickers and scrollbars. Anything being worked on, such as a search or a filter, is kept.
- The choice is remembered after a reload and a restart, and a page opens in the chosen mode without showing the other one first. It belongs to the browser, so Chrome and Edge each keep their own, and `npm run seed` doesn't change it.
- If the browser can't save the choice, the toggle still works until the page is reloaded.
- The API documentation page at `/api/docs` has no dark mode.

### Header search

A box with a list of results below it, grouped into organizations, contacts and deals, each with a detail such as its industry or stage. `/` or Ctrl+K (Cmd+K on a Mac) moves to it. The first result is highlighted; the arrow keys move, Enter opens the record and Escape closes the list. With no results it says "No matches for 'xyz'".

### Dashboard

From top to bottom:

1. A greeting for the time of day: "Good morning. Here's how sales are going."
2. **Four tiles**: Revenue won and Deals won (last 12 months, with this month's figure), Open pipeline (with the number of deals and how many are late) and Expected revenue.
3. **Revenue won by month**, a line chart with a soft fill and the best month labelled, beside **Deals won by month**, a bar chart. Pointing at a month shows its exact revenue and number of deals.
4. **Sales funnel, all deals**: one continuous shape, with each stage's value, number of deals and share of New's value. Beside it, **Open pipeline by stage**: one bar split by value, above a table of deals, late deals, value and expected revenue. Each number of deals opens the Deals table filtered to that stage.
5. **Follow-ups**, beside **Recent activity**.
   - Follow-ups are in Overdue and Upcoming groups. Each has a "Mark done" checkbox, its description, its contact or deal, and its date. Overdue rows are soft red, or deep red in dark mode, and say how many days overdue they are.
   - "Add follow-up" asks for the deal or contact, type, description and follow-up date, and saves an activity dated now.

### Tables

Organizations, Contacts and Deals share one table component, with:

- a search box, which looks in the text columns
- headings that sort, with empty values always last
- 25, 50 or 100 rows a page
- a "New" button
- Edit and Delete icons on each row, and the name linking to the record's page
- a message when there is nothing to show, with "Clear search" if a search caused it.

| Table | Columns | First sorted by |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected, Close date (with a Late badge) | Close date, latest first |

Contacts can be filtered by status and deals by stage, with a row of buttons showing the count of each. The deals filter is in the address (`/deals?stage=won`), so it survives a refresh, and a new deal starts at the filtered stage.

### Record pages

Details are on the left with Edit and Delete icons, and linked records and the timeline on the right.

- **Organization**: industry, website, number of contacts, open deals, open value and notes. Its contacts and its deals each have a "New" button that fills in the organization. The timeline has no "Log activity", because activities belong to a contact or a deal.
- **Contact**: organization, job title, email, phone and status, and the deals where they are the main contact.
- **Deal**: organization, main contact, stage, reason if Lost, value, probability, expected revenue and close date, with the "Move to" menu.

### Timeline

Each entry has an icon for its kind, its description, the date and time, and the contact or deal it belongs to where that isn't obvious. Stage changes show a dot in each stage's colour, and the reason if the deal was lost. Follow-ups show their date, whether they are upcoming or overdue, and a "Done" checkbox. Logged activities have a menu with Edit and Delete.

"Log activity" asks for the type, description, date and time (now, unless changed) and an optional follow-up date.

### Pipeline

- Above the board: the open value and expected revenue.
- **Column headers** are in the stage's colour, with the number of deals, value, expected revenue and "+ Add deal", which starts the new deal at that stage.
- **Cards** are white, or black in dark mode: name (a link to the deal), organization, main contact, value, close date, a Late badge if late, and a "Move to" menu.
- **By mouse**, a card can be dragged from anywhere on it, and stays where it is dropped.
- **By keyboard**, each card has a handle. Space picks the card up, the arrow keys move it within and between columns, Space drops it and Escape cancels. The board announces each step by deal and stage name.
- A move shows at once, with its totals, and is undone with a message if the save fails. Moves are sent one at a time, and the page refreshes after the last.
- Moving a card to Lost opens "Mark Acme renewal as lost?", with an optional reason.

### Forms

Forms open in dialogs:

- Every field has a label, with "(required)" after required ones.
- Errors appear under their field when it is left and on save, and the first one gets the focus. They say what to do, such as "Enter a valid email, like sam@example.com".
- A form stays open if the save fails. A click outside doesn't close it, so nothing typed is lost; Cancel and Escape do.
- Organizations, contacts and deals are chosen from searchable selects. A deal's main contact can be chosen only once it has an organization, from that organization's contacts.
- **Deal form**: a new deal's close date starts at today plus 30 days, or today for Won and Lost. Changing the stage updates the probability, and sets the close date to today for Won or Lost. Both can still be changed before saving. Changing an existing deal to Lost shows the optional reason in the form.
- A message confirms each save, such as "Deal saved".

## Visual design

`tokens.css` holds every colour, for both modes, and nothing else sets one: styles, charts and messages all use its tokens. The brand's own shades are used for fills and chart marks. For small text they are darkened in light mode and lightened in dark mode, and darker ones go behind white text, because the brand's are hard to read there.

| Use | Light mode | Dark mode |
|---|---|---|
| Text | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Secondary text | `#48707A` | `#9DB1B7` |
| Page | `#F0F4F5` | `#04232E` |
| Panels and cards | white | black |
| Dialogs, menus, lists of results and chart details | white | `#0B2F3B` |
| Main buttons | Sea Green `#06D6A0`, Midnight text | the same |
| Delete buttons, red count pills | dark Raspberry `#C9264F`, white text | the same |
| Other count pills | Midnight, white text | Sea Mist, Midnight text |
| Links in text, focus ring | dark Cerulean `#0B6E8F` | light Cerulean `#5CC3E6` |
| Late, overdue and form errors | dark red (`#A81B40`, or `#C9264F` for form errors), with pale red behind late and overdue | light Raspberry `#FF9DB3`, with deep red `#3A0D1A` behind late and overdue |
| Current section in the sidebar | pale Sea Green `#D3F7EC` | deep green `#063D33` |
| Messages, such as "Deal saved" | Midnight, white text | `#0B2F3B`, Sea Mist text |

Stages have the same colours everywhere, and in both modes, for the fill and the text on it:

| Stage | Colour | Text on it |
|---|---|---|
| New | grey-blue `#9DB1B7` | Midnight |
| Qualified | dark Cerulean `#0B6E8F` | white |
| Proposal | Marigold `#FFC145` | Midnight |
| Negotiation | Coral `#F78C6B` | Midnight |
| Won | Sea Green `#06D6A0` | Midnight |
| Lost | dark Raspberry `#C9264F` | white |

The faint circle behind a stage change's icon on a timeline is a tint of the stage's colour, mixed with the panel's colour, so it is pale in light mode and deep in dark mode. The count pill on a board column is white with Midnight text in both modes.

- **Fonts**: Instrument Sans for text; JetBrains Mono for money, percentages and figures; Instrument Serif only for the greeting and for messages on empty pages.
- **Panels** have 12px corners and a soft shadow, with no outline. In dark mode, where a shadow barely shows, their colour sets them apart. The only gradient is the fill under the revenue chart.
- **Dates** are shown as 22 Dec 2026, and timelines add the time: 22 Dec 2026, 14:05.
- **Money** is $48,200 in full, and $48.2k or $1.2M in charts and summary figures.
- **Words** are plain business English: short labels and no exclamation marks.

## Accessibility

- Everything works by keyboard. Dialogs keep the focus and return it when they close, and following a link moves it to the new page's title.
- Text has a contrast of at least 4.5:1, or 3:1 for large text, in both modes.
- Status is never shown by colour alone: late, overdue, stage and contact status each have a word.
- Icon buttons have names, and charts have a text summary and a hidden table of their figures.
- Animation is cut to almost nothing for people who ask for reduced motion.

## Sample data

`backend/seed.py` builds the same data, from the lists in `backend/sample_data.py`, every time for a given day, with every date relative to that day, so the app looks alive whenever it is reset:

- 25 organizations in 13 industries.
- 80 contacts at every status, 10 of them leads with no organization.
- 60 deals: 32 open, 5 of them late, 18 won over the last 12 months and 10 lost, worth $2,400 to $148,000. Three have a probability set by hand.
- About 200 logged activities, with 8 overdue and 10 upcoming follow-ups, plus the stage changes that brought each deal to its stage.

The seed is written directly to the database, so it can include late deals and overdue follow-ups. It stops if a deal breaks the rules on main contacts or probabilities.

## Testing

`npm test` runs pytest, Vitest and the frontend build at the same time, then Playwright against the build. It fails if any of them fails, if a `test.only` is left in, or if the unit tests cover less than 80% of the backend or of the frontend. For the frontend that is 80% each of the statements, branches, functions and lines.

- **pytest** (`backend/tests/`): the business rules, the API, the sample data, the reset, and the backend's structure.
- **Vitest** (`frontend/src/**/*.test.ts(x)`): formats, rules, form checks, and each screen and component against a pretend API.
- **Playwright** (`e2e/`): the whole app in the installed Google Chrome, with today's date fixed. The sample data is restored before each test. Every test fails on a console error or a request to another host. Accessibility checks with axe cover the screens and dialogs in both modes. One test turns dark mode on with the toggle, reloads the page and checks that it is still on.

The tests use databases and ports of their own, and never touch `data/accountable.db`. The IDs in many test names, such as `P4`, are the MVP's requirements, listed in `docs/changes/mvp/plan.md`.

`npm run check` runs these first, all of them even if one fails, then `npm test`:

- **Format:** Prettier for the TypeScript, CSS and configuration, and ruff for the Python.
- **Lint:** ESLint with the recommended JavaScript, TypeScript, React Hooks and accessibility rules, and ruff with its default rules, all of pycodestyle and import order. Both allow a cyclomatic complexity of at most 15 for each function.
- **Types:** tsc for the frontend and the end-to-end tests, and ty for the backend. ESLint's TypeScript rules don't support TypeScript 7 yet, so the `typescript` package is version 6, for ESLint alone, and `@typescript/native` is version 7, which does the type checking.
- **Secrets:** gitleaks scans the git history with no exceptions, then the files in the folder, except the git-ignored `.env` and the installed Python packages in `.venv`.

Three hooks run without being asked:

- **Before each commit:** lefthook (`lefthook.yml`) formats the staged files and stages the result, then lints them, checks the types of the whole project and scans the staged changes with gitleaks. It leaves out the tests. `npm install` sets it up.
- **When Claude Code finishes a turn:** `npm run check:quick` runs, and a failure goes back to Claude Code to fix. This happens at most once a turn, so it can't loop forever.
- **Before Claude Code edits `.env`:** the edit is blocked, and so is any shell command that names `.env`.

The last two are in `scripts/agent-hooks/`, and `.claude/settings.json` turns them on.

Passing tests isn't enough for a change to a screen: it is also checked by eye in a real browser.

## Open questions

- **Time zones, needed before Accountable is deployed or shared.** A server's clock is usually UTC, so during British Summer Time automatic entries would be an hour behind, and "today" would be wrong between midnight and 1am. Proposed, for the product owner to confirm: save times in UTC and show them in each person's own time zone; keep close dates and follow-up dates as plain dates; and work out "today" in one business time zone, Europe/London, so everyone sees the same deals as late. Until then, times in the hour the clocks go back, or logged while travelling with the computer's clock changed, can be out of order or refused as in the future.
- **Later changes:** sign-in, several people sharing the same data, a record of who did what, and running somewhere other than the salesperson's own computer.
