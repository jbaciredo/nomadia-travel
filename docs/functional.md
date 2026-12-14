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

Ticket import and LLM classification, the owner kanban and ticket detail, and the admin ticket list, filters,
summary and manual-creation form arrive with the next specs (`classification-and-import`, `owner-board`,
`admin-view`).

Source: spec [`data-and-auth`](../sdd/specs/data-and-auth/spec.md).
