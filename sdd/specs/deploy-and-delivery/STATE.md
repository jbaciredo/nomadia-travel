# State: deploy-and-delivery
Deploy and delivery — production deployment on Vercel against the existing Supabase project, verified with the demo
users, and a README that covers everything the brief asks to deliver.

## Phases
- [x] /sdd:spec — 2026-12-14
- [x] /sdd:plan — 2026-12-14
- [ ] /sdd:apply
- [ ] /sdd:verify

## Tasks
- [ ] T01: Link the CLI and complete the production environment — AC-2
- [x] T02: Runtime configuration — Node 24, Stockholm region, function limit for classification — AC-4
- [x] T03: Bundle secret check (`npm run check:bundle`) — AC-3
- [x] T04: `.env.example` — AC-9 (verified manually by the user, 2026-12-14)
- [x] T10: README delivery content, split from T04 (depends on T02, T03) — AC-10
- [x] T05: Local quality gates (depends on T02, T03, T10) — AC-3, AC-11
- [ ] T06: Spec commit, push and production deployment (depends on T01, T05) — AC-1, AC-4, AC-11
- [ ] T07: Live checks — access, owner board, admin data (depends on T06) — AC-3, AC-5, AC-6
- [ ] T08: Live classification check and cleanup (depends on T07) — AC-7
- [ ] T09: Production logs (depends on T07, T08) — AC-8

## Notes to resume
- /sdd:apply 2026-12-14: `vercel link` done (it also added `VERCEL_OIDC_TOKEN` to `.env.local`; the other variables
  are intact). `vercel env ls production` lists the four required variables plus `CLASSIFIER_MODEL`. T01 waits for the
  user to confirm the values point to `ftnfszoonjmiwlkcpqon` and that the Supabase Site URL is set with sign-up off.
- Local gates (T05): 50 test files / 380 tests pass, typecheck and lint clean, `next build` passes,
  `check:bundle`: "No secrets found in 19 client files."
- Brief section 8 checklist (README, T10): live Vercel link (top) ✓; public repo with per-spec history (T06) —;
  how to run locally ("Local development") ✓; five demo credentials ✓; model and why ("Main decisions", "Model") ✓;
  prompt and output schema ("Prompt and output schema", "Prompt injection") ✓; low-confidence handling
  ("When the model is unsure or fails", "Low confidence and failures") ✓; what was left out ✓; with more time ✓;
  AI assistant usage ✓; plus "Deployment" section and Supabase pause note ✓.
- Spec approved by the user on 2026-12-14, including creating and then deleting one manual check ticket on
  production (AC-7).
- User decisions (2026-12-14): reuse the linked Supabase project (`nomadia`) as production; the Vercel project is
  already connected to the GitHub repo (`jbaciredo/nomadia-travel`, public); no keep-alive job, only document the
  free-tier pause; production data stays as it is (no reset).
- The uncommitted "Main decisions" section of `README.md` belongs to this spec's README work.
- `.env.example` is blocked for the assistant's file tools and for `git show` by permission settings. The user
  verified it manually (T04 done, 2026-12-14). The README part of the old T04 is still pending as T10 (README still
  has the "Work in progress" note and "Deployment to Vercel is still pending").
- /sdd:plan found: Vercel project `nomadia-travel` (team `juli-team1`) on Node 26.x, functions in `iad1`; Supabase in
  `eu-north-1`. Spec requirement 1 amended (Node 24, function region next to the database); spec modules list gained
  `vercel.json` and the bundle check; requirement 4 corrected (30 s is the total model timeout, not per attempt).

## Blockers
- T01: user confirmation of production variable values and Supabase Auth settings (needed before T06).
