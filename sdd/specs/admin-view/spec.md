# Spec: Admin view

## Description
The admin's supervision area (brief section 4.5, flow step 5). `/admin` ("All tickets") shows every ticket with its
category, status and owner; filters by status, category and owner; a summary of tickets per owner and status; a panel
of unclassified tickets with a retry button; and a "New ticket" dialog that creates a manual ticket, which is
classified and routed like an imported email. The admin corrects a ticket's category from the ticket page
(`/tickets/[id]`); the owner follows the category and the model's proposal is kept.

The server actions for retry and manual creation already exist (`classification-and-import`); the database already
allows the admin to read every ticket and change `category_slug` (RLS, update guard, owner trigger, event log from
`data-and-auth`). This spec adds the UI, the list / summary loaders and one server action for the category change. All
reads and writes use the admin's session client; the service role is used only inside the existing classification
service.

TypeScript behaviour is developed test-first with Vitest, as in the previous specs. Layout follows the approved
prototype (`Admin`, `NewTicket` and `Ticket` artboards).

## Modules involved
- `app/admin/page.tsx` — the admin page (reads `searchParams`), plus client components for the filters, the
  unclassified panel and the new-ticket dialog.
- `app/admin/actions.ts` — existing `retryClassification` and `createManualTicket` (reused; refresh of `/admin`
  added if missing); new `updateTicketCategory` (here or in `app/tickets/actions.ts`, decided in the plan).
- `app/tickets/[id]/page.tsx` + `components/ticket/` — category selector for the admin.
- `lib/tickets/` — pure helpers: filter parsing from search params, filtering, summary counts, admin row view;
  loaders over an injected Supabase client in `queries.ts`.
- `components/admin/` — summary table, filters, ticket table, unclassified panel, new-ticket dialog.
- `docs/functional.md`, `docs/architecture.md` — updated by `/sdd:verify`.
- `README.md` — admin view section; "Work in progress" note updated.
- `scripts/check-rls.ts` — only if a new database behaviour is needed (none is expected).

## Users and permissions
| Role | `/admin` | Change category (`/tickets/[id]`) | Retry / create manual ticket |
|------|----------|-----------------------------------|------------------------------|
| Admin | Full view | Any ticket; cannot clear a category | Yes |
| Owner | Redirected to `/board` (unchanged) | No selector shown; the action refuses | The actions refuse ("Only the admin can do this.") |
| Anonymous | Redirected to `/login` | — | — |

## Requirements

### Ticket list
1. `/admin` lists every ticket the admin can read, newest received first, in a table with: subject (link to
   `/tickets/[id]`) and sender name; received date (Europe/Madrid, short form, e.g. "6 Feb, 11:58"); category with
   its colour, or "Pending review" (low confidence, no category) or "Unclassified" (no category, not low confidence),
   with a dashed marker; owner name or "Unassigned"; status label; model confidence as a percentage (empty when there
   is none).
2. When the admin changed the category, the category cell also says "Corrected, model said <model category>".
3. The table scrolls horizontally inside its box at narrow widths; the page itself never scrolls sideways.
4. The heading area shows "All tickets", the total number of tickets, and the "New ticket" button.

### Filters
5. Three single-select filters: **Status** (All statuses + the four statuses), **Category** (All categories + the
   four categories read from the database + "No category"), **Owner** (All owners + the owners read from the database
   + "Unassigned"). Category and owner options come from the database, never from code.
6. Filters live in the URL as `?status=<status>&category=<slug|none>&owner=<profile id|none>`; changing a filter
   updates the URL and the list is filtered on the server. A filtered URL survives reload and can be shared; the
   selects show the values from the URL.
7. Filters combine with AND. An unknown or malformed value of a parameter is ignored (treated as "all") and never
   reaches the query as raw input.
8. A line shows "Showing N of M". When nothing matches, the table is replaced by "No tickets match these filters." and
   a way to clear the filters.

### Summary
9. A "Tickets by owner and status" table: one row per owner (name with their category colour, in category order),
   plus an "Unassigned" row, and a footer "All owners"; columns New, In progress, Waiting on customer, Resolved,
   Total. Counts cover **all** tickets, regardless of the filters.
10. The summary's grand total equals the number of tickets; each row total equals the sum of its cells.

### Unclassified panel
11. A panel titled "Unclassified" lists the tickets whose `classification_state` is `unclassified`, one at a time as
    a card: subject (link to the ticket), sender name and received date, the stored classification error (or a
    generic "The classifier could not process this email." when there is none) and a "Retry classification" button.
12. Under the card, two small arrow buttons ("Previous unclassified ticket" / "Next unclassified ticket" as
    accessible names) step through the unclassified tickets, wrapping around at the ends. They are not shown when
    there is only one ticket. Order: newest received first, as the list.
13. Retry calls the existing `retryClassification` action; while it runs the button shows "Retrying…" and cannot be
    pressed again. On success the card says the outcome — "Routed to <category>", "Pending review" (low confidence) or
    the action's error — and the page data refreshes, so the ticket leaves the panel when it is no longer
    unclassified, and the summary and list update. A failed retry leaves the ticket in the panel with the new error.
14. When there are no unclassified tickets the panel is not shown.

### New ticket
15. "New ticket" opens a modal dialog (focus moves into it, Escape and a "Cancel" button close it, focus returns to the
    button) with the fields Sender name, Sender email, Subject and Message, bound to the existing `createManualTicket`
    action through `useActionState`.
16. Invalid input shows each field's error next to it (messages from `parseManualTicket`), keeps the typed values and
    creates nothing. Inputs carry the same maximum lengths as the validator.
17. While submitting, the submit button shows "Creating…" and cannot be pressed again (classification may take up to
    ~30 s).
18. On success the dialog shows the outcome — "Routed to <category> — <owner>", "Pending review — not assigned" or
    "Created, but not classified yet. You can retry it from the Unclassified panel." — with a link to the new
    ticket and a button to close; the list, summary and panel refresh. A creation error shows the action's message.

### Category correction (ticket page)
19. On `/tickets/[id]`, the admin (only) sees a "Category" selector with the four categories (from the database),
    the current one selected; for a ticket without category the selector has no selection and a prompt ("Choose a
    category"), and for a pending-review ticket the model's suggestion is pointed out.
20. Saving a new category calls a server action `updateTicketCategory(ticketId, categorySlug)` that: requires the
    admin role (else "Only the admin can do this."); validates the id (UUID) and that the slug is one of the
    categories in the database, without touching tickets otherwise; updates `category_slug` with the admin's session
    (the trigger moves the owner and logs the event); and returns a generic error on failure, never a database
    message. Choosing the current category does nothing.
21. After a save the page shows the new routing slip (category, new owner, "Model suggested: <model category>" when
    different) and the history line "Category changed from X to Y — <admin name>"; `model_category_slug` is unchanged.
    The ticket appears on the new owner's board and leaves the old owner's.
22. The selector shows "Saving…" while saving, and on error keeps the previous category and shows "The category could
    not be saved."

### General
23. All UI copy in English; layout and colours follow the approved prototype (sorting-office palette, Overpass,
    category colours, dashed outline for unassigned / unclassified). Works at phone width: summary and table scroll in
    their boxes, filters stack, the dialog fits the screen.
24. Pages that read the session keep the Cache Components rules (`instant = false`, blocking on request data).
25. Filter parsing, filtering, summary counts, admin row view (category / pending / unclassified / corrected labels),
    panel navigation, the dialog's states and the category action's validation have unit or component tests seen
    failing first. Supabase, `next/headers`, `next/navigation`, `next/cache` and server actions are mocked; no network.

## Scenarios
### 1: Admin supervises
- Given 50 tickets: Lucía Ferrer 13, Marc Oliver 12, Irene Salas 13, Dani Pons 11, and 1 unassigned
- When the admin opens `/admin`
- Then the summary shows those row totals, a grand total of 50 and per-status columns that add up; the list shows 50
  rows newest first and "Showing 50 of 50"

### 2: Filtering by URL
- Given the admin is on `/admin`
- When they choose Status "In progress" and Owner "Marc Oliver"
- Then the URL becomes `/admin?status=in_progress&owner=<Marc's id>`, only Marc's in-progress tickets are listed, the
  summary still counts all 50, and reloading the URL shows the same result

### 3: Invalid filter values
- When the admin opens `/admin?status=closed&owner=not-a-uuid`
- Then both filters are ignored and all tickets are listed

### 4: Stepping through and retrying unclassified tickets
- Given three unclassified tickets: "Consulta" (Laura Gil), "anular" (Toni Marí) and "Re: FW: pregunta" (Pau Ribas),
  each with a "The model did not answer within 30 seconds." error
- When the admin presses the next arrow twice and then "Retry classification" on "anular", and the model answers
  "bookings" with confidence 0.91
- Then the card says "Routed to Bookings and changes", the page refreshes, the panel holds two tickets, "anular" is
  listed under Bookings and changes / Lucía Ferrer, and the Unassigned summary row drops by one

### 5: Retry fails again
- Given the classifier times out
- When the admin retries an unclassified ticket
- Then the ticket stays in the panel with the new error

### 6: Creating a manual ticket
- When the admin opens "New ticket", enters "Elena Ruiz", "elena@agencia-demo.example", "Invoice missing VAT
  number", a message, and submits; the model answers "billing" with confidence 0.95
- Then the dialog says "Routed to Billing and payments — Marc Oliver" with a link to the ticket, and after closing it
  the ticket is first in the list as a manual ticket with status New

### 7: Invalid manual ticket
- When the admin submits the dialog with an empty subject and the email "elena@"
- Then "Enter a subject." and "Enter a valid email address." appear next to those fields, the other values are kept
  and no ticket is created

### 8: Correcting a category
- Given MAIL-011 "URGENTE no puedo cancelar y vence hoy" classified as Access and tech support (Dani Pons)
- When the admin opens it and chooses "Bookings and changes"
- Then the slip shows Bookings and changes — Lucía Ferrer, "Model suggested: Access and tech support", the history
  shows "Category changed from Access and tech support to Bookings and changes — Nomadia admin", the list shows
  "Corrected, model said Access and tech support", and the ticket is on Lucía's board, not Dani's

### 9: Owner and tampered calls
- Given a signed-in owner
- When they open `/admin`, or call `updateTicketCategory`, `retryClassification` or `createManualTicket` directly
- Then they land on `/board`, and every action returns "Only the admin can do this." without touching the database;
  the admin calling `updateTicketCategory` with an unknown slug or a non-UUID id gets an error and nothing changes

## Acceptance criteria
- [x] AC-1: The list shows every ticket newest first with subject link, sender, date, category / "Pending review" /
      "Unclassified", "Corrected, model said …", owner / "Unassigned", status and confidence (unit test of the row
      view; component test of the table; browser check with real data).
- [x] AC-2: Filters are read from and written to the URL, combine with AND, ignore invalid values and offer "No
      category" / "Unassigned" (unit tests of parsing and filtering; component test of the filter bar; browser reload
      check).
- [x] AC-3: Empty result shows the message and a way to clear the filters; "Showing N of M" is correct (component
      test).
- [x] AC-4: The summary counts all tickets per owner and status, with Unassigned row and totals, independent of the
      filters (unit test of the counts; component test).
- [x] AC-5: The unclassified panel shows one ticket with error and retry, arrows step and wrap, arrows hidden for one
      ticket, panel hidden for none (component tests).
- [x] AC-6: Retry shows pending state, then the outcome, and refreshes the data; a failed retry keeps the ticket
      (component test with mocked action; browser check if an unclassified ticket can be produced, e.g. a temporary
      `CHECK-*` ticket).
- [x] AC-7: The new-ticket dialog opens and closes accessibly, shows field errors with values kept, a pending state
      and the three outcomes with a link (component tests); a real manual ticket is created and routed in the browser.
- [x] AC-8: `updateTicketCategory` rejects non-admins, invalid ids and unknown slugs without updating, ignores the
      current category, never leaks database messages and refreshes the page (unit tests).
- [x] AC-9: The category selector appears only for the admin and saving it updates the slip, owner and history while
      keeping the model suggestion (component test; browser check, then restore the original category).
- [x] AC-10: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run check:rls` pass; new tests
      were seen failing first (TDD log in STATE.md).

## Assumptions
- No database migration: RLS, the update guard (admin may change `category_slug` but not clear it), the owner trigger
  and the event log already support the correction.
- Low-confidence tickets without category ("Pending review") are not in the Unclassified panel: they appear in the
  list (category "Pending review", owner "Unassigned", reachable with Category "No category" or Owner "Unassigned")
  and are routed by setting the category on the ticket page. The panel is only for classifier failures, as in the
  prototype. (The section 9 optional "flag low confidence" is therefore partly covered by the list label.)
- The "No category" filter matches both unclassified and pending-review tickets; there is no separate
  classification-state filter.
- The prototype's "Import emails" button is left out: the brief accepts a documented script, and `npm run
  import:emails` already exists and is idempotent.
- No pagination, search or column sorting: the dataset is ~50 tickets; the list loads all rows (filters applied in the
  query or in memory, decided in the plan).
- The arrows show no position counter ("2 of 3"), matching the prototype; the panel title does not show a count.
- Correcting a category does not change the ticket's status; a ticket set from "Pending review" keeps its status
  (normally New) and enters the owner's board there.
- No bulk retry and no "retry all": unclassified tickets are retried one at a time.
- Owners are listed in the summary and filter in category order; an owner with no tickets still has a row of zeros.
- Context7 is not authorised in this session; Next.js APIs (search params, `useActionState`, `refresh`) are checked in
  the bundled docs during the plan.

## Out of scope
- Accuracy screen, real-time updates, changing a category's owner, model summaries and other section 9 optionals.
- Import button in the UI, bulk actions, pagination, free-text search, CSV export.
- Editing or deleting tickets, changing sender / subject / body.
- Deployment (`deploy-and-delivery`).

## Deviations
Behaviour meets the acceptance criteria. Differences from the spec or design:

- The unclassified panel keeps only the last retry's outcome (one string, not a record per ticket). The line stays
  until another retry, also across filter changes and navigations, so an emptied panel can remain visible
  (requirement 14).
- "Open ticket" also closes the dialog, so it is not left open when the page is kept in memory.
- The retry and category controls show their generic error when the request itself fails.
- The browser check (T12) was run by the assistant alone; the category correction was made on a temporary ticket, not
  on `MAIL-011` (scenario 8). The row totals of scenarios 1 and 4 are illustrative and differ from the real data.

Fixed after the code review, both MEDIUM findings:

- The filter bar holds the chosen values in `useOptimistic` while the page loads, so a second choice keeps the first.
- The `error` state of `createManualTicket` also returns the typed `values`, and the form keeps them (design.md had
  that variant unchanged).

Open LOW issues from the code review, not fixed in this spec:

- LOW: a failed create request is not caught and reaches the error boundary; Cancel and Escape do not stop a creation
  in progress; browser Back can leave the dialog open; "Retrying…" shows on whichever card is visible; the empty list
  blames the filters even when none are set, and `hasFilters` is otherwise unused.
