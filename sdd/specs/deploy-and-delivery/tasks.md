# Tasks: Deploy and delivery

- [ ] T01: Link the CLI and complete the production environment
  - Module: Vercel / Supabase configuration
  - Files: — (`.vercel/` is git-ignored)
  - Depends on: —
  - Done when: `vercel link --yes --project nomadia-travel --scope juli-team1` succeeded; `vercel env ls production`
    lists `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and
    `ANTHROPIC_API_KEY` (the user adds any missing one in the dashboard); the user confirmed the values point to project
    `ftnfszoonjmiwlkcpqon` and set the Supabase Auth Site URL to `https://nomadia-travel-taupe.vercel.app` with sign-up
    off
  - Covers: AC-2

- [x] T02: Runtime configuration — Node 24, Stockholm region, function limit for classification
  - Module: web
  - Files: `package.json`, `vercel.json`, `app/admin/page.tsx`
  - Depends on: —
  - Done when: `engines.node` is `"24.x"`, `vercel.json` sets `"regions": ["arn1"]`, `app/admin/page.tsx` exports
    `maxDuration = 60`; `npm run build` passes locally (deployment check in T06); spec requirement 1 amended with the
    region
  - Covers: AC-4

- [x] T03: Bundle secret check (`npm run check:bundle`)
  - Module: web (scripts)
  - Files: `scripts/bundle-secrets.ts`, `scripts/check-bundle-secrets.ts`, `package.json`; test
    `scripts/bundle-secrets.test.ts`
  - Depends on: —
  - Done when: unit tests of `findSecretLeaks` seen failing, then passing; after `npm run build`,
    `npm run check:bundle` prints `No secrets found in N client files.` and exits 0
  - Covers: AC-3

- [x] T04: `.env.example`
  - Module: docs
  - Files: `.env.example`
  - Depends on: —
  - Done when: `.env.example` lists the six variables of the design without values and `git ls-files` shows
    `.env.example` but not `.env.local`
  - Covers: AC-9
  - Verified manually by the user on 2026-12-14 (the assistant's tools cannot read the file).

- [x] T10: README delivery content (split from T04)
  - Module: docs
  - Files: `README.md`
  - Depends on: T02, T03
  - Done when: README has the live URL at the top, no "Work in progress" note, a Deployment section (Git integration,
    variables table, Node 24, region, Supabase Auth settings, shared database), the Supabase pause note, the Main
    decisions section with deployment no longer pending, `check:bundle` in the scripts table, and every brief section 8
    item (checklist written in STATE.md)
  - Covers: AC-10

- [x] T05: Local quality gates
  - Module: web
  - Files: —
  - Depends on: T02, T03, T10
  - Done when: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run check:bundle` pass
  - Covers: AC-3, AC-11

- [ ] T06: Spec commit, push and production deployment
  - Module: git / Vercel
  - Files: —
  - Depends on: T01, T05
  - Done when: with the user's go-ahead, one commit `feat(deploy-and-delivery): …` (no AI attribution) is on
    `origin/main`; `vercel inspect nomadia-travel-taupe.vercel.app` shows status Ready for that commit with functions in
    `arn1`; the project builds on Node 24.x; the repository is public (`gh repo view --json visibility`)
  - Covers: AC-1, AC-4, AC-11

- [ ] T07: Live checks — access, owner board, admin data
  - Module: production (built-in browser, scripts)
  - Files: —
  - Depends on: T06
  - Done when: on `https://nomadia-travel-taupe.vercel.app` an anonymous visit to `/board` lands on `/login`; all five
    demo users sign in and land on `/admin` or `/board`; an owner sees only their category; a card moved to another
    column stays after reload and is moved back; the admin sees 50 imported tickets and no Unclassified panel;
    `npm run check:import` passes; the scripts loaded by the browser contain neither secret name
  - Covers: AC-3, AC-5, AC-6

- [ ] T08: Live classification check and cleanup
  - Module: production
  - Files: — (one-off delete script in the scratchpad, not committed)
  - Depends on: T07
  - Done when: the ticket count is noted; the admin creates "[deploy check] Invoice missing VAT number" from Elena Ruiz
    (`elena@agencia-demo.example`) and the dialog shows a classification outcome; the one-off script deletes that ticket
    (only if subject starts with `[deploy check]` and source is `manual`); the ticket count equals the noted value
  - Covers: AC-7

- [ ] T09: Production logs
  - Module: Vercel
  - Files: —
  - Depends on: T07, T08
  - Done when: `vercel logs` for the production deployment covering T07–T08 shows no error-level entries (any error is
    fixed in a follow-up commit and T07–T09 rerun)
  - Covers: AC-8
