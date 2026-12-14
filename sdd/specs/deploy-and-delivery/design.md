# Design: Deploy and delivery

## Current state (read 2026-12-14)
- Vercel project `nomadia-travel` (team `juli-team1`), connected to GitHub, framework preset Next.js, root `.`,
  **Node.js 26.x** (local development uses 24.x).
- Production deployment `dpl_Cx23MNh8TVzYX7EisGisEf65MAib` is **Ready**, aliased to
  `https://nomadia-travel-taupe.vercel.app` (the delivered URL) and `nomadia-travel-git-main-juli-team1.vercel.app`.
- Functions run in **`iad1`** (Washington, D.C.); the Supabase project (`ftnfszoonjmiwlkcpqon`) is in **`eu-north-1`**
  (Stockholm). Every page makes several sequential Supabase calls (session refresh in `proxy.ts`, profile, data), each
  crossing the Atlantic.
- The local checkout is not linked (`.vercel/` absent; it is git-ignored). Environment variables of the project have
  not been listed yet.
- Classification: `generateText` with `maxRetries: 2` and `timeout: { totalMs: 30_000 }`
  (`lib/classification/classifier.ts`), so a classification takes at most ~30 s in total, plus a few database calls.

## Decisions
1. **Node 24 pinned in the repository**: `package.json` gets `"engines": { "node": "24.x" }`. Vercel uses `engines`
   over the dashboard setting, so local and production match without relying on a manual setting.
2. **Functions in Stockholm**: a `vercel.json` with `"regions": ["arn1"]` puts functions next to the database
   (`eu-north-1`). One region is allowed on every plan. Small and reversible; it changes no behaviour, only latency.
   *Spec amendment*: requirement 1 gains "functions run in the region of the Supabase project" (added to spec.md).
3. **Explicit function limit for classification**: `export const maxDuration = 60` in `app/admin/page.tsx`. Server
   actions take the `maxDuration` of the page that renders them (Next.js docs, `route-segment-config/maxDuration.md`),
   and the two classifying actions (`createManualTicket`, `retryClassification`) are used only on `/admin`. 60 s is
   twice the worst-case model time (30 s) and below every plan's ceiling; the platform default (300 s with Fluid
   compute) already covers it, but the value makes the requirement visible in code instead of depending on a
   dashboard default. Category correction and status changes do not call the model and keep the default.
4. **Secret leak check as a repeatable script**: `npm run check:bundle` searches the client build output for the
   secret variable names and their values, without printing values. Pure search logic is unit-tested.
5. **One spec commit, then live checks.** Live checks need the new configuration deployed, so the spec's code and docs
   are committed and pushed (with the user's go-ahead) before the browser checks; anything the checks reveal goes in a
   follow-up commit. This keeps "commit per spec" for the implementation.
6. **Production check ticket removed with a one-off script outside the repo** (scratchpad), run with
   `tsx --env-file=.env.local`: deletes exactly one ticket by id, only if its subject starts with `[deploy check]` and
   its `source` is `manual`. Its `ticket_events` rows go with it (`ticket_id … on delete cascade`,
   `20261214010300_ticket_events.sql`). Not committed: the app has no delete feature and the spec keeps it that way.
7. No ADR: every decision is configuration, cheap to reverse, with no contract, data or security change.

## Files (create / modify)
| Path | What it does or what changes |
|------|------------------------------|
| `package.json` | `"engines": { "node": "24.x" }`; script `"check:bundle": "tsx --env-file=.env.local scripts/check-bundle-secrets.ts"` |
| `vercel.json` (new) | `{ "$schema": "https://openapi.vercel.sh/vercel.json", "regions": ["arn1"] }` |
| `app/admin/page.tsx` | `export const maxDuration = 60;` next to `instant = false` |
| `scripts/bundle-secrets.ts` (new) | pure `findSecretLeaks(files, secrets)` |
| `scripts/bundle-secrets.test.ts` (new) | unit tests of `findSecretLeaks` |
| `scripts/check-bundle-secrets.ts` (new) | reads `.next/static/**/*.{js,css,html,json}`, calls `findSecretLeaks`, prints file + secret name, exit code |
| `.env.example` | completed if a variable is missing (contents checked in T04) |
| `README.md` | live URL, Deployment section, Supabase pause note, Main decisions (pending diff), WIP note and "deployment pending" removed, `check:bundle` in the scripts table |
| `docs/architecture.md` | hosting section (by `/sdd:verify`) |
| `sdd/specs/deploy-and-delivery/spec.md` | requirement 1 amended (region) |

## Data
No schema change, no migration. Production data is not modified, apart from the check ticket created and deleted in
T08 and a card move that is undone in T07.

## Contracts

### `findSecretLeaks`
```ts
export type SecretToCheck = { name: string; value: string | undefined };
export type BundleFile = { path: string; content: string };
export type SecretLeak = { path: string; secret: string; match: "name" | "value" };

export function findSecretLeaks(files: BundleFile[], secrets: SecretToCheck[]): SecretLeak[];
```
- Looks for each secret's **name** and, when `value` is a non-empty string of at least 8 characters, its **value**.
  Shorter or missing values are not searched (avoids false positives; real keys are far longer).
- One leak per (path, secret, match); results in file order, then secret order.
- Never returns or includes the value itself.

### `check-bundle-secrets.ts`
- Secrets checked: `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY` (names and values from `process.env`).
- Input: every file under `.next/static/` with extension `.js`, `.css`, `.html` or `.json`. If `.next/static/` does
  not exist: prints `Run "npm run build" first.` and exits 1.
- Output: `No secrets found in N client files.` and exit 0; or one line per leak
  `LEAK <path>: <secret name> (<name|value>)` and exit 1. Values are never printed.

### Vercel environment (Production)
| Variable | Required | Value source |
|----------|----------|--------------|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase → API (anon / publishable) |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Supabase → API (service role / secret); server only |
| `ANTHROPIC_API_KEY` | yes | Anthropic Console; server only |
| `CLASSIFIER_MODEL` | no (default `claude-haiku-5-5`) | — |
| `CLASSIFIER_MIN_CONFIDENCE` | no (default `0.8`) | — |

The assistant lists names only (`vercel env ls production`); the user adds or fixes values in the dashboard.

### Supabase Auth (dashboard, user)
- Site URL: `https://nomadia-travel-taupe.vercel.app`.
- "Allow new users to sign up": off (already).

## Flow
1. Link the local checkout (`vercel link --yes --project nomadia-travel --scope juli-team1`), list production
   variable names, user completes them and sets the Supabase Site URL.
2. Local changes: engines, `vercel.json`, `maxDuration`, bundle check, README, `.env.example`.
3. Local gates: `npm test`, `typecheck`, `lint`, `build`, `check:bundle`.
4. User approves; one commit `feat(deploy-and-delivery): …` pushed to `origin/main`; Vercel builds; `vercel inspect`
   on the production alias shows Ready, the new commit, region `arn1`.
5. Live checks in the built-in browser on `https://nomadia-travel-taupe.vercel.app`: anonymous redirect; five sign-ins;
   owner isolation; card move + reload + undo; admin sees 50 imported tickets, none unclassified; `check:import`;
   browser check of loaded scripts for the secret names.
6. Manual check ticket on production (`[deploy check] …`), outcome recorded, then deleted by the one-off script; ticket
   count back to its previous value.
7. `vercel logs` for the production deployment during the checks: no errors.
8. Follow-up commit only if steps 5–7 required changes.

## Tests
- **Unit (Vitest)**: `findSecretLeaks` — name found; value found; value shorter than 8 or undefined not searched;
  no leak in clean files; several files and secrets ordered; result never contains the value. Seen failing first.
- **No unit test** for `engines`, `vercel.json` or `maxDuration`: they are platform configuration, checked on the real
  deployment (`vercel inspect` / project settings) in T06.
- **Integration / live**: `npm run check:bundle` (local build output), `npm run check:import` (production database),
  browser checks on the production URL (T07, T08), Vercel logs (T09).
- No end-to-end test suite is added (out of scope).

## ADRs
None (see decision 7).
