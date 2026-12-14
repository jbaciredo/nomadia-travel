# Tasks: Data and auth

Every task that adds TypeScript behaviour follows red → green → refactor with Vitest: the tests listed under
**Tests** are written first and seen failing for the expected reason, then the code makes them pass (design.md ›
Tests has the mocking rules and the cases per file). For code that already existed when Vitest was added, "red" is
shown by applying the break listed in design.md › Tests and reverting it. Each red run is recorded in STATE.md › TDD
log. Database behaviour is proven by SQL checks and `npm run check:rls`, not by unit tests.

- [x] T01: Tooling — Supabase dependencies, CLI, Vitest and env template
  - Module: web
  - Files: `package.json`, `supabase/config.jsonc` (via `npx supabase init`), `.env.example`
    (`vitest.config.mts`, `vitest.setup.ts` set up by the user)
  - Depends on: —
  - Tests: `npm test` runs (Vitest, Node by default, `server-only` mocked globally)
  - Done when: `npm install` succeeds; `npx supabase --version` prints 3.6.0; scripts `test`, `test:watch`,
    `db:push`, `db:types`, `seed:users`, `check:rls` exist; `.env.example` lists the three Supabase variables with
    empty values; `npm test` and `npm run typecheck` pass
  - Covers: AC-16, AC-17 (env part)

- [x] T02: Create and link the hosted Supabase project (user + assistant)
  - Module: web
  - Files: `.env.local` (not committed)
  - Depends on: T01
  - Tests: — (setup)
  - Done when: the project exists with public sign-ups disabled; `npx supabase link --project-ref <ref>` succeeded;
    `.env.local` holds the three variables; `npx supabase db push --remote --dry-run` connects
  - Covers: AC-1 (prerequisite)

- [x] T03: Migration — enums, profiles, is_admin, new-user trigger
  - Module: web
  - Files: `supabase/migrations/20261214010000_profiles.sql`
  - Depends on: T02
  - Tests: SQL — the five enums with the values of design.md; inserting an auth user creates its profile
  - Done when: the SQL check fails before `npm run db:push` and passes after
  - Covers: AC-1

- [x] T04: Migration — categories and their four rows
  - Module: web
  - Files: `supabase/migrations/20261214010100_categories.sql`
  - Depends on: T03
  - Tests: SQL — `select slug from categories order by sort_order` returns `bookings, billing, on_site_incidents,
    tech_support` with the design.md names and descriptions
  - Done when: applied and the query returns the four rows
  - Covers: AC-1, AC-2

- [x] T05: Migration — tickets with owner-assignment, guard and updated_at triggers
  - Module: web
  - Files: `supabase/migrations/20261214010200_tickets.sql`
  - Depends on: T04
  - Tests: SQL check (rolled back) — setting `category_slug` sets `owner_id`, clearing it clears the owner,
    `model_category_slug` is untouched, `updated_at` moves
  - Done when: the check fails before the migration (no `tickets` type) and passes after
  - Covers: AC-1, AC-4

- [x] T06: Migration — ticket_events and logging trigger
  - Module: web
  - Files: `supabase/migrations/20261214010300_ticket_events.sql`
  - Depends on: T05
  - Tests: SQL check (rolled back) — a status change and a category change each add one event with old/new values;
    no event on insert or on a no-op update
  - Done when: the check fails before the migration and passes after
  - Covers: AC-1, AC-5

- [x] T07: Migration — grants, RLS and policies
  - Module: web
  - Files: `supabase/migrations/20261214010400_rls.sql`
  - Depends on: T06
  - Tests: SQL check (rolled back, impersonating `authenticated` users) — RLS on the four tables, owner visibility,
    owner status update logged with actor, owner category change rejected, event insert rejected, admin category
    change reassigns the owner
  - Done when: the check fails before the migration and passes after; the migration set applied in order on the
    empty project
  - Covers: AC-1, AC-6

- [x] T08: Generated types, Supabase clients and env guards
  - Module: web
  - Files: `lib/database.types.ts` (generated), `lib/supabase/env.ts`, `lib/supabase/server.ts`,
    `lib/supabase/client.ts`, `lib/supabase/admin.ts`
  - Depends on: T07
  - Tests: `lib/supabase/env.test.ts`, `lib/supabase/admin.test.ts` — a missing variable fails with an error naming
    it; set variables are exported
  - Done when: tests red (break: `required()` returns `""`; admin key check removed) then green; `npm run db:types`
    regenerates the types; `admin.ts` and `server.ts` start with `import "server-only"`; typecheck and lint pass
  - Covers: AC-12, AC-13, AC-15

- [x] T09: Demo users — data file, seed plan and seed script
  - Module: web
  - Files: `supabase/seed/demo-users.json`, `scripts/seed-plan.ts`, `scripts/seed-users.ts`
  - Depends on: T08
  - Tests: `scripts/seed-plan.test.ts` — scenario 11; all existing → 5 updates; none → 5 creates; unknown slug
    throws naming it; order kept
  - Done when: tests red (no `planSeed` yet) then green; `seed-users.ts` only performs the planned network calls;
    `npm run seed:users` run twice prints `created`/`updated` then all `updated`; SQL shows 5 profiles (1 admin,
    4 owners) and each category linked to its owner. Requires migration `20261214010500_service_role_grants.sql`
  - Covers: AC-3, AC-7, AC-13

- [x] T10: RLS and trigger integration check
  - Module: web
  - Files: `scripts/check-rls.ts`
  - Depends on: T09
  - Tests: this script is the integration test (28 checks, fixtures `CHECK-*` cleaned up)
  - Done when: `npm run check:rls` prints PASS for every check of design.md › Tests, exits 0 and leaves no
    `CHECK-*` tickets
  - Covers: AC-4, AC-5, AC-6

- [x] T11: Proxy — session refresh, redirect decision and login gate
  - Module: web
  - Files: `lib/supabase/proxy.ts`, `lib/proxy-redirect.ts`, `proxy.ts`
  - Depends on: T08
  - Tests: `lib/proxy-redirect.test.ts` (decision table of scenario 14), `proxy.test.ts` (redirects carry the
    refreshed cookies; no redirect returns the session response)
  - Done when: `proxy-redirect.test.ts` red (no module yet) then green; `proxy.test.ts` red with the "no cookie
    copy" break then green; anonymous `/`, `/admin`, `/board` redirect to `/login` on `npm run dev`
  - Covers: AC-10, AC-13, AC-14 (scenario 4)

- [x] T12: Auth helpers and sign-in / sign-out actions
  - Module: web
  - Files: `lib/auth.ts`, `app/auth-actions.ts`
  - Depends on: T08
  - Tests: `lib/auth.test.ts` (`homePathFor`, `getCurrentProfile`, `requireProfile`), `app/auth-actions.test.ts`
    (scenarios 12–13, successful sign-in, sign-out)
  - Done when: both files red (breaks: role mismatch redirects to `/login`; `signIn` returns the provider message)
    then green; typecheck passes
  - Covers: AC-8, AC-9, AC-13

- [x] T13: Design tokens and fonts
  - Module: web
  - Files: `app/layout.tsx`, `app/globals.css`
  - Depends on: T01
  - Tests: — (styling; checked visually and by `npm run build`)
  - Done when: Overpass and Source Serif 4 load via `next/font/google`; the design.md palette is available as
    Tailwind theme colors; visible focus ring; `npm run build` passes
  - Covers: AC-16

- [x] T14: Login page and form
  - Module: web
  - Files: `app/login/page.tsx`, `app/login/login-form.tsx`
  - Depends on: T11, T12, T13
  - Tests: `app/login/login-form.test.tsx` (jsdom: error alert linked to both fields, scenario 15, pending state)
  - Done when: `login-form.test.tsx` red with the "uncontrolled email" break then green; scenarios 1 and 3 pass in
    the browser
  - Covers: AC-11, AC-13, AC-14

- [x] T15: App header and root redirect
  - Module: web
  - Files: `components/app-header.tsx`, `app/page.tsx`
  - Depends on: T12, T13
  - Tests: routing logic covered by `lib/auth.test.ts` (T12); async server components are not rendered in Vitest
  - Done when: `/` redirects the admin to `/admin` and owners to `/board`; "Sign out" returns to `/login`
  - Covers: AC-14 (scenarios 1–2)

- [x] T16: Admin area shell
  - Module: web
  - Files: `app/admin/layout.tsx`, `app/admin/page.tsx`
  - Depends on: T15
  - Tests: role gate covered by `requireProfile` tests (T12)
  - Done when: the admin sees `/admin` with name, role and sign-out; an owner requesting `/admin` lands on `/board`
  - Covers: AC-14 (scenarios 2, 5)

- [x] T17: Owner board shell
  - Module: web
  - Files: `app/board/layout.tsx`, `app/board/page.tsx`
  - Depends on: T15
  - Tests: role gate covered by `requireProfile` tests (T12)
  - Done when: owners see `/board` with name, role and sign-out; the admin requesting `/board` lands on `/admin`
  - Covers: AC-14 (scenarios 1, 2)

- [x] T18: README and SDD module config
  - Module: web
  - Files: `README.md`, `.claude/sdd-config.md`
  - Depends on: T09, T10
  - Tests: —
  - Done when: README documents project creation, disabling sign-ups, link, `db:push`, `seed:users`, `check:rls`,
    `npm test` and the five demo credentials; sdd-config has the `web` row with `npm test`
  - Covers: AC-17

- [x] T19: Final verification
  - Module: web
  - Files: `sdd/specs/data-and-auth/STATE.md` (TDD log)
  - Depends on: T08–T18
  - Tests: full suite
  - Done when: `npm test` passes, also with the three Supabase variables emptied in the shell; `npm run typecheck`,
    `npm run lint`, `npm run build` pass; `.next/static` contains neither the service key (name or value) nor the
    demo password; `npm run check:rls` passes; scenarios 1–5 pass in the browser; STATE.md › TDD log has a red run
    or break for every test file
  - Covers: AC-6, AC-13, AC-14, AC-15, AC-16

## Review fixes (verify 2026-12-14)
Findings of the isolated review; design.md › Review fixes has the contracts. Same red → green rule.

- [x] T20: Migration — review fixes for users, owner trigger, admin insert and category clearing
  - Module: web
  - Files: `supabase/migrations/20261214010600_review_fixes.sql`, `scripts/check-rls.ts`
  - Depends on: T10
  - Tests: SQL check `t20_review.sql` (rolled back); new `check:rls` checks (anon, write rejections, role-less user)
  - Done when: both red before the migration and green after; `npm run seed:users` still updates the five users
  - Covers: AC-4, AC-6

- [x] T21: Session without a profile signs out instead of looping
  - Module: web
  - Files: `lib/auth.ts`, `app/auth/sign-out/route.ts`
  - Depends on: T12
  - Tests: `lib/auth.test.ts` (claims without profile, query error), `app/auth/sign-out/route.test.ts`
  - Done when: tests red then green; typecheck passes
  - Covers: AC-8

- [x] T22: No-cache headers on session refreshes and redirects
  - Module: web
  - Files: `lib/supabase/proxy.ts`, `proxy.ts`, `lib/supabase/server.ts` (comment only)
  - Depends on: T11
  - Tests: `lib/supabase/proxy.test.ts` (new), `proxy.test.ts` (header kept on redirect)
  - Done when: tests red then green; anonymous `/admin` still redirects to `/login` in the browser
  - Covers: AC-10

- [x] T23: Local sign-out that always lands on /login
  - Module: web
  - Files: `app/auth-actions.ts`
  - Depends on: T12
  - Tests: `app/auth-actions.test.ts` (local scope, error still redirects)
  - Done when: tests red then green
  - Covers: AC-9

- [x] T24: 303 redirects for non-GET requests
  - Module: web
  - Files: `proxy.ts`
  - Depends on: T22
  - Tests: `proxy.test.ts` (POST → 303)
  - Done when: test red then green
  - Covers: AC-10

- [x] T25: Seed plan asserts every user's attributes
  - Module: web
  - Files: — (tests: `scripts/seed-plan.test.ts`)
  - Depends on: T09
  - Tests: every planned user carries password, `email_confirm`, role and full name
  - Done when: test red with a break (owners get no `email_confirm`) then green
  - Covers: AC-7

- [x] T26: Re-verification
  - Module: web
  - Files: `sdd/specs/data-and-auth/STATE.md`
  - Depends on: T20–T25
  - Tests: full suite
  - Done when: `npm test` (also with Supabase variables emptied), typecheck, lint, build, bundle scan and
    `check:rls` pass; scenarios 1–5 pass in the browser
  - Covers: AC-13–AC-16
