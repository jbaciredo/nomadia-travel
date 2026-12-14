# Spec: Deploy and delivery

## Description
The last mandatory piece of the brief (sections 5 "Despliegue" and 8 "Qué entregas"): the application runs on Vercel
at a public URL, against the Supabase project already used in development, with the 50 emails already imported and
classified; the GitHub repository is public with a readable history; and the README contains everything section 8
asks for, plus how to deploy.

The Vercel project is already connected to the GitHub repository (Git integration): a push to `main` builds and
deploys production. Production reuses the linked Supabase project, so no migration, seeding or import runs again.
Secrets are entered by the user in the Vercel dashboard; the assistant never types keys. Production data is left as it
is: no reset, and checks on production do not leave changes behind.

Code changes are expected to be small (configuration, at most a route segment setting for function duration); most of
the work is configuration, checks against the live URL and documentation.

## Modules involved
- Vercel project settings (dashboard, by the user): environment variables, Node.js version, production branch.
- Supabase dashboard (by the user): Auth Site URL; sign-ups stay disabled.
- `package.json` — `engines.node`, only if the plan decides it is needed to pin Node 24 on Vercel.
- `next.config.ts` / `app/admin/actions.ts` / route segment config — only if the function duration must be raised for
  classification calls (decided in the plan against the bundled Next.js and Vercel docs).
- `vercel.json` — function region (added in /sdd:plan).
- `scripts/` — a repeatable check that the client build contains no secrets (`npm run check:bundle`, added in
  /sdd:plan).
- `.env.example` — every variable the app and scripts read, without values.
- `README.md` — live URL, deployment section, the pending "Main decisions" section, "Work in progress" and "What was
  left out" updated.
- `docs/architecture.md` — hosting line and deployment notes, updated by `/sdd:verify`.

## Users and permissions
| Actor | Does |
|-------|------|
| User (author) | Enters secrets in Vercel, changes Vercel / Supabase dashboard settings, pushes to `main`, sends the delivery email |
| Assistant | Writes code and docs, runs local checks, checks the live URL in the browser with the demo credentials |
| Evaluator (anonymous visitor) | Opens the URL, signs in with the demo credentials from the README |

App roles are unchanged: admin sees everything, each owner only their tickets.

## Requirements

### Deployment
1. A production deployment of the `main` branch exists on Vercel at a public `*.vercel.app` URL (or a custom domain)
   and its build passes on Vercel with the same commands as locally (`next build`), on Node.js 24.x as locally.
   Functions run in the region of the Supabase project (amended in /sdd:plan: the project is in `eu-north-1`, Vercel
   was running functions in `iad1`).
2. Production has these environment variables (Production environment): `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`; `CLASSIFIER_MODEL` and
   `CLASSIFIER_MIN_CONFIDENCE` are optional and, when absent, the defaults (`claude-haiku-5-5`, `0.8`) apply. They point
   to the linked Supabase project.
3. Secrets stay server-side in production: the browser bundle and served pages contain neither the service-role key,
   the Anthropic key, nor references to `SUPABASE_SERVICE_ROLE_KEY` / `ANTHROPIC_API_KEY`.
4. Server actions that classify (manual ticket, retry) are allowed to run for the longest classification can take
   (one call with up to 2 retries inside a 30 s total timeout, plus database calls) without the platform cutting them
   off.
5. Supabase Auth's Site URL is the production URL and public sign-up stays disabled.

### Behaviour on the live URL
6. An anonymous visitor to any page is sent to `/login`; each of the five demo users signs in with the README
   credentials and lands on their area (admin → `/admin`, owner → `/board`).
7. The admin sees the 50 imported emails, each with a model category, confidence and reason (classified or "Pending
   review"), none "Unclassified"; `npm run check:import` passes against the same project.
8. An owner sees only their own tickets; moving a card persists across a reload (the card is then moved back to its
   original column).
9. Classification works in production: a manual ticket created from the admin dialog is classified by the model on
   Vercel; the check ticket is then removed so production data stays as it was (see Assumptions).
10. No server errors appear in the Vercel function logs during these checks.

### Delivery
11. `.env.example` lists every variable the app and scripts read, with no values; `.env.local` is not tracked.
12. The README:
    - shows the live URL at the top and removes the "Work in progress" note;
    - has a "Deployment" section: Vercel Git integration, the environment variables and where each goes, Node version,
      the Supabase Auth settings, and that production uses the same Supabase project as local development;
    - says that a free Supabase project pauses after about a week without activity and how to resume it;
    - contains the "Main decisions" section (currently uncommitted), with "What was left out" no longer listing the
      deployment as pending;
    - covers every item of brief section 8: how to run locally, the five demo credentials, the model and why, the prompt
      and output schema design, the low-confidence handling, what was left out, what would be done with more time,
      and how AI assistants were used.
13. The GitHub repository is public and `main` on GitHub contains the deployed commit, with the per-spec history.

## Scenarios
### 1: Evaluator signs in
- Given the production URL `https://nomadia-demo.vercel.app` (fictitious)
- When an anonymous visitor opens `/board`
- Then they land on `/login`, sign in as `marc.oliver@nomadia.example` with the README password and see only Billing
  and payments tickets on the board

### 2: Admin supervises in production
- When the admin signs in on the production URL
- Then `/admin` lists 50 imported tickets, the summary's grand total is 50, and the Unclassified panel is not shown

### 3: Classification on Vercel
- When the admin creates a manual ticket "Elena Ruiz", "elena@agencia-demo.example", "[deploy check] Invoice missing
  VAT number", with a short message
- Then the dialog says "Routed to Billing and payments — Marc Oliver" within the function time limit, and the check
  ticket is removed afterwards

### 4: Missing secret
- Given `ANTHROPIC_API_KEY` is absent in Vercel
- When the admin creates a manual ticket
- Then the ticket is still saved as "Unclassified" with a generic error and no key or provider message is shown (the
  existing behaviour); the requirement 2 check catches the missing variable before delivery

### 5: Secrets in the bundle
- When the production client JavaScript is searched for the secret variable names and values
- Then nothing is found

## Acceptance criteria
- [ ] AC-1: Vercel shows a successful production deployment of the latest `main` commit, reachable at a public URL
      (Vercel dashboard or `vercel ls`; the URL opens the login page).
- [ ] AC-2: The production environment has the four required variables, pointing to the linked project (user
      confirms in the dashboard; `vercel env ls production` lists the names without values).
- [ ] AC-3: Neither the local `next build` client output (`.next/static`) nor the production pages contain the
      secret variable names or values (search of the build output; browser check of loaded scripts).
- [ ] AC-4: Classifying server actions have a function time limit of at least the worst-case classification time,
      or the platform default already covers it (documented with the source in the design).
- [ ] AC-5: Browser check on the live URL: anonymous redirect to `/login`; all five demo users sign in and land on
      their area; an owner sees only their tickets; a card move persists after reload and is undone.
- [ ] AC-6: Browser check on the live URL: the admin sees 50 imported tickets, none unclassified; `npm run
      check:import` passes.
- [ ] AC-7: A manual ticket is classified on production and then removed; production ticket count is back to its
      previous value.
- [ ] AC-8: Vercel function logs show no errors during the checks.
- [ ] AC-9: `.env.example` lists all variables without values and `.env.local` is untracked (`git ls-files`).
- [ ] AC-10: The README has the live URL, the Deployment section, the Supabase pause note, the Main decisions section,
      and each brief section 8 item (checklist in the verify report); no "Work in progress" note or "deployment pending"
      line remains.
- [ ] AC-11: `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass; the final commit is on
      `origin/main` and the repository is public.

## Assumptions
- **Production reuses the linked Supabase project** (`nomadia`), so the schema, demo users and the 50 classified
  emails are already there (user decision). Development and evaluation share one database.
- **The Vercel project is already connected to GitHub** and deploys `main` to production (user decision). Read in
  /sdd:plan: project `nomadia-travel`, production Ready at `https://nomadia-travel-taupe.vercel.app`; variables are
  listed in T01.
- **Production data is left as it is** (user decision): no reset of statuses, corrections or history. The only
  writes the checks make are undone (a card move put back; the manual check ticket deleted with the service role from
  a local one-off step, since the app has no delete). If the user prefers no writes at all on production, AC-7
  becomes "verified only through Vercel logs of a real classification" and the card move is checked on a ticket and
  undone, or skipped.
- **No keep-alive job** (user decision): the README documents the free-tier pause; the user resumes the project if
  needed during the evaluation.
- The secrets are entered by the user; the assistant does not run `vercel env add` with key values.
- Vercel's Node.js version is set to 24.x to match local development; whether this needs `engines.node` or only the
  dashboard setting is decided in the plan.
- The function duration default on the Vercel plan in use is checked in the plan; if it is below the worst case
  (30 s total model time plus database time), the classifying actions get an explicit `maxDuration`.
- No custom domain; the `*.vercel.app` URL is the delivered link.
- Email + password sign-in needs no redirect URLs; the Site URL is set for correctness only.
- `.env.example` cannot be read by the assistant's file tools (permission settings); its contents are checked in the
  plan by another means or confirmed by the user.
- Context7 is not authorised in this session; Vercel and Next.js details are checked in the bundled Next.js docs and
  the Vercel CLI help.

## Out of scope
- Sending the delivery email to Fusuma (the user does it).
- Section 9 optionals, a keep-alive job, preview-environment databases, custom domain, monitoring or analytics.
- Fixing the admin view's open LOW issues.
- Resetting or re-importing production data.
