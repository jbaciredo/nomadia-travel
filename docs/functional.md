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

## Admin actions (no screen yet)

Server actions, for the admin only:

- **Retry classification** of an unclassified ticket.
- **Create a manual ticket** (sender name and email, subject, message; all required; at most 200 / 300 / 10,000
  characters for name, subject and message). It is classified like an imported email and kept even if that fails.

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

## Not available yet

The owner kanban and ticket detail, and the admin ticket list, filters, summary, low-confidence review, retry button
and manual-creation form arrive with the next specs (`owner-board`, `admin-view`).

Sources: specs [`data-and-auth`](../sdd/specs/data-and-auth/spec.md) and [`classification-and-import`](../sdd/specs/classification-and-import/spec.md).
