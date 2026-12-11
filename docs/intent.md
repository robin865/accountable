# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Six sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month (covering the last 6–12 months), the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing the current total deal value in each stage (a snapshot across New, Qualified, Proposal, Negotiation and Won), the latest 10 recent activity items (both user-logged activities and automatic stage changes, with a link to view all activities), and all open follow-ups (both overdue — strictly before today — and upcoming, including due today), which can be marked done inline directly from the dashboard. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts, deals, and a rolled-up activity timeline across all of its contacts and deals (newest first), and quick-add a new contact, deal, or activity linked to that organization's records.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization (if any), deals where they are the main contact, and a timeline of everything that has happened with them, including activities logged on deals where they are the main contact.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open with an expected close date strictly before today (`< today`) stands out as overdue, in the table and on its pipeline card; deals with no close date are not overdue.
- **Pipeline**: the deals as cards on a board, one column per stage across all six stages (New, Qualified, Proposal, Negotiation, Won and Lost). Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves.
- **Activities**: the full chronological activity log across the entire CRM (newest first), combining user-logged notes, calls, emails, and automatic read-only deal stage changes, with search and filters by type, organization, and follow-up status, plus inline logging, editing, deleting, and follow-up completion.

A top-bar global search provides instant grouped results across organizations (name, industry), contacts (name, email, job title) and deals (name), jumping straight to any selected record. In addition, every table has its own search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting always opens a confirmation dialog first that states the exact counts of linked records that will be deleted or unlinked:
- Deleting an **Organization** cascade-deletes its contacts, deals and all of their activities.
- Deleting a **Contact** unlinks any deals where they are the main contact (leaving those deals intact with no main contact), deletes activities linked *only* to that contact, and clears the contact link on dual-linked activities so they remain on the deal.
- Deleting a **Deal** deletes activities linked *only* to that deal and clears the deal link on dual-linked activities so they remain on the contact.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. An activity can link to a contact, a deal, or both (at least one is required), and activities logged on a deal also appear on its main contact's timeline. A follow-up shows on the dashboard as a task until it's marked done (either inline on the dashboard or on the contact/deal). User-logged activities can be edited and deleted too. When a deal moves to another stage, including Won or Lost, a read-only system audit entry such as "Moved from Proposal to Negotiation" appears automatically in its timeline and in the dashboard's recent activity (these stage-change entries cannot be edited or deleted).

### Four kinds of record

- **Organization**: a company we do business with. Required: name. Optional: website, industry and notes. An organization has many contacts and many deals. Duplicate organization names (trimmed, case-insensitive) are allowed, but the UI warns the user when a duplicate is detected.
- **Contact**: a person we deal with. Required: name and status (lead, qualified or customer; defaults to lead). Optional: email, phone, job title and the organization they belong to. A lead is a contact with the lead status, so there's no separate list of leads. Duplicate contact emails (trimmed, case-insensitive) are allowed, but the UI warns the user when a duplicate is detected.
- **Deal**: a potential sale. Required: name, the organization it is with, stage (New, Qualified, Proposal, Negotiation, Won or Lost) and value in whole US dollars (`>= 0`). Optional: main contact (filtered to contacts belonging to the chosen organization, and cleared if the organization changes) and expected or actual close date. Probability of close (`0–100%`) auto-fills from each stage's default — New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0% — and a deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes. Moving a deal to Won or Lost automatically sets its actual close date to today; moving a closed deal back to an open stage keeps its close date intact and editable.
- **Activity**: something that happened, or needs to happen, with a contact, a deal, or both. Required: type (note, call or email), description and at least one link (contact and/or deal). Optional: follow-up date and whether it's done; when it happened defaults to the current time. Overdue follow-ups are those strictly before today (`< today`).

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts: organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen.

## Affected users and systems

- One salesperson, using Accountable on their own computer every day, managing up to a few hundred organizations, contacts and deals. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use — all fonts, icons and assets are bundled locally with no external CDN dependencies.
- Designed for modern desktop browsers (Chrome primary) at a minimum viewport width of 1280px.
- Built to stay responsive for up to a few hundred organizations, contacts and deals (server-side pagination is not required in the MVP).
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.
- Validation and data integrity: deal values are whole US dollars (`>= 0`) and probabilities are `0–100%`; duplicate organization names and contact emails (trimmed, case-insensitive) are allowed with a visible warning.
- Desktop keyboard ergonomics: `Esc` closes modals and dialogs, `Enter` submits forms, and `/` or `Cmd/Ctrl+K` focuses the global search bar.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Success criteria

1. Someone non-technical can start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen, with no internet connection required.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by per-table search or top-bar global search (jumping directly to any matching record), sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting confirms first with exact counts of linked records that will be deleted or unlinked, and follows the cascade/unlink rules (organization cascades to contacts/deals/activities; contact unlinks deals and preserves dual-linked activities on surviving deals; deal preserves dual-linked activities on surviving contacts). The reset command brings back the sample data.
3. Contacts can be filtered by status, optional relationships work (contacts without an organization, deals without a main contact, deal main contact filtered to the deal's organization), organization pages support quick-adding pre-linked contacts and deals, and each record's page shows all records it's linked to (including deals on a contact's page).
4. Dragging a deal across any of the six columns on the pipeline changes its stage and updates its probability of close to that stage's default (setting its actual close date to today when moved to Won or Lost, and preserving its close date as editable if moved back to an open stage), and the deals list shows the updated values. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and open deals with a close date `< today` stand out as overdue.
5. An activity or follow-up logged on a contact, a deal, or both appears in its timeline, newest first (with deal activities also appearing on the deal's main contact timeline, all organization contact/deal activities rolled up on the organization's timeline, and every entry searchable and filterable on the global Activities page), and so does a read-only audit entry for each change of stage. All open follow-ups show on the dashboard as upcoming (including due today) or overdue (`< today`) and can be marked done inline.
6. The dashboard's figures (including the 6–12 month won deals and revenue chart, current-stage sales funnel snapshot across New through Won, and latest 10 recent activities) match the data, and they reflect a deal marked won or a new or completed follow-up.
7. Every screen handles empty states (no records or no search matches), inline form validation for required fields, trimmed case-insensitive duplicate organization name / contact email warnings, desktop keyboard ergonomics (`Esc`, `Enter`, `/` or `Cmd/Ctrl+K`), and clear error feedback if the backend API is unavailable.
8. Every screen is sharp, modern and professional, and follows the brand at desktop widths (`>= 1280px`). The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
9. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
