# Spec: Data and auth

## Description
Foundation for the support desk: the Supabase (Postgres) schema delivered as SQL migrations, row-level security that
enforces who can see and change each ticket, the five demo users, and email/password login with Supabase Auth that
sends each user to the area of their role.

It covers the brief's sections 4.3 (category → owner mapping lives in the database; assignment follows the category;
the model's proposed category is preserved), 4.6 (users and access) and 7 (data model). It does **not** classify,
import or render tickets: later specs (`classification-and-import`, `owner-board`, `admin-view`) build on this schema.

The application logic of this spec is developed **test-first with Vitest**: every behaviour in TypeScript has a unit
or component test that was seen failing for the expected reason before the code that makes it pass. Behaviour that
lives in the database (triggers, RLS) is covered by an integration check against the linked project.

## Modules involved
- `supabase/migrations/` — schema, enums, triggers, RLS policies, grants, seed of the four categories.
- `supabase/seed/` (data) and `scripts/` — idempotent demo-user seed script and the RLS integration check.
- `lib/supabase/` — env helper, server client (user session), browser client, admin client (service role,
  `server-only`), proxy session refresh.
- `lib/auth.ts` — current profile and role gating.
- `proxy.ts` — session refresh and login gate (Next.js 16 request interception).
- `app/auth-actions.ts`, `app/login/`, `app/admin/`, `app/board/`, `app/page.tsx`, `components/app-header.tsx` —
  sign-in/sign-out, login page, empty role areas, root redirect.
- `*.test.ts(x)` next to the code they cover; `vitest.config.mts`, `vitest.setup.ts`.
- `.env.example`, `README.md` — variables, setup steps, test commands and demo credentials.

## Users and permissions
| Role | Who | Tickets they can read | Ticket changes they can make |
|------|-----|-----------------------|------------------------------|
| `admin` | 1 demo admin | All, including unassigned/unclassified | Create (manual source), change category, change status |
| `owner` | Lucía Ferrer, Marc Oliver, Irene Salas, Dani Pons | Only tickets where they are the assigned owner | Change the status of their own tickets only |
| anonymous | — | None | None |
| service role (server only) | Import / classification code, scripts | All | All (bypasses RLS; never reachable from the browser) |

## Requirements

### Data
1. The schema is created only through SQL migrations in `supabase/migrations/` and can be recreated from scratch on an
   empty Supabase project with `npm run db:push`.
2. `profiles` holds one row per auth user: id (= `auth.users.id`), full name, email and role (`admin` | `owner`). The
   role comes from app metadata, which only the service role can set: an auth user without a role gets no profile
   (so a self-registered account cannot use the app), and gets one when the service role sets its role.
3. `categories` holds exactly four rows, identified by a stable slug, with a display name, a short description of what
   it covers (brief section 2) and the `owner_id` of its single owner. The migration seeds the four categories; the
   owner link is set by the demo-user seed. No application code hard-codes the category → owner mapping.
4. `tickets` stores the original email in full (sender name, sender email, subject, body, received-at timestamp), its
   source (`email` | `manual`), an optional external id (e.g. `MAIL-001`) that is unique when present, the effective
   category, the assigned owner, the workflow status, the model's proposed category, the model's confidence (0–1) and
   reason, the classification state (`unclassified` | `classified`) and the last classification error, plus
   created/updated timestamps.
5. Ticket status is one of exactly `new`, `in_progress`, `waiting_customer`, `resolved`; a new ticket starts as `new`.
6. The assigned owner is always derived in the database from the effective category: whenever a ticket's category is
   set or changed, its owner becomes that category's current owner, and a direct write to the owner (even by the
   service role) is overridden by that rule. A ticket without category has no owner.
7. Changing the effective category never overwrites the model's proposed category.
8. `ticket_events` records every status change and every category change of a ticket: ticket, event type, previous
   value, new value, acting user (null when done by the service role / system) and timestamp. Events are written by
   the database, not by application code, and cannot be inserted, edited or deleted by users.
9. RLS is enabled on every table in the `public` schema. Policies implement the "Users and permissions" table:
   - an owner reads only tickets (and their events) assigned to them; an admin reads all;
   - an owner can change only the `status` of their own tickets — any attempt to change another column, or a ticket
     not assigned to them, is rejected;
   - an admin can insert tickets with source `manual`, status `new`, unclassified, providing only the email fields
     (sender name, sender email, subject, body, received-at); and can change the status of any ticket and its
     category to another category (never to none);
   - authenticated users can read `categories` and `profiles`; nobody can write them through the user-session client;
   - anonymous requests (anon key without a session) can read or write nothing.
10. The service role has the table privileges it needs for system work (it bypasses RLS, not missing grants).

### Demo users
11. A seed script (`npm run seed:users`) creates or updates the five demo users through the Supabase Admin API, sets
    their profile (name, role) and links each category to its owner. Running it again changes nothing and creates no
    duplicates. The demo-user list (email, name, role, category) lives in a data file, not in the script logic.
12. The seed's decisions — whether each demo user is created or updated, the attributes sent to the Admin API
    (password, confirmed email, role in app metadata, full name in user metadata) and which category each owner is
    linked to — are computed by a pure function, separate from the network calls, so they can be unit-tested.

### Authentication and routing
13. Users sign in with email and password through Supabase Auth on `/login`, and can sign out from any protected page.
    Empty fields give "Enter your email and password."; any authentication failure gives "Invalid email or password."
    and never the provider's message. The typed email stays in the field after a failed attempt. Signing out ends the
    session on this device only (other devices signed in to the same demo account stay signed in) and always lands on
    `/login`.
14. `proxy.ts` refreshes the Supabase session on each request and redirects unauthenticated requests for any page other
    than `/login` to `/login`; a signed-in user requesting `/login` is redirected to `/`. Responses that refresh the
    session carry the no-cache headers Supabase requires (so a CDN never serves one user's session to another), and
    redirects keep both the refreshed cookies and those headers. GET/HEAD requests are redirected with 307, any other
    method with 303. The redirect decision is a pure function of the path and the signed-in state.
15. After login, and when visiting `/`, an admin lands on `/admin` and an owner on `/board`. An owner requesting
    `/admin` is redirected to `/board`; an admin requesting `/board` is redirected to `/admin`. A session without a
    profile is treated as signed out: it is ended and the user lands on `/login` (no redirect loop). A failure while
    loading the profile is an error, not a missing profile. Both pages show only the header (name, role, sign-out) and
    their heading for now.
16. `SUPABASE_SERVICE_ROLE_KEY` is read only in server-only modules (`import "server-only"`) and scripts; client bundles
    use only the public URL and anon key. A missing variable fails with an error that names it. `.env.example` lists
    every variable without real values.

### Testing
17. `npm test` (Vitest) runs every unit and component test without network access, Supabase or a `.env.local`:
    Supabase clients, `next/headers`, `next/navigation` and server actions are mocked per test, and `server-only` is
    mocked globally.
18. TypeScript behaviour is developed test-first: a test is written, run and seen failing for the expected reason
    before the code that makes it pass. Behaviour already implemented before Vitest was added gets its tests
    retro-fitted, and each such test is shown to fail against a deliberately broken version of the code before it is
    kept.
19. Database behaviour (requirements 6–10) is verified by `npm run check:rls`, an integration check that signs in as
    each demo user against the linked project; it is not part of `npm test`.
20. `README.md` documents: creating the Supabase project, applying migrations, running the user seed, running the
    tests and the RLS check, and the five demo credentials.

## Scenarios
### 1: Owner signs in and is sent to their board
- Given the demo users are seeded
- When Lucía Ferrer signs in with her demo credentials
- Then she is redirected to `/board`, which shows her name and the role `owner`

### 2: Admin signs in and is sent to the admin area
- Given the demo users are seeded
- When the demo admin signs in
- Then they land on `/admin`; visiting `/board` redirects them back to `/admin`

### 3: Wrong credentials
- Given a user on `/login`
- When they submit a valid email with a wrong password
- Then they stay on `/login` with a generic "Invalid email or password." message and no session is created

### 4: Anonymous access to a protected page
- Given no session
- When someone requests `/admin` or `/board`
- Then they are redirected to `/login`

### 5: Owner tries to reach the admin area
- Given Marc Oliver is signed in
- When he requests `/admin`
- Then he is redirected to `/board`

### 6: Ticket visibility is scoped by owner
- Given ticket A is in category "billing" (owner Marc Oliver) and ticket B is unclassified (no owner)
- When Irene Salas queries `tickets` with her session
- Then neither A nor B is returned; Marc gets only A; the admin gets A and B

### 7: Owner moves their own ticket
- Given ticket A is assigned to Marc Oliver with status `new`
- When Marc updates its status to `in_progress` with his session
- Then the update succeeds and a `ticket_events` row records `status_changed` from `new` to `in_progress` by Marc

### 8: Owner tries to tamper
- Given ticket A is assigned to Marc Oliver
- When Marc tries to change its category, or Irene tries to change its status
- Then the database rejects the change (or affects zero rows) and the ticket is unchanged

### 9: Admin corrects a category
- Given ticket A has model category "billing", effective category "billing" and owner Marc Oliver
- When the admin changes its category to "bookings"
- Then the owner becomes Lucía Ferrer, the model category stays "billing", and a `category_changed` event is recorded
  by the admin

### 10: Seed is idempotent
- Given the seed script has already run
- When it runs again
- Then it reports every user as updated, there are still exactly five profiles and four categories, each with the
  same owner

### 11: Seed plan for a partially seeded project (unit)
- Given the Admin API already lists `admin@nomadia.example` (any letter case) and no other demo user
- When the seed plan is computed from the demo-user file
- Then the admin is planned as an update of the existing id, the four owners as creates, every user gets the shared
  password, a confirmed email, its role in app metadata and its full name in user metadata, and each owner is linked
  to its category slug

### 12: Sign-in validation (unit)
- Given the sign-in action with an empty email or password
- When it runs
- Then it returns "Enter your email and password." without calling Supabase

### 13: Sign-in failure hides the provider's message (unit)
- Given Supabase rejects the credentials with the message "Invalid login credentials"
- When the sign-in action runs
- Then it returns "Invalid email or password." and does not redirect

### 14: Proxy decision table (unit)
- Given each combination of path (`/login`, `/`, `/admin`, `/board`) and signed-in state
- When the redirect decision is computed
- Then anonymous users go to `/login` except on `/login`, signed-in users on `/login` go to `/`, and every other
  request continues; a redirect response carries the cookies set by the session refresh

### 15: Failed sign-in keeps the email (component)
- Given the login form, with the sign-in action answering "Invalid email or password."
- When the user submits `owner@nomadia.example` with a wrong password
- Then the alert shows "Invalid email or password." and the email field still contains `owner@nomadia.example`

## Acceptance criteria

### Database (integration, `npm run check:rls` and SQL)
- [ ] AC-1: On an empty Supabase project, `npm run db:push` applies all migrations without errors and creates
  `profiles`, `categories`, `tickets`, `ticket_events` with RLS enabled on all four.
- [ ] AC-2: After migrations, `categories` has exactly four rows with stable slugs and the brief's descriptions.
- [ ] AC-3: `npm run seed:users` run twice leaves exactly five auth users and five profiles (1 admin, 4 owners), and
  each category linked to the owner of brief section 2 (scenario 10).
- [ ] AC-4: Setting or changing a ticket's category sets `owner_id` to that category's owner; clearing it (service
  role) clears the owner; writing `owner_id` directly is overridden by the category's owner; the model's proposed
  category is untouched.
- [ ] AC-5: Status and category changes produce `ticket_events` rows with correct old/new values and actor.
- [ ] AC-6: `npm run check:rls` passes: owners see only their own tickets, the admin sees all, an owner can update only
  the status of their own tickets, an owner cannot change category or touch another owner's ticket, the admin cannot
  clear a category or insert a ticket with anything but the email fields (status `new`, unclassified), no user can
  insert/update/delete `ticket_events`, `categories` or `profiles`, anonymous requests read nothing, an auth user
  created without a role gets no profile while one created with a role gets its profile (scenarios 6–9).

### Unit and component (`npm test`)
- [ ] AC-7: Seed plan tests cover scenario 11 (attributes asserted for every user), a fully seeded project (all updates) and an empty one (all creates),
  and an unknown category slug in the data file failing with an error that names it.
- [ ] AC-8: Auth helper tests cover `homePathFor` for both roles; `getCurrentProfile` returning null without claims or
  without a profile, mapping `full_name` → `fullName` and throwing when the profile query fails; `requireProfile`
  redirecting to `/login` without a session, to `/auth/sign-out` for a session without a profile, to the user's own
  area on a role mismatch, and returning the profile on a match; the `/auth/sign-out` route ending the local session
  and redirecting to `/login`.
- [ ] AC-9: Sign-in/sign-out action tests cover scenarios 12 and 13, a successful sign-in calling
  `signInWithPassword` with the trimmed email and redirecting to `/`, and sign-out calling `signOut({ scope: "local" })`
  then redirecting to `/login`, also when Supabase returns an error.
- [ ] AC-10: Proxy tests cover the decision table of scenario 14, that a redirect copies the refreshed cookies and the
  no-cache headers, 303 for a non-GET redirect; `updateSession` tests cover cookies and no-cache headers written by
  the Supabase client onto the request and the response, and the signed-in flag.
- [ ] AC-11: Login form component tests (jsdom, React Testing Library) cover scenario 15, the error message rendered as
  an alert linked to both fields, and the submit button disabled and showing "Signing in…" while pending.
- [ ] AC-12: Env tests cover a missing `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` or
  `SUPABASE_SERVICE_ROLE_KEY` failing with an error that names the variable.
- [ ] AC-13: `npm test` passes with no network access and no `.env.local`; each test was seen failing for the expected
  reason before passing (new code) or against a deliberately broken version (retro-fitted code), as recorded in
  STATE.md.

### Delivery
- [ ] AC-14: Scenarios 1–5 pass manually in the browser on `npm run dev`.
- [ ] AC-15: `SUPABASE_SERVICE_ROLE_KEY` appears only in files marked `server-only` or in scripts; neither its name nor
  its value, nor the demo password, appears in the client bundle produced by `npm run build`.
- [ ] AC-16: `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.
- [ ] AC-17: README contains setup steps, test commands and the five demo credentials; `.env.example` lists every
  required variable.

## Assumptions
- Category slugs (English, stable): `bookings` (Bookings and changes), `billing` (Billing and payments),
  `on_site_incidents` (On-site incidents), `tech_support` (Access and tech support).
- Demo emails use a fictitious domain, e.g. `admin@nomadia.example`, `lucia.ferrer@nomadia.example`; the shared demo
  password is demo-only, stored in the seed data file and published in the README as the brief requires.
- Status, role, source and classification state are Postgres enums; categories are a table because they carry the owner.
- Unclassified tickets have no category and no owner, so only the admin sees them (matches brief 4.2 "Sin clasificar").
- An admin is not an owner of any category and has no board of their own.
- The model's confidence is stored as a number between 0 and 1.
- Classification and import writes (later spec) use the service-role client on the server; the events they cause have
  a null actor.
- Vitest is the only test runner; tests sit next to their code as `*.test.ts(x)`, default environment Node, component
  tests opt into jsdom (see CLAUDE.md › Testing). Async Server Components are not rendered in tests: their logic lives
  in plain functions that are.
- Most code of this spec was written before Vitest existed, so its tests are retro-fitted under requirement 18; the
  refactors needed to test it (pure seed plan, pure proxy decision) must not change observable behaviour, which
  `check:rls` and the manual scenarios confirm.
- Database rules are not unit-tested with a mocked database: a mock would only test the mock.
- Living docs (`docs/data-model.md`, `docs/functional.md`, `docs/architecture.md`) are created in /sdd:verify.

## Out of scope
- LLM classification, the email import and retries (`classification-and-import`).
- Kanban UI and ticket detail (`owner-board`); ticket list, filters, summary, manual-creation form (`admin-view`).
- Vercel deployment and production env setup (`deploy-and-delivery`).
- Automated browser end-to-end tests (Playwright or similar): scenarios 1–5 stay manual.
- Coverage thresholds in CI.
- Section 9 optionals, e.g. admin changing a category's owner, realtime updates, low-confidence flagging.
- Sign-up, password reset, magic links and OAuth: only the five seeded users exist.

## Deviations
Recorded at /sdd:verify (2026-12-14). Details in design.md › Implementation notes and › Review fixes.
- Supabase CLI 3.6 writes `supabase/config.jsonc` (not `config.toml`) and targets the local stack by default:
  `db:push` / `db:types` pass `--remote`; hosted mutations need `--yes` in non-interactive runs.
- Two migrations beyond the original design: `20261214010500_service_role_grants.sql` (the project grants nothing to
  `service_role` on new tables) and `20261214010600_review_fixes.sql` (isolated-review findings: role-less users get
  no profile plus `on_auth_user_role_set`, owner trigger also on `owner_id`, admin insert limited to the email
  columns with `status = 'new'`, no clearing of a category).
- Raising on a missing role was tried first and broke the Admin API (`createUser` writes `app_metadata` after the
  insert); requirement 2 is met by "no profile without a role" instead.
- Cache Components is enabled: `/`, `app/admin/layout.tsx` and `app/board/layout.tsx` export `instant = false`, and
  `lib/supabase/server.ts` calls `await io()` before the auth client reads the clock.
- Added during verify: `app/auth/sign-out/route.ts` (sessions without a profile), no-cache headers on session
  refreshes and redirects, 303 for non-GET redirects, local-scope sign-out.
- The login page's routing explainer uses static copy for the four categories (no owners, no database read).
