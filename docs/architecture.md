# Architecture

## Stack

- **Next.js 16** (App Router, TypeScript strict, Turbopack, Cache Components enabled) — UI, server actions, request
  interception in `proxy.ts`.
- **Supabase** — Postgres (schema via SQL migrations) and Auth (email + password). Development runs against a hosted
  project; the CLI is linked with `npx supabase link`.
- **Tailwind CSS 4** — design tokens in `app/globals.css` (`@theme`): "sorting office" palette, Overpass for UI and
  Source Serif 4 for email text, loaded with `next/font/google`.
- **Vitest** — unit and component tests (`npm test`); jsdom + React Testing Library for components.
- **Vercel AI SDK 7** with the Anthropic provider and **Zod** — classification with structured output. Default model
  `claude-haiku-5-5`.
- Vercel hosting arrives with a later spec.

## Access model

Decision: [ADR-20261214005013 — Database-enforced access and owner assignment](../sdd/adr/ADR-20261214005013-data-and-auth.md).

- **Row-level security is the source of truth.** User actions run through a Supabase client bound to the user's
  session (anon key + cookies), so RLS and column grants decide what each role can read and change.
- **Invariants live in triggers**: owner derived from category, update guard per role, `updated_at`, change history.
  See [data-model.md](data-model.md).
- **Service role only for system work** (import, classification, seed and check scripts). The key is read only in
  `lib/supabase/admin.ts` (`import "server-only"`) and in `scripts/`; it never reaches the browser bundle.
- Roles are read from `profiles.role` (database), not from JWT claims.

## Classification and import

Decision: [ADR-20261214025040](../sdd/adr/ADR-20261214025040-classification-and-import.md).

- **One core, dependencies injected.** `lib/classification/` receives the model and the database client as parameters;
  `service.ts` (`server-only`) is the only place that builds them from the environment. It serves the server actions in
  `app/admin/actions.ts` and `scripts/import-emails.ts`, which runs under `tsx --conditions=react-server` so that
  `server-only` resolves to an empty module.
- **Flow:** load ticket and categories → build the prompt (categories from the database, email delimited and escaped) →
  one `generateText` call with a Zod schema (2 retries, 30 s) → decide the outcome against the threshold →
  `record_classification` or a failure update. Triggers assign the owner and log the event.
- **Secrets:** `ANTHROPIC_API_KEY` is read only in `lib/classification/settings.ts` (`server-only`). Stored and returned
  errors never include provider messages, email text or variable values.

## Request flow

1. `proxy.ts` runs on every page request: `lib/supabase/proxy.ts` refreshes the session cookies (`getClaims`) and
   applies the no-cache headers `@supabase/ssr` requires (`Cache-Control`, `Expires`, `Pragma`, so a CDN never serves
   one user's session to another); then the pure `proxyRedirectFor(path, isSignedIn)` (`lib/proxy-redirect.ts`)
   decides: anonymous → `/login`, signed-in on `/login` → `/`, otherwise continue. Redirects carry the refreshed
   cookies and those headers; GET/HEAD get 307, other methods (server actions) 303.
2. Role gating happens in server layouts: `requireProfile("admin" | "owner")` (`lib/auth.ts`) loads the profile and
   redirects: no session → `/login`; a session without a profile → `/auth/sign-out` (a GET route that ends the
   local session, avoiding a `/login` ↔ `/` loop); role mismatch → the user's own area. A failing profile query
   raises an error instead of counting as "no profile". `app/page.tsx` redirects by role.
3. Because auth gating needs request cookies, `/`, `app/admin/layout.tsx` and `app/board/layout.tsx` export
   `instant = false` (Cache Components), and `lib/supabase/server.ts` calls `await io()` before the auth client reads
   the clock.
4. Sign-in / sign-out are server actions in `app/auth-actions.ts`; errors never expose the provider's message.
   Sign-out uses local scope (shared demo accounts) and always lands on `/login`.

## Code map

| Path | Role |
|------|------|
| `supabase/migrations/` | schema, triggers, RLS, grants |
| `supabase/seed/demo-users.json` | demo users (data) |
| `scripts/seed-plan.ts` / `scripts/seed-users.ts` | pure seed plan / network calls (`npm run seed:users`) |
| `scripts/check-rls.ts` | integration check of RLS and triggers (`npm run check:rls`) |
| `lib/supabase/` | env guard, server / browser / admin clients, proxy session refresh |
| `lib/classification/` | schema, prompt, model call, outcome, persistence, orchestration, service |
| `lib/import/`, `scripts/import-emails.ts` | file validation, import plan and runner (`npm run import:emails`) |
| `scripts/check-import.ts` | read-only check of the imported data (`npm run check:import`) |
| `lib/tickets/`, `app/admin/actions.ts` | manual-ticket validation; admin retry and create actions |
| `lib/auth.ts`, `lib/proxy-redirect.ts` | profile loading, role gating, login gate rules |
| `app/login/`, `app/admin/`, `app/board/`, `components/app-header.tsx` | UI |
| `app/auth/sign-out/route.ts` | ends the local session (target for sessions without a profile) |

## Testing

- **Unit / component (`npm test`)**: pure logic and mocked I/O — seed plan, proxy decision and cookies, auth helpers,
  sign-in / sign-out actions, login form, env guards, classification (mock model), import and admin actions. No
  network, Supabase, model or `.env.local` needed. Developed
  test-first; tests sit next to their code as `*.test.ts(x)`.
- **Integration (`npm run check:rls`)**: signs in as each demo user against the linked project and checks
  visibility, allowed and rejected changes, owner reassignment, the change history and `record_classification`, using
  temporary `CHECK-*` tickets. `npm run check:import` checks the imported emails.
- Database rules are not unit-tested against mocks.

Sources: specs [`data-and-auth`](../sdd/specs/data-and-auth/spec.md) and [`classification-and-import`](../sdd/specs/classification-and-import/spec.md).
