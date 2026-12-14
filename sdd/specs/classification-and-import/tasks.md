# Tasks: Classification and import

Every task that adds TypeScript follows the TDD workflow of design.md › Tests (test first, red for the expected
reason, then green) and records the red run in STATE.md › TDD log.

- [x] T01: Dependencies, scripts and environment template
  - Module: web
  - Files: `package.json`, `.env.example`
  - Depends on: —
  - Done when: `ai@7.1.5`, `@ai-sdk/anthropic@4.0.120`, `zod@4.6.7` installed (`npm ls`); scripts `import:emails`
    and `check:import` present; `.env.example` has `ANTHROPIC_API_KEY=`, `CLASSIFIER_MODEL=claude-haiku-5-5`,
    `CLASSIFIER_MIN_CONFIDENCE=0.8` (edited by the user if the assistant cannot open the file); the user has put
    `ANTHROPIC_API_KEY` in `.env.local`; `npm test` and `npm run typecheck` still pass.
  - Covers: AC-14 (env part)

- [x] T02: Migration — `low_confidence` classification state
  - Module: web
  - Files: `supabase/migrations/20261214020000_low_confidence_state.sql`
  - Depends on: T01
  - Done when: `npm run db:push -- --yes` applies it; `select enum_range(null::public.classification_state)` returns
    `{unclassified,classified,low_confidence}`.
  - Covers: AC-8

- [x] T03: Migration — `record_classification` function and generated types
  - Module: web
  - Files: `supabase/migrations/20261214020100_record_classification.sql`, `lib/database.types.ts`
  - Depends on: T02
  - Done when: applied with `db:push`; the rolled-back SQL script of design.md › Other levels passes (classified,
    low_confidence, second call null, admin category kept, `22023`, `42501` for `authenticated`); `npm run db:types`
    regenerated and `npm run typecheck` passes.
  - Covers: AC-8, AC-4 (database side)

- [x] T04: Output schema and classifier settings
  - Module: web
  - Files: `lib/classification/schema.ts`, `lib/classification/settings.ts` (+ tests)
  - Depends on: T01
  - Done when: `schema.test.ts` and `settings.test.ts` seen red then green with the cases of design.md.
  - Covers: AC-1, AC-7 (settings)

- [x] T05: Prompt builder
  - Module: web
  - Files: `lib/classification/prompt.ts` (+ test)
  - Depends on: T04
  - Done when: `prompt.test.ts` red then green; the instructions text matches design.md › Prompt.
  - Covers: AC-2

- [x] T06: Outcome decision and classifier call
  - Module: web
  - Files: `lib/classification/outcome.ts`, `lib/classification/classifier.ts` (+ tests)
  - Depends on: T05
  - Done when: `outcome.test.ts` and `classifier.test.ts` (MockLanguageModelV4) red then green; `classifyEmail`
    never throws.
  - Covers: AC-3

- [x] T07: Persistence, orchestration and classification service
  - Module: web
  - Files: `lib/classification/store.ts`, `lib/classification/classify-ticket.ts`, `lib/classification/service.ts`
    (+ tests for the first two)
  - Depends on: T03, T06
  - Done when: `store.test.ts` and `classify-ticket.test.ts` red then green; `service.ts` imports `server-only` and
    typechecks.
  - Covers: AC-4, AC-13 (server-only)

- [x] T08: Emails-file validation and import plan
  - Module: web
  - Files: `lib/import/emails-file.ts`, `lib/import/import-plan.ts` (+ tests)
  - Depends on: T01
  - Done when: `emails-file.test.ts` and `import-plan.test.ts` red then green, including scenario 7; parsing the real
    `docs/emails.json` in a test gives 50 valid, 0 invalid.
  - Covers: AC-5

- [x] T09: Import runner and script
  - Module: web
  - Files: `lib/import/run-import.ts`, `scripts/import-emails.ts` (+ test for the runner)
  - Depends on: T07, T08
  - Done when: `run-import.test.ts` red then green (first run, re-run, failure, concurrency, summary, exit code);
    the script typechecks and, run with `NEXT_PUBLIC_SUPABASE_URL` emptied, exits 1 naming the variable without
    writing anything (proves the `--conditions=react-server` import path loads).
  - Covers: AC-5, AC-10 (logic)

- [x] T10: Manual-ticket validation and admin server actions
  - Module: web
  - Files: `lib/tickets/manual-ticket.ts`, `app/admin/actions.ts` (+ tests)
  - Depends on: T07
  - Done when: `manual-ticket.test.ts` and `actions.test.ts` red then green for scenarios 8–12 and the result table
    of design.md; `actions.ts` imports `server-only`.
  - Covers: AC-6, AC-13 (server-only)

- [x] T11: Extend the RLS integration check
  - Module: web
  - Files: `scripts/check-rls.ts`
  - Depends on: T03
  - Done when: the new checks (low-confidence fixture `CHECK-C` visible only to the admin; `record_classification`
    rejected for owner and admin sessions) pass together with all previous checks in `npm run check:rls`, and each
    was shown failing with a temporary break in the script (the RPC called with the service-role client instead of
    the user session; `CHECK-C` written as `classified`), reverted afterwards and recorded in the TDD log.
  - Covers: AC-12

- [x] T12: Real import and import check (user + assistant)
  - Module: web
  - Files: `scripts/check-import.ts`
  - Depends on: T09, T11
  - Done when: `npm run import:emails` on the linked project ends with `failed 0` (re-run only for transient
    failures); a second run prints `Inserted 0` and classifies nothing, with `updated_at` unchanged;
    `npm run check:import` passes (50 tickets, fields identical, none unclassified, owners correct, low confidence
    unassigned, MAIL-017 `tech_support` and `new`); `npm run check:rls` still passes. Per-category and per-state
    counts and the low-confidence ids recorded in STATE.md.
  - Covers: AC-9, AC-10, AC-11, AC-12

- [x] T13: README
  - Module: web
  - Files: `README.md`
  - Depends on: T12
  - Done when: README documents the import command (safe to re-run, exit code), `check:import`, the three new
    variables, the model chosen (`claude-haiku-5-5`) and why, the prompt and output schema (delimiters, escaping,
    "team that acts first", confidence), prompt-injection handling (MAIL-017), the low-confidence policy with the
    threshold and the real counts from T12, and the dependency on `--conditions=react-server`.
  - Covers: AC-14

- [x] T14: Final verification
  - Module: web
  - Files: —
  - Depends on: T01–T13
  - Done when: `npm test` passes, also with `ANTHROPIC_API_KEY` and the three Supabase variables emptied;
    `npm run typecheck`, `npm run lint`, `npm run build` pass; `.next/static` contains neither `ANTHROPIC_API_KEY`
    nor `SUPABASE_SERVICE_ROLE_KEY` (names or values); no `TDD-BREAK` left in code.
  - Covers: AC-7, AC-13
