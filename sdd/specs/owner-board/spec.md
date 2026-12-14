# Spec: Owner board

## Description
The owner's working area (brief section 4.4, flow step 4): each owner signs in and sees a kanban board with only
their tickets, in four columns — New, In progress, Waiting on customer, Resolved. They move a ticket between columns
by dragging it (with mouse, touch or keyboard) and the change is saved, so it is still there after a reload. Each card
shows subject, sender and date; opening it shows the full original email, the classification result (category,
confidence, reason, model suggestion), the status and the change history.

The ticket detail is a page shared with the admin (`/tickets/[id]`): this spec delivers it read-only for the
classification plus the status control; `admin-view` adds the admin's category correction and the ways to reach it
from the ticket list.

Access is already enforced by the database (RLS and the update guard from `data-and-auth`): this spec reads and
writes through the user-session client and relies on it, never on the service role.

TypeScript behaviour is developed test-first with Vitest, as in the previous specs.

## Modules involved
- `app/board/page.tsx` (+ client board component) — the kanban.
- `app/tickets/[id]/` — layout (signed-in gating, any role), detail page, not-found page.
- A server action to change a ticket's status (e.g. `app/tickets/actions.ts`), used by the board and the detail page.
- `lib/tickets/` — pure helpers: grouping and ordering cards by status, status labels, date formatting, building the
  history timeline; data-loading functions over an injected Supabase client.
- `components/` — shared pieces (status labels, category colour marker, routing slip) styled to the approved design.
- `package.json` — `@dnd-kit` dependency.
- `docs/functional.md`, `docs/architecture.md` — updated by `/sdd:verify`.
- `README.md` — short note on the board and the detail page.
- `scripts/check-rls.ts` — only if a new database behaviour is needed (none is expected).

## Users and permissions
| Role | `/board` | `/tickets/[id]` | Change status |
|------|----------|-----------------|---------------|
| Owner | Their own board | Only tickets assigned to them; any other id → not found | Only their own tickets |
| Admin | Redirected to `/admin` (unchanged) | Any ticket, including unclassified ones | Any ticket |
| Anonymous | Redirected to `/login` | Redirected to `/login` | — |

## Requirements

### Board
1. `/board` shows four columns in this order: **New**, **In progress**, **Waiting on customer**, **Resolved**, mapped
   to `new`, `in_progress`, `waiting_customer`, `resolved`. Each column shows its label and its ticket count; an empty
   column shows an empty-state message.
2. The board lists exactly the tickets the signed-in owner can read (assigned to them), loaded with their session;
   it never lists another owner's ticket or an unassigned one.
3. Within a column, cards are ordered by received date, newest first.
4. Each card shows at least the subject, the sender name and email, and the received date in Europe/Madrid
   (e.g. "6 Feb, 11:58"), plus the external id when present (e.g. `MAIL-012`). Long subjects and emails wrap without
   breaking the layout.
5. The heading shows the name of the category (or categories) the owner is responsible for, read from the database,
   with its category colour, and the total number of their tickets.
6. Clicking (or pressing Enter on) a card opens `/tickets/[id]`; a drag does not count as a click.

### Moving tickets
7. The owner can drag a card to another column with the mouse, touch, or the keyboard (via `@dnd-kit`), with a
   visible drop target; dropping it on its own column changes nothing and makes no request.
8. A drop moves the card at once (optimistic update) and saves the new status through a server action using the
   owner's session. After a reload the card is in the new column.
9. If the save fails (network or database error, or the ticket is no longer visible to the owner — e.g. the admin
   reassigned it meanwhile), the card returns to its previous column and a short message is shown
   ("The status could not be saved." / "This ticket is no longer assigned to you."); the board then reloads its data.
10. The status server action validates its input — a ticket id (UUID) and one of the four statuses — and rejects
    anything else without touching the database. It requires a signed-in user with a profile; authorisation is left
    to RLS and the update guard (an owner's update of another owner's ticket changes no row and is reported as "no
    longer assigned"). It never returns database or provider messages.
11. Every saved status change is recorded in `ticket_events` with the acting user (existing trigger); this spec adds
    no other write path.

### Ticket detail (`/tickets/[id]`)
12. Accessible to any signed-in user with a profile; a malformed id, a missing ticket and a ticket the user cannot
    read all show the same "Ticket not found" page (existence is not revealed).
13. Shows the original email unchanged: subject, sender name and email, received date and time (Europe/Madrid, long
    form), source (support inbox with its external id, or manual ticket) and the full body with its line breaks, in
    the email typeface. The body is rendered as text, never as HTML.
14. Shows the classification as a "routing slip":
    - **classified / category set**: category name and colour, owner name, model confidence as a percentage, the
      model's reason, and the category the model suggested (which differs from the effective one if the admin
      corrected it);
    - **low confidence without category** (admin only): the model's suggestion, confidence and reason, marked
      "Pending review — not assigned";
    - **unclassified** (admin only): "Unclassified", with the stored classification error when there is one.
15. Shows a status control with the four statuses, the current one selected; choosing another saves it with the same
    server action as the board (requirements 8–10), with the same error messages, and the history updates.
16. Shows the history, newest first: each `ticket_events` row as "Status changed from X to Y" / "Category changed from
    X to Y" with the actor's name (or "System" when the actor is null) and the date; plus "Received" (received date)
    and "Classified" (classified date, when present) lines derived from the ticket. Labels use display names, not
    slugs.
17. A back link returns to the user's area: "Your board" (`/board`) for owners, "All tickets" (`/admin`) for the admin.

### General
18. All UI copy is in English; layout and colours follow the approved design (sorting-office palette, Overpass for UI,
    Source Serif 4 for email text, category colours). Board and detail work at phone width (columns stack).
19. Pages that read the session keep the Cache Components rules already in place (blocking on request data, no
    prerendering of user data).
20. Grouping/ordering, status labels, date formatting, history building, input validation of the server action and
    the board's optimistic-update/rollback logic have unit or component tests that were seen failing first. Supabase,
    `next/headers`, `next/navigation` and server actions are mocked; no network.

## Scenarios
### 1: Owner sees only their tickets
- Given Marc Oliver owns "Billing and payments" and has 12 tickets: 5 New, 3 In progress, 2 Waiting on customer,
  2 Resolved
- When he opens `/board`
- Then he sees the heading "Billing and payments", "12 tickets", and four columns with 5, 3, 2 and 2 cards, each
  ordered newest first; no ticket of Irene Salas or any unassigned ticket appears

### 2: Owner drags a ticket and it stays after reload
- Given ticket MAIL-012 "Statement does not match" is New on Marc's board
- When he drags it to "In progress"
- Then it moves immediately, the counts update, and after reloading `/board` it is still in "In progress"; its
  history shows "Status changed from New to In progress — Marc Oliver"

### 3: Keyboard move
- Given focus is on a card in "New"
- When the owner picks it up with the keyboard, moves it to "Waiting on customer" and drops it
- Then the status is saved as `waiting_customer`

### 4: Save fails → rollback
- Given the admin reassigned MAIL-012 to another category after Marc loaded his board
- When Marc drags MAIL-012 to "Resolved"
- Then the card returns to its column, the message "This ticket is no longer assigned to you." is shown and the board
  reloads without that ticket

### 5: Opening a card
- Given MAIL-002 "Cancellation fee charged by mistake" assigned to Marc, classified as billing with confidence 0.81
- When he clicks the card
- Then `/tickets/<id>` shows the full email, the routing slip "Billing and payments — Marc Oliver", "81%", the reason,
  "Model suggested: Billing and payments", the status control on the current status and the history; the back link
  says "Your board"

### 6: Owner opens someone else's ticket
- Given ticket MAIL-030 is assigned to Irene Salas
- When Marc opens its `/tickets/<id>` URL directly (or a malformed id, or a random UUID)
- Then he sees "Ticket not found" and nothing about the ticket

### 7: Admin opens an unclassified ticket
- Given a ticket whose classification failed
- When the admin opens its detail
- Then the slip shows "Unclassified" with the stored error, and the back link says "All tickets"

### 8: Tampered server action call
- Given a signed-in owner
- When the status action is called with an invalid status, a non-UUID id, or another owner's ticket id
- Then nothing is changed and a generic error is returned (no database message)

## Acceptance criteria
- [ ] AC-1: `/board` renders four columns in the required order with labels, counts and empty states (component test
      with mocked data; checked in the browser against the real data).
- [ ] AC-2: Board data is loaded with the user-session client; tickets are grouped by status and ordered by received
      date descending (unit test of the grouping/ordering function and of the loader's query).
- [ ] AC-3: Cards show subject, sender name, sender email, Europe/Madrid date and external id (unit test of the date
      formatter, component test of the card).
- [ ] AC-4: Dragging a card (mouse and keyboard) to another column persists the new status, verified by reloading the
      page in the browser as an owner; the resulting `ticket_events` row names the owner.
- [ ] AC-5: A failed save rolls the card back and shows the matching message (component test with a mocked action
      returning each error).
- [ ] AC-6: The status server action rejects invalid ids/statuses and unauthenticated calls without querying, maps
      "no row updated" to "no longer assigned" and never leaks database messages (unit tests).
- [ ] AC-7: `/tickets/[id]` shows the email (body as text with line breaks), source, dates, routing slip, status
      control and history for a classified ticket (component tests of the pieces; browser check).
- [ ] AC-8: The routing slip renders the three classification states correctly (component test per state).
- [ ] AC-9: Malformed id, missing ticket and another owner's ticket all render the same not-found page (unit test of
      the loader decision; browser check as an owner).
- [ ] AC-10: The history lists events newest first with display labels, actor names or "System", plus Received and
      Classified lines (unit test of the timeline builder).
- [ ] AC-11: The back link and header match the role (owner → "Your board", admin → "All tickets").
- [ ] AC-12: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run check:rls` pass; new tests
      were seen failing first (TDD log in STATE.md).

## Assumptions
- No database migration is needed: RLS, the update guard and the event trigger from `data-and-auth` already allow
  exactly the owner status change and record it.
- The admin may change status from the detail page (already allowed by RLS); the category selector and any admin entry
  points to the detail page come with `admin-view`.
- An owner's board heading lists every category whose `owner_id` is them (one today); an owner with no category sees
  their tickets (if any) under "Your board".
- Cards show only the minimum plus the external id; no confidence badge or low-confidence marker on the owner's board
  (owners only receive confident or admin-set tickets).
- No real-time updates: other users' changes appear on reload (realtime is a deferred optional of section 9).
- No ordering within a column beyond received date; drag-and-drop changes the column only, not the position.
- Status changes are unrestricted between any two statuses (e.g. Resolved → New is allowed), as the brief sets no
  workflow rules.
- Dates are shown in Europe/Madrid regardless of the viewer's time zone (Nomadia is a Spanish company; the emails are
  dated +01:00).
- The "Received" / "Classified" history lines are derived from ticket columns, not stored events; manual tickets show
  "Created manually" in place of "Received".
- The `@dnd-kit` package choice and API are checked when planning (Context7 is not available in this session).

## Out of scope
- Admin ticket list, filters, summary, manual-ticket form, retry button, category correction UI (`admin-view`).
- Reordering cards inside a column, comments, replying to the customer, attachments.
- Real-time updates, notifications, model one-line summaries and other section 9 optionals.
- Deployment (`deploy-and-delivery`).

## Deviations
Behaviour meets the requirements; these depart from design.md, mostly after the code review:

- `updateTicketStatus` does not call `refresh()` when no row changed; it returns `unassigned: true`. Refreshing turned
  the ticket page into "not found" and hid the message (requirement 15). The board calls `router.refresh()` itself.
- `useStatusMoves(cards, { action, onUnassigned })`, also returning `unassigned`; after a failed request it calls
  `router.refresh()` when online.
- The status control uses toggle buttons (`aria-pressed`, `aria-disabled` while saving), not a radiogroup: arrow keys
  on radios would save every status they pass over, and `disabled` drops the keyboard focus.
- Keyboard drag: Enter also drops; Tab also cancels.
- The click after a drag is suppressed until the next press, not for one timer tick.
- `export const instant = false` also on the board and ticket pages; `lib/tickets/back-link.ts` added;
  `slipView` takes the ticket's classification columns.
