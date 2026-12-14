# State: classification-and-import
Classification and import — LLM classification of support emails (Vercel AI SDK + Anthropic), idempotent import of
`docs/emails.json`, retry and manual-ticket server actions.

## Phases
- [x] /sdd:spec — 2026-12-14
- [x] /sdd:plan — 2026-12-14
- [x] /sdd:apply
- [x] /sdd:verify — 2026-12-14

## Tasks
- [x] T01: Dependencies, scripts and environment template — depends on —
- [x] T02: Migration — `low_confidence` classification state — depends on T01
- [x] T03: Migration — `record_classification` function and generated types — depends on T02
- [x] T04: Output schema and classifier settings — depends on T01
- [x] T05: Prompt builder — depends on T04
- [x] T06: Outcome decision and classifier call — depends on T05
- [x] T07: Persistence, orchestration and classification service — depends on T03, T06
- [x] T08: Emails-file validation and import plan — depends on T01
- [x] T09: Import runner and script — depends on T07, T08
- [x] T10: Manual-ticket validation and admin server actions — depends on T07
- [x] T11: Extend the RLS integration check — depends on T03
- [x] T12: Real import and import check (user + assistant) — depends on T09, T11
- [x] T13: README — depends on T12
- [x] T14: Final verification — depends on T01–T13

Details: `tasks.md`. Design: `design.md`. ADR: `sdd/adr/ADR-20261214025040-classification-and-import.md`.

## Notes to resume
- Spec approved by the user 2026-12-14 (assumptions accepted as written). Next: `/sdd:plan`.
- Decisions taken in /sdd:spec (user, 2026-12-14):
  - Import is a documented script (`npm run import:emails`) over a reusable server-only core; an admin button may
    reuse it later (admin-view).
  - This spec delivers the classification service and the admin-only server actions `retryClassification` and
    `createManualTicket` (with tests); their UI (form, buttons) belongs to `admin-view`.
  - Low confidence: below the threshold the ticket is **not assigned** — it keeps the model's proposal but has no
    effective category or owner until the admin sets one. README must explain this.
  - No model evaluation script: Haiku is the default (decided in planning), justified qualitatively in the README.
- Plan 2026-12-14: AI SDK 7 API checked on ai-sdk.dev (Context7 unavailable): `generateText` + `Output.object`,
  `instructions` (was `system`), `timeout: { totalMs }`, `NoObjectGeneratedError`, `MockLanguageModelV4` from
  `ai/test`; Claude 5 models reject `temperature`. Not confirmed against the installed 7.1.5 — check types in T06.
- Plan: the import script reuses the `server-only` service via `tsx --conditions=react-server` (ADR fallback: inject
  a script-built model and client into the same core).
- Unconfirmed points are listed in spec.md › Assumptions (threshold 0.8 — user decision 2026-12-14, state name, field limits, exit code…).

## Blockers
None

## TDD log
All red runs on 2026-12-14, before the implementation existed.

| Task | Red run | Green |
|------|---------|-------|
| T03 (SQL) | rolled-back script: `record_classification` does not exist (42883) | `ALL_CHECKS_PASSED`, no rows left |
| T04 | `schema.test.ts`, `settings.test.ts`: module not found | pass |
| T05 | `prompt.test.ts`: module not found | pass |
| T06 | `outcome.test.ts`, `classifier.test.ts`: module not found | pass |
| T07 | `store.test.ts`, `classify-ticket.test.ts`: module not found | pass |
| T08 | `emails-file.test.ts`, `import-plan.test.ts`: module not found | pass |
| T09 | `run-import.test.ts`: module not found; script with the URL emptied exits 1 naming it | pass |
| T10 | `manual-ticket.test.ts`, `actions.test.ts`: module not found | pass |
| T11 | RPC with the service-role client: 2 FAIL ("cannot call"); CHECK-C as `classified`: 2 FAIL | restored, all pass |
| T12 | `check:import` before the import: 3 FAIL | all pass |

## Real run (T12, 2026-12-14)
- First import: 50 inserted, 45 classified, 5 low confidence, 0 failed. Second: 0 inserted, no row changed.
- Model category: billing 12, bookings 15, on_site_incidents 12, tech_support 11.
- Low confidence: MAIL-006 (0.72), MAIL-028 (0.60), MAIL-030 (0.70), MAIL-037 (0.60), MAIL-041 (0.60).

## Implementation choices not written in design.md
- A blank `CLASSIFIER_MIN_CONFIDENCE` counts as unset (`Number("")` is 0, which would assign everything).
- The import script checks the model settings and API key before writing anything.
- `createManualTicket` reports `unclassified` if the new ticket was already handled by another writer (`not_pending`).
- `lib/classification/test-model.ts` holds the mock-model helper shared by two test files.

## T14
- 147 tests (also with the four variables emptied), typecheck, lint and build pass; no `TDD-BREAK`.
- `.next/static` has neither the secret names nor their values (values checked by the user, result OK).

## Verification (2026-12-14)
- AC-1 to AC-14 met. 151 tests, typecheck, lint, build, `check:import` and `check:rls` (60 checks) pass.
- Code review: no HIGH; 2 MEDIUM and 4 LOW, all fixed. New tests seen red first (4 failing); new `check:rls` checks
  seen failing on a deliberately broken copy (9 FAIL).
- AC-10 (no row changes on a second import) and the secret **values** in `.next/static` were checked by hand, not by a
  repeatable script.
