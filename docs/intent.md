# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month over the last 12 months (a rolling year ending with the current month, by close date), the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage (the value of every deal that got at least that far, so it narrows from New to Won: a deal counts in every stage up to the furthest it has reached, and a lost deal up to the furthest it reached before it was lost; a deal counts as having reached the stage it was created at, or New if it was created as Lost; the funnel covers every deal, whenever it closed), recent activity, and the follow-ups that are coming up or overdue. A follow-up not yet done is overdue once its date has passed, and upcoming otherwise, however far ahead it is. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts, its deals and a combined timeline of the activities of its contacts and deals. Each activity appears once, labelled with the contact or deal it belongs to. The timeline covers the contacts and deals linked to the organization now, so a contact who moves to another organization takes their history with them.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them, including activities logged on deals where they are the main contact.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card. A deal left without an organization (see Deleting) shows "No organization", and an organization must be chosen the next time its form is saved. Until then it can still be moved between stages on the pipeline.
- **Pipeline**: the deals as cards on a board, one column per stage. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The Won and Lost columns show only deals closed in the last 90 days; older ones stay in the Deals table. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves.

A search box in the header finds organizations, contacts and deals by name from any screen, and opens the one picked.

Every table has a search box, columns you can sort by clicking their headings, pagination, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting asks first, and says what will happen to the records linked to the one being deleted.

### Deleting

- Deleting an organization keeps its contacts and deals, with no organization. Its deals also lose their main contact, since a main contact must have an organization.
- Deleting a contact keeps the deals where they were the main contact, with no main contact. The contact's own activities are deleted with them.
- Deleting a deal deletes its activities, including its stage-change entries.

### Activities and stage changes

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. A follow-up shows on the dashboard as a task until it's marked done, which can be done from the dashboard or from the timeline. Activities can be edited and deleted too. An activity logged on a deal also appears in the timeline of the deal's main contact.

When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself. Like other deal activity, it also appears on the main contact's and the organization's timelines. Stage-change entries are a record of what happened, so they can't be edited or deleted; they go only when their deal is deleted. Moving a deal to Won or Lost also sets its close date to today, which can still be edited. Moving a deal to Won makes its main contact a customer. Moving a deal to Lost asks for an optional reason, which is shown in the stage-change entry and on the deal while it is Lost; cancelling that question leaves the deal where it was. Moving a deal from Won to Lost, or Lost to Won, also sets its close date to today, and its main contact stays a customer. A Won or Lost deal can be moved back to an open stage: it takes that stage's probability and gets a stage-change entry, and its close date, its main contact's status and any lost reason stay as they were.

On the pipeline, a card's stage can also be changed without dragging, so the board works by keyboard.

### Dates in the past and the future

A date has to make sense for what it records, and the form says so if it doesn't:

- **When an activity happened** can be in the past, so Friday's call can be logged on Monday, but not in the future. Something still to do is a follow-up.
- **A follow-up date** is today or later.
- **An open deal's close date** is when it's expected to close, so it is today or later.
- **A Won or Lost deal's close date** is when it closed, so it is today or earlier. It can be put in after the fact, and the dashboard counts the deal in the month it closed. The stage-change entry still shows when the deal was moved.

These apply when a date is entered or changed. A date that was right when it was saved never stops the rest of a record being edited, such as the value of a deal that is now late or the description of an overdue follow-up. A deal reopened from Won or Lost keeps its close date, so it can show as late until a new one is chosen.

### Four kinds of record

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, the organization they belong to (optional, so a lead can be just a person), and a status (lead, qualified or customer). A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name, the organization (required) and the main contact (optional, but if set they must have an organization and it must be the deal's, so only that organization's contacts can be picked) it is with, its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, and its expected or actual close date (required). Each stage has a usual probability of close: New 10%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%. A deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes. If the main contact moves to another organization or is left with none, or the deal's organization changes, the deal's main contact is cleared, and the form says so before saving.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened (date and time, so timelines are in the right order), and optionally a follow-up date and whether it's done.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts: organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue. Deals come with the stage-change history that brought them to their stage, so the timelines and the funnel are realistic. Its dates are set relative to the day it is loaded, so the dashboard, late deals and overdue follow-ups look right whenever it starts fresh or is reset.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen. Dates are shown as day, short month and year, such as 22 Dec 2026; timelines add the time, such as 22 Dec 2026, 14:05. Money is shown in US dollars with the dollar sign, such as $48,200, shortened to $48.2k or $1.2M in charts and summary figures. Everything can be used by keyboard, every form field has a label, and text has readable contrast: at least 4.5:1, or 3:1 for large text, using darker shades of the brand colours for text where the brand colours themselves are too light, and never showing a status by colour alone. Forms check their input (required fields, a valid email, a value of zero or more, a probability from 0 to 100%) and say clearly what's wrong.

## Affected users and systems

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- It handles hundreds of records of each kind comfortably (up to about 1,000).
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use. Node and uv must be installed first, as documented; that one command then installs anything else missing and starts the app.
- Nothing is loaded from the internet while it runs: fonts, icons and libraries are bundled. The brand's Google Fonts are bundled from npm packages rather than loaded from Google.
- "Today" (for late deals, overdue follow-ups and close dates) is the computer's local date. Times are the computer's local time, saved without a time zone. That suits one person on one computer, but not a shared, deployed app: see Open questions.
- It works in Chrome and Edge.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch. It asks for confirmation first, which a flag can skip for scripts, and saves a timestamped copy of the old database file before resetting.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Success criteria

1. Someone non-technical, with Node and uv installed, can start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first, and the linked records are kept or deleted as described under Deleting. The header search finds any of them. The reset command asks first, backs up the old data and brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to. An organization's page shows the combined timeline of its contacts and deals, with each activity once.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close (to the stage's usual probability), and the deals list shows both. Moving a deal to Won or Lost sets its close date to today; Won makes its main contact a customer, and Lost asks for an optional reason. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, late deals stand out, and the Won and Lost columns show only deals closed in the last 90 days.
5. A date that makes no sense is refused with a clear message, as described under Dates in the past and the future. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage. One logged on a deal also appears in its main contact's timeline. Follow-ups show on the dashboard as upcoming or overdue until they're marked done.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Before it's called done, the coding agent has used it end to end in a real browser, the way a salesperson would: every section and every action above, by mouse and by keyboard, each screen checked by eye, with no errors in the browser's console. It shares screenshots of every screen, and the product owner gives the final sign-off, including on criterion 7. Passing tests is necessary, but it isn't enough.
9. `npm test` passes (it needs Google Chrome installed as well as Node and uv), with at least one Playwright end-to-end test for each of criteria 1 to 6, and unit tests for the business rules: stage probabilities, expected revenue, the funnel, late deals, overdue follow-ups, Won/Lost and reopening, the main contact rules, and what deleting does to linked records.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
- **Needed before it is deployed or shared: time zones.** A server's clock is usually UTC, so during British Summer Time automatic entries would be an hour behind and "today" would be wrong between midnight and 1am. Proposed, for the product owner to confirm: save times in UTC and show them in each person's own time zone; keep close dates and follow-up dates as plain dates; and work out "today" in one business time zone, Europe/London, so everyone sees the same deals as late. Until then, times logged in the hour the clocks go back, or while travelling with the computer's clock changed, can appear out of order.
