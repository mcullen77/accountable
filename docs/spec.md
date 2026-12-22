# Spec: the Accountable MVP

This is the design and requirements for the MVP described in `docs/intent.md`. Where the two disagree, `intent.md` wins and this file should be fixed. The stack is in `docs/TECH_STACK.md`; the look follows the brand skill (`.claude/skills/brand`).

## Concerns and decisions

These are the gaps, conflicts and risks found while writing the spec. The product owner accepted every proposed answer on 22 Dec 2026, and the ones that change what the product does are now in `docs/intent.md`. The rest are design and implementation choices that live here.

1. **Brand colours fail contrast as written.** White text on Cerulean `#118AB2` is about 4.0:1 and on Raspberry `#EF476F` about 3.6:1, below the 4.5:1 the intent's "readable contrast" needs for normal text. Sea Green, Marigold and Coral are also too light for text on white, as the brand says. *Decision:* keep the brand colours for fills, chart marks and large text, and add darker "ink" variants for small text and for buttons with white text (see Colours). Every text pairing must reach 4.5:1 (3:1 for text 18.5px bold or 24px and over).
2. **Six stages, five brand colours.** The brand gives five colours in order, but there are six stages, and Raspberry is also the "alert" colour used for late deals and overdue follow-ups. *Decision:* New is a neutral Midnight tint; Qualified Cerulean, Proposal Marigold, Negotiation Coral, Won Sea Green, Lost Raspberry. Late and overdue are marked with Raspberry *plus* an icon and a word ("Late", "Overdue"), never colour alone, so they don't read as "Lost".
3. **Google Fonts versus offline.** The brand says the fonts come from Google Fonts, but nothing may load from the internet while the app runs. *Decision:* bundle the same fonts from the `@fontsource` npm packages (Instrument Sans, Instrument Serif, JetBrains Mono), which are the Google Fonts files served locally.
4. **"One command" needs installed packages to run.** `npm run dev` can't use npm packages (such as `concurrently`) before `npm install` has run. *Decision:* `npm run dev` runs a small Node script with no dependencies (`scripts/dev.mjs`) that runs `npm install` if `node_modules` is missing or out of date, runs `uv sync`, then starts the backend and frontend and prints the URL. The documented command is `npm run dev`.
5. **Playwright needs Google Chrome.** The tests use the installed Chrome, which isn't in the documented prerequisites (Node and uv). That's fine for the salesperson, who never runs the tests, but `npm test` will fail on a machine without Chrome. *Decision:* document Chrome as a prerequisite for `npm test` only, and have the test run fail with a clear message if it's missing.
6. **The funnel has no time window.** The intent defines how each deal counts in the funnel but not which deals. *Decision:* the funnel covers every deal in the database (at up to about 1,000 deals that's cheap and stable), and its heading says "All deals". A 12-month window could be added later.
7. **Where a deal "reached" needs history we may not have.** The funnel counts a lost deal up to the furthest stage it reached before it was lost, but a deal can be created straight into any column, including Lost. *Decision:* each deal keeps a `furthest_stage`, set from the stage it was created at and raised by every move. A deal created at Lost has reached only New. Won counts as reaching every stage.
8. **Activities need a time, not only a date.** Timelines are newest first, and several stage changes can happen on one day. *Decision:* activities store a date and time; timelines show "22 Dec 2026, 14:05" (24-hour clock). Everywhere else shows the date only, as the intent says.
9. **Close date: required or not?** "Late" depends on it and the dashboard groups by it. *Decision:* required on every deal. A new deal's form suggests today plus 30 days.
10. **How money shows its currency.** The brand says money is always shown with its currency, and the app only uses US dollars. *Decision:* "$48,200" in full and "$48.2k" / "$1.2M" in charts and tiles, with "All amounts in US dollars" once in the footer of the dashboard and each table.
11. **Where the lost reason lives.** The intent shows it in the stage-change entry, and says it "stays" when a deal is reopened. *Decision:* it is stored on the stage-change entry into Lost, and the deal page shows the most recent one while the deal is Lost.
12. **Moving between Won and Lost.** Won to Lost (or back) is a move to Won or Lost, so the close date becomes today again. Won to Lost doesn't change the contact's status back from customer; nothing in the intent reverses that.
13. **Cancelling the lost-reason prompt.** *Decision:* the prompt has "Mark as lost" (reason optional) and "Cancel"; Cancel puts the card back where it was and changes nothing.
14. **"Today" in tests.** Late deals, overdue follow-ups and the 12-month window all depend on today's date. *Decision:* the backend reads today from the local clock, overridable by an `ACCOUNTABLE_TODAY` environment variable that only the tests set, and the frontend gets "today" from the backend so they never disagree.
15. **Resetting while the app runs.** *Decision:* `npm run seed` copies the database file to a backup, then empties and refills the same file inside a transaction rather than deleting it, so a running backend sees the new data on the next request.
16. **Panels with no outline on a pale page.** White panels on `#F0F4F5` with no border are low-contrast. *Decision:* a very soft shadow gives them their edge; no borders, as the brand asks.
17. **`assets/accountable.jpg`** is an illustration, not a logo. *Decision:* the app uses a simple wordmark (Instrument Sans, Midnight, with a Sea Green mark) until there is a real logo.
18. **Preferred design.** The product owner chose `mockups/Mockup 1.html` on 22 Dec 2026. *Decision:* build the look and layout from it. Where it differs from the Screens and Visual design sections below, the mockup wins: count pills on the sidebar tabs, contact filters, follow-up groups and pipeline columns (red for overdue or late, Midnight for plain totals, white on the stage headers); solid stage colours on the pipeline headers, with neutral columns and white cards; "Add deal" in each column's header instead of at its foot; solid stage badges; a continuous funnel with no gaps; and overdue follow-ups as soft red rows with the days overdue under the date. Late deals keep the "Late" tag. The mockup is simplified, so behaviour and anything it leaves out still follow this spec, and fonts are bundled, not loaded from Google.

### Choices made during the build

The 13 choices under "Choices the spec leaves open" in `docs/plan.md` were built as written there. These came up later, and win over the sections below where they differ:

19. **Picking up a card by keyboard** uses a small handle button on the card, because a card that is itself a button can't also hold a link and a menu. By mouse, a card can be dragged from anywhere on it.
20. **The board makes its own screen reader announcements**, with deal and stage names. dnd-kit's own ones read out ids.
21. **The stage selector on the deal page** is the same "Move to" menu as on the cards.
22. **`httpx2` replaces `httpx`** in the backend tests, because Starlette's test client now deprecates `httpx`.
23. **Vite runs with `--bypass-lock`.** Vite 8 otherwise allows one server per project, and the tests need several. `npm run dev` checks its ports itself.
24. **Narrow windows.** All six pipeline columns fit from 1280px; below that the board scrolls sideways. Tables that are too wide also scroll, with Edit and Delete always in view, and long emails are cut short in the table. Below 1150px the funnel and the open pipeline sit one above the other.
25. **Details matched to the mockup** after comparing screenshots: its sidebar, note and search icons (drawn in `components/icons.ts`, where lucide's look different), filled sort arrows, "(required)" after field names, and the order of details on record pages. Kept from this spec where the mockup is simpler: the card handle, stage dots on stage changes, extra form fields, 25 rows a page, and figures in JetBrains Mono on record pages.
26. **Lighter buttons than the mockup**, at the product owner's request: Edit and Delete are pencil and bin icons in tables and on record pages, with their names as tooltips and for screen readers, and "Add deal" in each stage header is a plain "+ Add deal" link.
27. **Follow-ups can be added from the dashboard**, at the product owner's request. "Add follow-up" in the Follow-ups panel asks for the deal or contact, type, description and follow-up date, and saves an ordinary activity dated now. The deal or contact named under each follow-up, and in activity lists, is coloured so it's clear it is a link.
28. **Deals can be filtered by stage**, with buttons like those for contact status. The filter is in the address, so it survives a refresh. On the dashboard, the open pipeline's bar is no longer a link; the number of deals beside each stage is, and opens the Deals table filtered to that stage.
29. **Dates are checked against today**, at the product owner's request (see Date rules). Only a date that is entered or changed is checked. The browser checks an activity's day and the backend checks its time to the minute, so a form left open past midnight can't refuse a time that has passed.
30. **Time zones are left for the change that deploys the app.** Times are local, with no time zone, so the hour repeated when the clocks go back is ambiguous: entries in it can be out of order, and a time from the first pass can be refused as in the future during the second. `intent.md` has the proposal, under Open questions. It must be settled before the app runs on a server.

## Scope

In: everything in `intent.md` under "Proposed outcome", for one person on their own computer, light mode, laptop and desktop screens, Chrome and Edge.

Out: everything listed as "Not in the MVP" in `intent.md`.

## Architecture

```
browser (React + Vite, port 5173)
   |  /api/* proxied by Vite
FastAPI backend (port 8000)
   |  SQLAlchemy Core
SQLite file: data/accountable.db
```

- **Backend** (`backend/`): FastAPI, Pydantic models for requests and responses, SQLAlchemy Core (no raw SQL, no ORM sessions). All business rules (stage moves, probabilities, deletes, main-contact rules, dashboard figures) live in the backend in plain functions that the routes call and pytest tests directly.
- **Frontend** (`frontend/`): React, TypeScript, Vite. Data from the JSON API only; the frontend repeats form validation for quick feedback, but the backend is the authority.
- **Database**: `data/accountable.db`, ignored by git. Created and filled with sample data on first start if missing. Foreign keys switched on for every connection.
- **Tests** use their own database file (`ACCOUNTABLE_DB` environment variable) and their own ports, so they never touch the user's data.

### Libraries

Popular, well-supported choices, per the tech stack's "don't hand-roll" rule:

| Need | Library |
|---|---|
| Routing | React Router |
| Server data and caching | TanStack Query |
| Tables (sort, search, paging) | TanStack Table |
| Charts | Recharts |
| Drag and drop with keyboard support | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Forms and validation | React Hook Form + Zod |
| Accessible dialogs, menus, selects, popovers | Radix UI primitives |
| Header search (command palette) | cmdk |
| Icons | lucide-react |
| Fonts | @fontsource packages |
| Toasts | sonner |
| Backend | FastAPI, Uvicorn, SQLAlchemy, Pydantic |
| Tests | Vitest + Testing Library, pytest + httpx2, Playwright Test, @axe-core/playwright |

Everything is installed by npm or uv and bundled; nothing is fetched from a CDN.

### Commands

All are npm scripts in the root `package.json`, working the same on Mac, Linux and Windows.

| Command | What it does |
|---|---|
| `npm run dev` | Installs anything missing (`npm install`, `uv sync`), creates and seeds the database if it doesn't exist, starts backend and frontend, prints `http://localhost:5173`. |
| `npm run seed` | Asks "This replaces all data with the sample data. A backup is saved first. Continue? (y/N)". On yes, copies `data/accountable.db` to `data/backups/accountable-YYYYMMDD-HHMMSS.db`, then reloads the sample data. `npm run seed -- --yes` skips the question. |
| `npm test` | Runs pytest, Vitest and the frontend build at the same time, then Playwright against the build; fails if any of them fails. Playwright starts its own backend and frontend on other ports with a test database. |

`docs/STATUS.md` explains how to install Node and uv and run these.

## Data model

All tables have `id` (integer primary key), `created_at` and `updated_at` (timestamps, local time). Text fields are trimmed; empty optional fields are stored as null.

### organizations

| Field | Type | Rules |
|---|---|---|
| name | text | required, max 200 |
| website | text | optional; must look like a web address; `https://` added if no scheme |
| industry | text | optional, max 100; the form suggests industries already in use |
| notes | text | optional, max 5,000 |

### contacts

| Field | Type | Rules |
|---|---|---|
| name | text | required, max 200 |
| email | text | optional; valid email if given |
| phone | text | optional, max 50 |
| job_title | text | optional, max 200 |
| organization_id | FK organizations, nullable | `ON DELETE SET NULL` |
| status | `lead` / `qualified` / `customer` | required, default `lead` |

### deals

| Field | Type | Rules |
|---|---|---|
| name | text | required, max 200 |
| organization_id | FK organizations, nullable | required by the form; null only after its organization is deleted |
| main_contact_id | FK contacts, nullable | optional; if set, the contact must belong to the deal's organization |
| stage | `new` / `qualified` / `proposal` / `negotiation` / `won` / `lost` | required |
| value_cents | integer | required, 0 or more (stored in cents, entered and shown in whole dollars) |
| probability | integer | required, 0 to 100 |
| close_date | date | required |
| position | integer | order within its stage column, 0 at the top |
| furthest_stage | stage | furthest of New..Won reached; see Funnel |

### activities

One table holds logged activities and stage-change entries.

| Field | Type | Rules |
|---|---|---|
| kind | `note` / `call` / `email` / `stage_change` | required |
| contact_id | FK contacts, nullable | `ON DELETE CASCADE` |
| deal_id | FK deals, nullable | `ON DELETE CASCADE` |
| description | text | required for note, call, email; max 5,000 |
| occurred_at | timestamp | required, defaults to now; not in the future |
| follow_up_date | date | optional; not for stage changes |
| done | boolean | default false; only meaningful with a follow-up date |
| from_stage, to_stage | stage | stage changes only |
| lost_reason | text | optional, stage changes into Lost only, max 500 |

Exactly one of `contact_id` and `deal_id` is set (checked by the backend and a check constraint). Stage-change entries always have `deal_id`.

## Business rules

Each rule below has unit tests in pytest; the ones the frontend also uses (formatting, "late", "overdue") have Vitest tests too.

### Stages and probability

| Stage | Usual probability | Open? |
|---|---|---|
| New | 10% | yes |
| Qualified | 20% | yes |
| Proposal | 40% | yes |
| Negotiation | 70% | yes |
| Won | 100% | no |
| Lost | 0% | no |

- A new deal takes its stage's usual probability unless one is typed in.
- When a deal's stage changes (by drag, keyboard move or the edit form), its probability becomes the new stage's usual probability. A probability typed into the same form save as a stage change wins over the default.
- Editing a deal without changing its stage keeps its probability, whether it was set by hand or not. Reordering within a column is not a stage change.

### Moving a deal to another stage

One backend function, `move_deal(deal, to_stage, position, lost_reason, today)`, handles every stage change, in one transaction:

1. Records a stage-change activity on the deal: "Moved from Proposal to Negotiation", with the lost reason if there is one, `occurred_at` now.
2. Sets probability to the new stage's usual value.
3. To Won or Lost: sets close date to today.
4. To Won: sets the main contact's status to customer, if there is a main contact.
5. Raises `furthest_stage` (see Funnel).
6. Places the deal at `position` in the new column and renumbers both columns.
7. From Won or Lost back to an open stage: only steps 1, 2, 5 and 6 apply. Close date, contact status and the earlier lost reason are left as they were.

Moving within the same column only changes position, with no entry.

### Expected revenue and late deals

- **Expected revenue** of a deal = value x probability / 100. Totals are sums over open deals only (New to Negotiation).
- **Late**: a deal is late when it's open and its close date is before today.

### Date rules

| Date | Allowed | Message |
|---|---|---|
| Activity's date and time | Now or earlier | "Choose now or earlier. For something still to do, add a follow-up date" |
| Follow-up date | Today or later | "Choose today or later" |
| Close date, open deal | Today or later | "Choose today or later while the deal is open" |
| Close date, Won or Lost deal | Today or earlier | "Choose today or earlier for a deal that is won or lost" |

- The forms and the API both check these. Date pickers only offer the allowed days.
- A date that is the same as the saved one is not checked, so late deals and overdue follow-ups can still be edited.
- The exception is a deal moving to Won or Lost, whose close date is always checked: a date expected in the future isn't when it closed.
- Reopening a deal keeps its close date, even in the past.
- The sample data is written directly, so it can include late deals and overdue follow-ups.

### Follow-ups

- A follow-up is an activity with a follow-up date that is not done.
- **Overdue**: follow-up date before today. **Upcoming**: today or later, however far ahead.
- Marking done sets `done = true`; it can be undone from the timeline.

### Main contact

- Only contacts of the deal's organization can be picked. A contact without an organization can't be a main contact.
- The main contact is cleared when the deal's organization changes, when the contact moves to another organization or to none, or when the deal's organization is deleted.
- Forms warn before saving: the deal form says "Changing the organization will remove Sam Patel as main contact"; the contact form says "Sam Patel is the main contact on 2 deals with Northwind. Changing the organization will remove them from those deals."

### Deals without an organization

- Shown as "No organization" (muted text) in tables, cards and the deal page.
- The deal form requires an organization before it can be saved.
- Moving between stages on the pipeline still works.

### Deleting

| Deleting | Linked records |
|---|---|
| Organization | Its contacts and deals stay, with no organization. Its deals lose their main contact. |
| Contact | Deals where they're main contact stay, with no main contact. The contact's own activities are deleted. Activities on those deals stay. |
| Deal | Its activities, including stage-change entries, are deleted. |

The confirm dialog names the record and says what will happen, with counts, for example: "Delete Northwind Traders? Its 4 contacts and 3 deals will be kept without an organization, and those deals will lose their main contact. This can't be undone." Buttons: "Delete organization" (destructive) and "Cancel" (focused by default).

### Timelines

All timelines are newest first by `occurred_at`, then by `id`.

- **Deal**: its own activities and stage changes.
- **Contact**: their own activities, plus activities and stage changes on deals where they are the main contact now. Deal items are labelled with the deal's name.
- **Organization**: activities of the contacts linked to it now, plus activities of the deals linked to it now, each activity once. Each item is labelled with the contact or deal it belongs to (an activity belongs to exactly one, so there are no duplicates).

Because timelines follow current links, a contact who changes organization takes their history with them, and a new main contact sees the deal's history.

Logged activities can be edited and deleted from any timeline they appear on. Stage-change entries show no edit or delete controls, and the API rejects changes to them.

### Funnel

Stage order for the funnel: New < Qualified < Proposal < Negotiation < Won.

- `furthest_stage` on create: the starting stage, or New if created as Lost.
- On each move to an open stage or Won: `furthest_stage = max(furthest_stage, to_stage)`. A move to Lost leaves it unchanged.
- The funnel value at stage S is the sum of current value of every deal whose `furthest_stage` is S or later. So it narrows from New to Won, a won deal counts in every bar, and a lost deal counts up to where it got.
- The funnel also shows the count of deals at each step and the share of New's value that reached each stage.

### Dashboard figures

All "by month" figures use close date and the 12 calendar months ending with the current month (the current month is partial).

- **Revenue won by month**: sum of value of Won deals with close date in each month.
- **Deals won by month**: count of the same.
- **Open pipeline**: count and value of open deals; **expected revenue**: sum of expected revenue of open deals; both also broken down by stage.
- **Recent activity**: the 15 most recent activities of all kinds, including stage changes.
- **Follow-ups**: all overdue (oldest first), then upcoming (soonest first), each with a "Mark done" control.

## API

JSON over HTTP under `/api`. Dates are `YYYY-MM-DD`, timestamps ISO 8601 local time, money in cents. Validation errors return 422 with a message per field, which forms show next to the field.

| Method and path | Purpose |
|---|---|
| `GET /api/meta` | Today's date, stage list with usual probabilities |
| `GET /api/dashboard` | All dashboard figures in one response |
| `GET /api/search?q=` | Up to 5 organizations, 5 contacts and 5 deals whose name contains `q` (case-insensitive) |
| `GET/POST /api/organizations`, `GET/PUT/DELETE /api/organizations/{id}` | List (with contact and deal counts), create, read (with contacts and deals), update, delete |
| `GET /api/organizations/{id}/delete-impact` | Counts for the confirm dialog |
| `GET /api/organizations/{id}/timeline` | Combined timeline |
| `GET/POST /api/contacts`, `GET/PUT/DELETE /api/contacts/{id}` | As above; list takes `?status=` |
| `GET /api/contacts/{id}/delete-impact`, `GET /api/contacts/{id}/timeline` | |
| `GET/POST /api/deals`, `GET/PUT/DELETE /api/deals/{id}` | As above; PUT with a new stage goes through `move_deal` |
| `GET /api/deals/{id}/delete-impact`, `GET /api/deals/{id}/timeline` | |
| `POST /api/deals/{id}/move` | Body: `{stage, before_deal_id \| null, lost_reason?}`. Places the deal just above `before_deal_id`, or at the bottom if null |
| `GET /api/pipeline` | Open deals, plus Won and Lost deals closed in the last 90 days, in position order, with board and column totals |
| `POST /api/activities`, `PUT/DELETE /api/activities/{id}` | Log, edit, delete; PUT and DELETE refuse stage changes (409) |
| `POST /api/activities/{id}/done` | Body: `{done: true \| false}` |

Lists return every row (at most about 1,000); tables search, sort and page in the browser, which keeps them instant.

## Screens

### Layout

- **Sidebar** (left, 232px, white panel, full height): wordmark at the top, then Dashboard, Pipeline, Deals, Organizations, Contacts, each with a lucide icon. The current page has a pale Sea Green pill behind it and Midnight bold text.
- **Header** (top of the content area, no rule line under it): the page title on the left, the search box in the middle-right (`Search organizations, contacts and deals`, shortcut `/` or `Ctrl+K`), and the page's main action ("New deal") on the right.
- **Content**: page background `#F0F4F5`, white rounded panels (12px radius, soft shadow, no outline), 24px gutters. Designed for 1280 to 1920px wide; works down to 1024px.

### Header search

A cmdk command palette. Results grouped under Organizations, Contacts and Deals, each showing the name and one detail (industry; organization and status; stage and value). Arrow keys move, Enter opens the record, Escape closes. "No matches for 'xyz'" when empty.

### Dashboard

Top to bottom:

1. **Four stat tiles**: Revenue won (12 months), Deals won (12 months), Open pipeline (value, with deal count), Expected revenue. Numbers in JetBrains Mono, large; each has a small sparkline or comparison line where it helps ("$84.2k this month").
2. **Revenue won by month**: line chart with a soft area fill (the brand's one allowed gradient on this page), Sea Green line, month labels "Jan 26".., tooltip with exact value and deal count. Takes two thirds of the row.
3. **Deals won by month**: bar chart, Cerulean bars, the remaining third.
4. **Pipeline**: two parts side by side.
   - *Funnel* (All deals): horizontal bars, one per stage from New to Won, centred so they taper, each in its stage colour, labelled with value, count and percent of New.
   - *Open pipeline by stage*: a single stacked bar of open value across New to Negotiation in stage colours, with a table of each stage's deals, late deals, value and expected revenue, and a total (see decision 28).
5. **Follow-ups** and **Recent activity**, side by side.
   - Follow-ups: "Overdue" group first, each row with a Raspberry "Overdue" badge and days overdue, then "Upcoming". Each row: checkbox "Mark done", description, the contact or deal (link), follow-up date. Marking done animates the row out and updates counts.
   - Recent activity: icon by kind, description or "Moved from Proposal to Negotiation", the record it belongs to (link), and relative-plus-absolute time ("2 days ago, 20 Dec 2026").

Figures refresh whenever data changes (TanStack Query invalidation), so marking a deal won or adding a follow-up shows up at once.

### Tables (Organizations, Contacts, Deals)

Shared table component built on TanStack Table:

- Search box above the table filtering on the visible text columns.
- Sortable column headings (click or Enter; `aria-sort` set; arrow icon shows direction).
- Pagination: 25 rows a page, "1-25 of 312", previous/next and page size (25, 50, 100).
- "New organization" / "New contact" / "New deal" button top right.
- Each row: the name links to the record page; a row menu (Radix dropdown) with Edit and Delete. Row is not one big click target, so keyboard users can reach each control.
- Empty states: "No contacts match 'xyz'." with a "Clear search" button.

Columns:

- **Organizations**: Name, Industry, Website, Contacts, Open deals, Open value.
- **Contacts**: Name, Organization, Job title, Email, Phone, Status. Above the table, a status filter as a segmented control: All, Leads, Qualified, Customers, each with its count.
- **Deals**: Name, Organization, Main contact, Stage (coloured badge), Value, Probability, Expected, Close date. Late deals show a Raspberry "Late" badge next to the close date, with a clock icon.

Money, percentages and dates are right-aligned in JetBrains Mono with tabular figures.

### Record pages

Two-column layout: details panel on the left (one third), linked records and timeline on the right.

- **Organization**: details (website as link, industry, notes), Edit and Delete buttons; then Contacts panel (name, job title, status) and Deals panel (name, stage, value, close date) each with a "New" button that pre-fills the organization; then the combined timeline.
- **Contact**: details, status badge, organization link (or "No organization"), Edit and Delete; their deals as main contact; "Log activity"; timeline.
- **Deal**: name, stage badge, value, probability, expected revenue, close date (with Late badge), organization link, main contact link, lost reason if Lost; a stage selector to move it (same rules as the pipeline); Edit and Delete; "Log activity"; timeline.

### Timeline

A vertical list, newest first. Each item: kind icon in a small tinted circle (note, call, email, stage change), the description, the record it belongs to where relevant ("on deal Acme renewal"), and the time. Follow-up items show the follow-up date and a "Done" checkbox; overdue ones show the Overdue badge. Logged items have an Edit and Delete menu; stage changes don't, and have a distinct look (stage colours of from and to, e.g. a Marigold dot, arrow, Coral dot).

"Log activity" opens a dialog: Type (note, call, email, as a segmented control), Description, Date and time (defaults to now), Follow-up date (optional).

### Pipeline

- Six columns, New to Lost, each headed by the stage name, a stage-coloured dot, the deal count, total value and expected revenue. Won and Lost columns say "Closed in the last 90 days".
- Above the board: total value and expected revenue of open deals.
- **Card**: deal name, organization (or "No organization"), main contact, value, close date. A late card shows the Late badge and a Raspberry clock icon. Card is a white panel with the stage colour only as a small dot, keeping the board calm.
- **Drag**: dnd-kit sortable across columns. A card can be dropped anywhere in any column and stays there (the move is sent with `before_deal_id`). The UI updates optimistically, so totals change as soon as the card lands, and rolls back with an error toast if the save fails.
- **Keyboard**: each card is focusable. Space picks it up, arrow keys move it within and across columns, Space drops, Escape cancels (dnd-kit's keyboard sensor, with screen reader announcements). Each card also has a "Move to" menu listing the other stages, which places it at the top of that column.
- **Dropping on Lost** opens the lost-reason dialog: "Mark Acme renewal as lost?", an optional "Reason" field, "Mark as lost" and "Cancel".
- **Add**: a "+ Add deal" button at the foot of each column opens the deal form with that stage set; the new deal goes to the top of the column.
- Clicking a card opens the deal page.

### Forms

Radix dialogs for create and edit, with React Hook Form and Zod:

- Every field has a visible label; required fields marked "Required" in the label text, not with colour alone.
- Errors appear under the field on blur and on submit, in Raspberry ink with an icon, and the first invalid field gets focus. Messages are plain: "Enter a name", "Enter a valid email, like sam@example.com", "Enter a value of 0 or more", "Enter a probability from 0 to 100".
- Organization and main contact pickers are searchable selects. The main contact picker lists only the chosen organization's contacts and is disabled with the hint "Choose an organization first" until one is chosen.
- Value has a "$" prefix and accepts whole dollars; probability a "%" suffix, pre-filled from the stage and updated when the stage changes.
- Save shows a toast ("Deal saved"); Escape or Cancel closes without saving.

## Visual design

### Fonts

- Instrument Sans for everything by default: 14px body, 13px table text, 600 weight headings (page titles 24px, panel titles 16px).
- JetBrains Mono for money, percentages, counts, dates in tables and IDs, with tabular figures.
- Instrument Serif, used sparingly: the dashboard greeting line ("Good morning. Here's how sales are going.") and empty-state messages.

### Colours

Brand colours, and the ink variants this spec adds for text (concern 1):

| Name | Fill | Text on fill | Ink on white (text, icons) |
|---|---|---|---|
| Sea Green (primary) | `#06D6A0` | Midnight | `#037A61` |
| Marigold | `#FFC145` | Midnight | `#8A5A00` |
| Coral | `#F78C6B` | Midnight | `#B4492A` |
| Cerulean (information) | `#118AB2` | white only at large sizes | `#0B6E8F` (white text on it for buttons) |
| Raspberry (alert) | `#EF476F` | white only at large sizes | `#C9264F` (white text on it for buttons) |
| Midnight (ink) | `#073B4C` | white | body text |

- Page `#F0F4F5`, panels white.
- Secondary text: `#51767F` (about 4.9:1 on white).
- Primary button: Sea Green fill, Midnight text. Destructive button: `#C9264F` fill, white text. Secondary button: Midnight 6% tint fill.
- Badges: 15% tint of the stage colour with the matching ink for text.
- Focus ring: 2px Cerulean ink `#0B6E8F` with a 2px white gap, on every focusable element.
- Charts: series in brand order (Sea Green, Marigold, Coral, Cerulean, Raspberry); stage visuals use the stage colours from concern 2.
- No single-edge borders, no rule lines across the top of the page, gradients only on the revenue chart's area fill.

### Tone

Plain business English, short labels, no exclamation marks: "New deal", "Log activity", "Mark done", "Delete contact". Money always with its currency (concern 10). Dates as "22 Dec 2026".

## Accessibility

- Everything works by keyboard: tab order follows the layout, dialogs trap and return focus, menus use arrow keys, the pipeline uses dnd-kit's keyboard sensor plus the "Move to" menu.
- Every form field has a `<label>`; icon-only buttons have `aria-label`.
- Text contrast at least 4.5:1 (3:1 for large text); status never shown by colour alone.
- Charts have a text summary and an accessible table alternative (visually hidden).
- Sortable headers set `aria-sort`; toasts are announced via an `aria-live` region.

## Sample data

Generated by `backend/seed.py` from fixed lists with a fixed random seed, with every date relative to the day it is loaded:

- 25 organizations across 8 or more industries (software, manufacturing, healthcare, retail, logistics, finance, education, hospitality), with realistic made-up names, websites and notes.
- 80 contacts: roughly 40% leads, 25% qualified, 35% customers; about 10 leads with no organization.
- 60 deals: about 30 open spread across the four open stages with close dates in the next 1 to 4 months, 5 of them late; 18 Won and 10 Lost with close dates across the past 12 months (a few in the last 90 days so the board's Won and Lost columns aren't empty); values from $2,000 to $150,000.
- Each deal's stage-change history walks it from New to its stage with plausible dates, some lost deals with a reason; `furthest_stage` set to match.
- About 200 activities across contacts and deals, with about 8 follow-ups overdue and 10 upcoming, the rest done or without follow-ups.

The seed checks its own output against the business rules (main contacts belong to the deal's organization, probabilities match stages unless deliberately overridden on a few deals), and a pytest test does the same.

## Testing

`npm test` runs all three suites, each against its own database.

- **pytest** (`backend/tests/`): stage probabilities, `move_deal` (Won, Lost, reopen, close date, contact status, lost reason, positions), expected revenue, the funnel, late deals, overdue and upcoming follow-ups, main contact rules and their clearing, each delete rule, timeline membership and no duplicates, dashboard months, the 90-day board filter, validation errors, the seed's consistency, and the reset backup.
- **Vitest** (`frontend/src/**/*.test.ts(x)`): money, date and percentage formatting; late/overdue helpers; form validation schemas; the table component's sort, search and paging.
- **Playwright** (`e2e/`), using installed Chrome, with `ACCOUNTABLE_TODAY` fixed and a fresh seeded database:
  1. Start: dashboard loads with sample data; every section has data.
  2. CRUD: add, search, sort, edit and delete an organization, a contact and a deal; refresh and see the changes; delete confirmations show the right consequences; header search opens each kind.
  3. Links: contact status filter; record pages show linked records; organization timeline shows each activity once.
  4. Pipeline: drag to another column updates stage and probability in the deals table; Won sets close date and makes the contact a customer; Lost asks for a reason; reorder within a column survives refresh; totals update on drop; add in a column; late card stands out; old Won/Lost deals hidden; keyboard move works.
  5. Timelines: logged activity and follow-up appear newest first; stage-change entries appear; deal activity appears on the main contact's timeline; follow-ups show as upcoming/overdue until marked done.
  6. Dashboard: figures match the seeded data; marking a deal won and adding a follow-up change them.
  - Every Playwright test fails on any browser console error.

## Definition of done

As `intent.md` success criteria 1 to 9, including the end-to-end walkthrough by the coding agent in a real browser, by mouse and keyboard, with screenshots of every screen shared for the product owner's sign-off. `docs/STATUS.md` is updated with how to run the app and what's done.
