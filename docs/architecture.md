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

## Board and ticket page

Decision: [ADR-20261214095844](../sdd/adr/ADR-20261214095844-owner-board.md).

- **One write path for status:** `updateTicketStatus` (`app/tickets/actions.ts`) runs with the user's session, so RLS
  and the update guard authorise it. It refreshes the page after a save or a database error, but not when no row
  changed (the ticket was reassigned): the board refreshes itself and the ticket page keeps its message.
- **Optimistic updates:** `useStatusMoves` (`useOptimistic`) shows a move at once and falls back to the server's data
  when the action ends, which also rolls back a failed save.
- **Reads** go through `lib/tickets/queries.ts` with the session client; the rest of `lib/tickets/` is pure. Date
  labels are built on the server.
- **Drag and drop:** `@dnd-kit/core` with mouse, touch and keyboard sensors and one droppable per column.
- `/tickets/[id]` is shared by owners and the admin; what a user can read is what RLS returns.

## Admin view

Builds on the decisions above; no ADR of its own.

- **Load once, filter in memory:** `loadAdminData` reads every ticket, the categories and the profiles with the admin's
  session. Row view, summary, filtering and URL building are pure functions in `lib/tickets/`; the summary uses every
  row and the list the filtered ones.
- **Filters live in the URL:** the page parses `searchParams` against the categories and owners it loaded, so raw
  values never reach a query. The client only navigates.
- **Writes:** `updateTicketCategory` (`app/tickets/actions.ts`) runs with the admin's session and checks the role, the
  id and that the category exists; the triggers move the owner and log the event. Retry and manual creation
  (`app/admin/actions.ts`) call the classification service, then `refresh()`.
- The unclassified panel is always rendered and hides itself, so a retry's outcome survives the refresh that empties
  it.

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
3. Because auth gating needs request cookies, `/`, the `admin`, `board` and `tickets` layouts, and the pages that
   load tickets, export `instant = false` (Cache Components; a layout's opt-out does not cover its pages), and `lib/supabase/server.ts` calls `await io()` before the auth client reads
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
| `lib/tickets/` | manual-ticket validation; board, admin rows and filters, routing slip, history, dates and loaders |
| `app/admin/actions.ts`, `app/tickets/actions.ts` | admin retry and create; status and category change |
| `components/admin/`, `components/board/`, `components/ticket/`, `components/tickets/` | admin view, kanban, ticket page pieces, status hook |
| `lib/auth.ts`, `lib/proxy-redirect.ts` | profile loading, role gating, login gate rules |
| `app/login/`, `app/admin/`, `app/board/`, `app/tickets/`, `components/app-header.tsx` | UI |
| `app/auth/sign-out/route.ts` | ends the local session (target for sessions without a profile) |

## Testing

- **Unit / component (`npm test`)**: pure logic and mocked I/O — seed plan, proxy decision and cookies, auth helpers,
  sign-in / sign-out actions, login form, env guards, classification (mock model), import and admin actions, board,
  ticket page, status and category actions, admin tables, filters, panel and dialog. No
  network, Supabase, model or `.env.local` needed. Developed
  test-first; tests sit next to their code as `*.test.ts(x)`.
- **Integration (`npm run check:rls`)**: signs in as each demo user against the linked project and checks
  visibility, allowed and rejected changes, owner reassignment, the change history and `record_classification`, using
  temporary `CHECK-*` tickets. `npm run check:import` checks the imported emails.
- Database rules are not unit-tested against mocks.

Sources: specs [`data-and-auth`](../sdd/specs/data-and-auth/spec.md), [`classification-and-import`](../sdd/specs/classification-and-import/spec.md), [`owner-board`](../sdd/specs/owner-board/spec.md)
and [`admin-view`](../sdd/specs/admin-view/spec.md).
