# State: data-and-auth
Data and auth — Supabase schema, RLS, demo users and role-aware login for the Nomadia support desk.

## Phases
- [x] /sdd:spec — 2026-12-13 (rewritten 2026-12-14 for Vitest + TDD: requirements 12, 14, 17–19, AC-7–AC-13)
- [x] /sdd:plan — 2026-12-14; tasks rewritten 2026-12-14 with tests inside each task (T01–T19)
- [x] /sdd:apply — 2026-12-14 (T01–T19, tests included)
- [x] /sdd:verify — 2026-12-14

## Tasks
- [x] T01: Tooling — Supabase dependencies, CLI, Vitest and env template — depends on —
- [x] T02: Create and link the hosted Supabase project (user + assistant) — depends on T01
- [x] T03: Migration — enums, profiles, is_admin, new-user trigger — depends on T02
- [x] T04: Migration — categories and their four rows — depends on T03
- [x] T05: Migration — tickets with owner-assignment, guard and updated_at triggers — depends on T04
- [x] T06: Migration — ticket_events and logging trigger — depends on T05
- [x] T07: Migration — grants, RLS and policies — depends on T06
- [x] T08: Generated types, Supabase clients and env guards — depends on T07
- [x] T09: Demo users — data file, seed plan and seed script — depends on T08
- [x] T10: RLS and trigger integration check — depends on T09
- [x] T11: Proxy — session refresh, redirect decision and login gate — depends on T08
- [x] T12: Auth helpers and sign-in / sign-out actions — depends on T08
- [x] T13: Design tokens and fonts — depends on T01
- [x] T14: Login page and form — depends on T11, T12, T13
- [x] T15: App header and root redirect — depends on T12, T13
- [x] T16: Admin area shell — depends on T15
- [x] T17: Owner board shell — depends on T15
- [x] T18: README and SDD module config — depends on T09, T10
- [x] T19: Final verification — depends on T08–T18

Details: `tasks.md`. Design: `design.md`. ADR: `sdd/adr/ADR-20261214005013-data-and-auth.md`.

## Notes to resume
- Spec approved 2026-12-14. UI design approved 2026-12-14 (private artifact, not in the repo): "sorting office" look,
  Overpass + Source Serif 4, palette in design.md.
- Decisions taken in /sdd:spec: hosted Supabase project (no Docker), RLS is the source of truth for user writes, demo
  users via an idempotent seed script using the Admin API, UI limited to login + protected routes with role redirect.
- T02: linked to hosted project `nomadia` (ref `ftnfszoonjmiwlkcpqon`, eu-north-1). Supabase CLI 3.6 targets the local
  stack by default, so `db:push` / `db:types` use `--remote`; hosted mutations need `--yes` in agent runs
  (`npm run db:push -- --yes`). Public sign-ups disabled in the dashboard (confirmed by the user 2026-12-14).
- T03–T07: the five migrations were applied in order on the empty project (equivalent to a fresh full apply).
  SQL checks (scratchpad `sqltests/t05|t06|t07*.sql`, rolled back by a final `raise exception '<T>_ALL_OK'`) pass:
  owner follows category, model category kept, updated_at moves, events logged with actor, RLS visibility and
  guard rules. DB left empty (0 users, 0 tickets).
- T01 (2026-12-14): deps, CLI and scripts done; Supabase CLI 3.6 writes `supabase/config.jsonc` (not `config.toml`),
  `enable_signup` set to false there. `.env.example` and `.env.local` filled by the user. Commits only at the end of the spec.
- `.claude/sdd-config.md` has the `web` module row with `npm test` (Vitest added by the user in parallel).
- T08–T19 (2026-12-14): extra migration `20261214010500_service_role_grants.sql`; seed run twice (5 users, owners
  linked); `check:rls` 28/28 pass; typecheck, lint, `npm test` (2/2), build pass; `.next/static` contains neither
  the service key (name or value) nor the demo password; scenarios 1–5 verified in the browser on `npm run dev`.
  Deviations are listed in design.md › Implementation notes.
- Spec rewritten 2026-12-14 (user request) to make Vitest + TDD part of the spec. Old AC-7..AC-10 are now
  AC-14..AC-17 (already met). New: pure seed plan and pure proxy decision (refactors), unit/component tests for seed
  plan, auth helpers, auth actions, proxy, login form and env guards; retro-fitted tests must be shown failing against
  a broken version (record which break was used for each).
- Re-plan 2026-12-14 (tasks rewritten so each task carries its tests; T20–T27 folded into T08, T09, T11, T12, T14, T19): design.md › Tests has the TDD workflow, mocking rules, per-file cases and the break for each
  retro-fitted test. No new dependencies (fireEvent from @testing-library/react; user-event not installed).
  Verified and closed 2026-12-14 (see "Verify run" below).

## TDD log
(one line per test file: red run for new code, or break applied + reverted for retro-fitted tests)
- `lib/supabase/env.test.ts` (T08, retro): break `required()` → `return value ?? ""`; 2 "missing variable" tests
  failed ("promise resolved … instead of rejecting"); reverted → 3/3 green.
- `lib/supabase/admin.test.ts` (T08, retro): break: missing-key check removed; test failed with
  "supabaseKey is required." instead of the named error; reverted → 2/2 green.
- `scripts/seed-plan.test.ts` (T09, test-first): red "Cannot find module './seed-plan'"; `planSeed` implemented →
  5/5 green; `seed-users.ts` refactored to use it; `npm run seed:users` → 5 × updated, 5 profiles, 4 linked categories.
- `lib/proxy-redirect.test.ts` (T11, test-first): red "Cannot find package '@/lib/proxy-redirect'"; implemented →
  9/9 green; `proxy.ts` refactored to use it.
- `proxy.test.ts` (T11, retro for the cookie copy): break: cookie copy onto the redirect commented out; 2 redirect
  tests failed ("expected undefined to be 'refreshed'"); reverted → 3/3 green. Browser: anonymous `/admin`, `/board`
  → `/login`.
- `lib/auth.test.ts` (T12, retro; extends the user's `homePathFor` tests): break: role mismatch →
  `redirect("/login")`; 2 role-mismatch tests failed ("got 'NEXT_REDIRECT:/login'"); reverted → 10/10 green.
- `app/auth-actions.test.ts` (T12, retro): break: `signIn` returns `error.message`; the generic-error test failed
  ("expected { error: 'Invalid login credentials' }"); reverted → 5/5 green.
- `app/login/login-form.test.tsx` (T14, retro, jsdom): break: email input made uncontrolled (`defaultValue`);
  scenario 15 failed ("expected '' to be 'owner@nomadia.example'"); reverted → 3/3 green.
- T19 final run: `npm test` 8 files / 40 tests green, also with the three Supabase variables emptied in the shell;
  typecheck, lint, build pass; `.next/static` and prerendered `login.html` contain neither the service key (name or
  value) nor the demo password; `check:rls` all checks pass; browser: scenarios 1–5 pass. No `TDD-BREAK` left in
  code.
- T20 (review fixes, SQL + `check:rls`): `t20_review.sql` red ("a user without a role must be rejected", then after
  the design change "New users need a role in app_metadata"); new `check:rls` checks red (6 FAIL: clear category,
  direct owner write, admin insert status/model/external_id, role-less user). First migration version raised on a
  missing role and broke Admin API `createUser` ("Database error creating new user": GoTrue writes app_metadata after
  the insert) → redesigned (no profile without role + `on_auth_user_role_set` trigger); migration history repaired
  (`20261214010600` reverted) and re-applied. Now T20/T05/T06/T07 SQL checks green (T05 adjusted: it assumed
  `bookings` had no owner, stale since the seed), `check:rls` 43/43, seed 5 × updated. `check:rls` sign-outs now
  local scope.
- T21 (session without profile): `lib/auth.test.ts` new cases red ("promise resolved 'null' instead of rejecting";
  "got 'NEXT_REDIRECT:/login'" instead of `/auth/sign-out`); `app/auth/sign-out/route.test.ts` red (module missing);
  `loadSession` + route implemented → 14/14 green.
- T22 + T24 (no-cache headers, 303): `lib/supabase/proxy.test.ts` (new, `updateSession` with a fake SDK calling
  `setAll(cookies, headers)`) red on the headers ("expected null to be 'private, no-cache…'"); `proxy.test.ts` red on
  the headers kept by redirects and on POST ("expected 307 to be 303"); implemented → 15/15 green.
- T23 (local sign-out): 2 new `app/auth-actions.test.ts` cases red ("expected … called with [ { scope: 'local' } ]";
  "expected 'error' to be called"); implemented → 7/7 green.
- T25 (seed attributes): new case passed, break "owners get `email_confirm: false`" made it fail (deep-equal
  mismatch); reverted → 6/6 green.

## Verify run 2026-12-14 (not closed)
- Evidence gathered for AC-1..AC-17 (AC-17 `.env.example` only user-confirmed: file not readable by the assistant).
  `npm test` 40/40 (also offline), typecheck, lint, build, bundle scan, `check:rls` 28/28 pass.
- Living docs written: `docs/functional.md`, `docs/data-model.md`, `docs/architecture.md`.
- Code review: no HIGH. MEDIUM: (1) session with claims but no profile loops `/` ↔ `/login` (req 15 says "treated as
  signed out"); `profiles` query errors swallowed; (2) `@supabase/ssr` anti-cache headers from `setAll(…, headers)`
  dropped in proxy/server clients and not copied onto redirects; (3) hosted sign-ups still unconfirmed and
  `handle_new_user` defaults unknown users to `owner`. LOW: owner trigger not on `owner_id` updates; admin insert
  policy wider than spec; admin can null a category; global sign-out with ignored error; 307 on server-action POSTs;
  test gaps (`updateSession`, anon role and some write checks in `check:rls`, owner attributes in seed-plan test).
- All findings fixed in T20–T26 (user: "corrige todo"). Re-verification: `npm test` 10 files / 50 tests (also with
  Supabase variables emptied), typecheck, lint, build (new route `/auth/sign-out`), bundle scan clean, `check:rls`
  all pass; DB left with 5 users, 5 profiles, 0 tickets; browser scenarios 1–5 pass (Marc's session survived a
  `check:rls` run: local-scope sign-outs). Living docs updated; spec › Deviations written; ADR Accepted. Closed.
- Public sign-ups disabled in the hosted dashboard (confirmed by the user 2026-12-14); defence in depth: a
  self-registered user would get no profile and be signed out.

## Blockers
None. Next: one commit for the whole spec when the user asks.
