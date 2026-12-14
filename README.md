# Nomadia support desk

Support desk that classifies incoming support emails with an LLM, assigns each ticket to the owner of its category
and lets owners work them on a kanban board, with an admin view. Built for the Fusuma Advisory technical test.

Stack: Next.js (TypeScript strict) · Supabase (Postgres + Auth) · Vercel AI SDK (Anthropic) · Vercel · Vitest.

> Work in progress. Model choice, prompt/schema design and the remaining decisions will be documented here as the
> specs land.

## Demo credentials

All five demo users share the password **`nomadia-demo-2026`**.

| Role | Name | Email | Category |
|------|------|-------|----------|
| Admin | Nomadia Admin | `admin@nomadia.example` | All tickets |
| Owner | Lucía Ferrer | `lucia.ferrer@nomadia.example` | Bookings and changes |
| Owner | Marc Oliver | `marc.oliver@nomadia.example` | Billing and payments |
| Owner | Irene Salas | `irene.salas@nomadia.example` | On-site incidents |
| Owner | Dani Pons | `dani.pons@nomadia.example` | Access and tech support |

These are demo-only credentials defined in `supabase/seed/demo-users.json`.

## Local development

Requirements: Node.js 24 and a Supabase account (the free tier is enough). No Docker needed: development runs against
a hosted Supabase project.

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Create a Supabase project** in the dashboard. In *Authentication → Sign In / Providers*, turn off
   *Allow new users to sign up*: only the seeded demo users exist.
3. **Configure the environment**
   ```bash
   cp .env.example .env.local
   ```
   Fill in, from *Project Settings → API*:
   - `NEXT_PUBLIC_SUPABASE_URL` — project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — anon (or publishable) key
   - `SUPABASE_SERVICE_ROLE_KEY` — service-role (or secret) key; server and scripts only, never exposed to the browser
4. **Link the CLI to the project**
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   ```
5. **Apply the schema** (SQL migrations in `supabase/migrations/`)
   ```bash
   npm run db:push
   ```
   The Supabase CLI asks for confirmation before changing a hosted database; non-interactive runs need
   `npm run db:push -- --yes`.
6. **Create the demo users** (idempotent: safe to run again)
   ```bash
   npm run seed:users
   ```
7. **Check the access rules** (optional): signs in as each demo user and verifies what they can see and change,
   using temporary `CHECK-*` tickets that it deletes afterwards.
   ```bash
   npm run check:rls
   ```
8. **Run the app**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000 and sign in with one of the demo credentials above.

### Scripts

| Script | What it does |
|--------|--------------|
| `npm run dev` / `build` / `start` | Next.js dev server, production build, production server |
| `npm test` | Unit tests with Vitest, single run (`npm run test:watch` for watch mode) |
| `npm run typecheck` | Generates route types and runs `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run db:push` | Applies pending migrations to the linked Supabase project |
| `npm run db:types` | Regenerates `lib/database.types.ts` from the linked project |
| `npm run seed:users` | Creates or updates the five demo users and links each category to its owner |
| `npm run check:rls` | Integration check of row-level security and ticket triggers against the linked project |

## Data and access

- Tables: `profiles` (name and role of each user), `categories` (the four categories and their owner), `tickets`
  (original email, classification, owner, status) and `ticket_events` (history of status and category changes).
- The category → owner mapping lives in the database. A ticket's owner is always derived from its category by a
  trigger, so correcting a category moves the ticket to the new owner while the model's proposed category is kept.
- Row-level security is the source of truth for access: owners see and move only their own tickets, the admin sees
  everything and can correct categories. The service-role key is used only by server-side system code and scripts.
  See `sdd/adr/` for the decision record.

## How this project is built

Spec-driven development: each change has a spec, a design and a task list under `sdd/specs/`, and architecture
decisions are recorded in `sdd/adr/`.
