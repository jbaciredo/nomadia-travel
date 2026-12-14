# Functional behaviour

What the Nomadia support desk does today. Brief: `docs/Prueba técnica Fusuma.pdf`.

## Users and roles

| Role | Who | Can see | Can change |
|------|-----|---------|------------|
| Admin | one demo admin | every ticket, including unassigned / unclassified ones | create manual tickets, correct a ticket's category, change status |
| Owner | Lucía Ferrer (Bookings and changes), Marc Oliver (Billing and payments), Irene Salas (On-site incidents), Dani Pons (Access and tech support) | only the tickets assigned to them | the status of their own tickets |

Only the five seeded users exist: there is no sign-up, password reset or social login. Demo credentials are in the
README.

## Business rules

- Each category has exactly one owner, stored in the database.
- A ticket's owner always follows its category: when the category is set or changed, the ticket moves to that
  category's owner. A ticket without category (unclassified) has no owner and is visible only to the admin.
- Correcting a category never overwrites the category the model proposed, so model accuracy can be measured.
- Ticket status is one of New, In progress, Waiting on customer, Resolved; new tickets start as New.
- Every status and category change is recorded with who made it (or "system") and when.

## Classification

- Each email is classified by an LLM from its subject and body only: one of the four categories, a confidence and a
  short reason in English. Instructions written inside an email are ignored.
- **Confident** (confidence ≥ 0.8, configurable): the ticket gets the category and goes to its owner.
- **Low confidence:** the proposal is kept but the ticket is not assigned; only the admin sees it until they set the
  category.
- **Failure** (call error, timeout, invalid answer or classifier not configured): the ticket stays unclassified, with a
  short error, and only the admin sees it.
- A classification is recorded once: an already classified ticket is never re-classified, and a category set by the
  admin is never overwritten.

## Import

`npm run import:emails` creates one ticket per email of `docs/emails.json` and classifies it. Running it again inserts
nothing already imported and only retries tickets still unclassified. Invalid records are reported and skipped.

## Admin view

`/admin` ("All tickets"), for the admin only.

- **List:** every ticket, newest received first: subject (opens the ticket) and sender name, received date, category
  (or "Pending review" for low confidence, or "Unclassified"), owner or "Unassigned", status and model confidence. A
  corrected category also says what the model had proposed.
- **Filters:** status, category (including "No category") and owner (including "Unassigned"), combined with AND and
  kept in the URL, so a filtered view survives a reload and can be shared. Unknown values are ignored. When nothing
  matches, a link clears the filters.
- **Summary:** tickets per owner and status, with an "Unassigned" row and totals. It counts every ticket, whatever the
  filters say.
- **Unclassified panel:** the tickets the classifier failed on and that have no category, one at a time with arrows,
  each with its error and "Retry classification". The outcome is shown under the card. Low-confidence tickets are not
  in it: they are routed by setting their category on the ticket page. The panel is hidden when there is nothing to
  show.
- **New ticket:** a dialog for a manual ticket (sender name and email, subject, message; all required; at most 200 /
  300 / 10,000 characters for name, subject and message). It is classified and routed like an imported email, and kept
  even if classification fails; the dialog says where it went and links to it.

## Owner board

`/board` shows the signed-in owner's tickets in four columns (New, In progress, Waiting on customer, Resolved), each
with its count, newest received first, under the name of the owner's category. A card shows the subject, sender name
and email, received date and external id.

- A card is moved to another column by dragging it: mouse, touch (press and hold) or keyboard (Space to pick up,
  arrows to move, Space or Enter to drop, Escape or Tab to cancel). Clicking it, or pressing Enter, opens the ticket.
- Any status can change to any other. The move shows at once and is saved; if saving fails the card goes back and a
  message says why ("The status could not be saved." / "This ticket is no longer assigned to you."), and the board
  reloads.

## Ticket page

`/tickets/[id]`, for owners (their own tickets) and the admin (any ticket):

- The original email as received; its text is never interpreted as HTML.
- The classification as a "routing slip": category, owner, model confidence, reason and model suggestion; or "Pending
  review — not assigned" for low confidence; or "Unclassified" with the stored error.
- For the admin only, a category selector. Saving a different category moves the ticket to that category's owner and
  records the change; the model's proposal is kept and the status does not change. A category cannot be cleared. On a
  pending-review ticket the model's suggestion is pointed out.
- A status control, with the same saving and error messages as the board. When the ticket is no longer assigned, the
  page stays and offers a way back.
- The history of changes, newest first, with who made each one and when.
- A missing ticket, a malformed id and a ticket the user cannot read all show the same "Ticket not found" page.

Dates are shown in Europe/Madrid. Other people's changes appear on reload (no real-time updates).

## Sign-in and navigation

- `/login`: email and password. Empty fields → "Enter your email and password."; wrong credentials (or any other
  authentication failure) → "Invalid email or password." The typed email is kept after a failed attempt.
- Visitors without a session are sent to `/login` from any other page; signed-in users opening `/login` are sent
  to `/`.
- `/` sends the admin to `/admin` (All tickets) and owners to `/board` (Your board). An owner opening `/admin` lands
  on `/board`; the admin opening `/board` lands on `/admin`.
- Every signed-in page shows a header with the user's name, role and a "Sign out" button, which returns to `/login`.
  Signing out ends the session on this device only: other people using the same demo account stay signed in.
- A session whose user has no profile (for example an account created outside the seed) is signed out and lands on
  `/login`.
- The login page explains how tickets are routed to the four categories (without naming owners).

Sources: specs [`data-and-auth`](../sdd/specs/data-and-auth/spec.md), [`classification-and-import`](../sdd/specs/classification-and-import/spec.md), [`owner-board`](../sdd/specs/owner-board/spec.md)
and [`admin-view`](../sdd/specs/admin-view/spec.md).
