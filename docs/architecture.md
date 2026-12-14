# Architecture

## Stack

- **Next.js 16** (App Router, TypeScript strict, Turbopack, Cache Components enabled) — UI, server actions, request
  interception in `proxy.ts`.
- **Supabase** — Postgres (schema via SQL migrations) and Auth (email + password). Development runs against a hosted
  project; the CLI is linked with `npx supabase link`.
- **Tailwind CSS 4** — design tokens in `app/globals.css` (`@theme`): "sorting office" palette, Overpass for UI and
  Source Serif 4 for email text, loaded with `next/font/google`.
- **Vitest** — unit and component tests (`npm test`); jsdom + React Testing Library for components.
- Vercel AI SDK with Anthropic (classification) and Vercel hosting arrive with later specs.

## Access model

Decision: [ADR-20261214005013 — Database-enforced access and owner assignment](../sdd/adr/ADR-20261214005013-data-and-auth.md).

- **Row-level security is the source of truth.** User actions run through a Supabase client bound to the user's
  session (anon key + cookies), so RLS and column grants decide what each role can read and change.
- **Invariants live in triggers**: owner derived from category, update guard per role, `updated_at`, change history.
  See [data-model.md](data-model.md).
- **Service role only for system work** (import, classification, seed and check scripts). The key is read only in
  `lib/supabase/admin.ts` (`import "server-only"`) and in `scripts/`; it never reaches the browser bundle.
- Roles are read from `profiles.role` (database), not from JWT claims.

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
| `lib/auth.ts`, `lib/proxy-redirect.ts` | profile loading, role gating, login gate rules |
| `app/login/`, `app/admin/`, `app/board/`, `components/app-header.tsx` | UI |
| `app/auth/sign-out/route.ts` | ends the local session (target for sessions without a profile) |

## Testing

- **Unit / component (`npm test`)**: pure logic and mocked I/O — seed plan, proxy decision and cookies, auth helpers,
  sign-in / sign-out actions, login form, env guards. No network, Supabase or `.env.local` needed. Developed
  test-first; tests sit next to their code as `*.test.ts(x)`.
- **Integration (`npm run check:rls`)**: signs in as each demo user against the linked project and checks
  visibility, allowed and rejected changes, owner reassignment and the change history, using temporary `CHECK-*`
  tickets.
- Database rules are not unit-tested against mocks.

Source: spec [`data-and-auth`](../sdd/specs/data-and-auth/spec.md).
