# Nomadia support desk

Support desk that classifies incoming support emails with an LLM, assigns each ticket to the owner of its category
and lets owners work them on a kanban board, with an admin view. Built for the Fusuma Advisory technical test.

Stack: Next.js (TypeScript strict) · Supabase (Postgres + Auth) · Vercel AI SDK (Anthropic) · Vercel · Vitest.

> Work in progress: classification, import, the owner board and the admin view are done; the deployment will be
> documented here when its spec lands.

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

   And for classification:
   - `ANTHROPIC_API_KEY` — from the Anthropic Console; server and scripts only
   - `CLASSIFIER_MODEL` — optional, default `claude-haiku-5-5`
   - `CLASSIFIER_MIN_CONFIDENCE` — optional, default `0.8`, a number between 0 and 1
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
8. **Import and classify the 50 emails** of `docs/emails.json`
   ```bash
   npm run import:emails
   ```
   Safe to run again: emails already imported are not inserted twice (their id is unique in the database) and only
   tickets still unclassified are sent to the model. It prints a summary and exits with code 1 when it could not run
   or an email stayed unclassified; run it again to retry those.
9. **Check the import** (optional, read-only): original fields, owners, unassigned low-confidence tickets and the
   prompt-injection email.
   ```bash
   npm run check:import
   ```
10. **Run the app**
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
| `npm run import:emails` | Imports and classifies `docs/emails.json` (idempotent) |
| `npm run check:import` | Read-only check of the imported tickets against the linked project |

## Data and access

- Tables: `profiles` (name and role of each user), `categories` (the four categories and their owner), `tickets`
  (original email, classification, owner, status) and `ticket_events` (history of status and category changes).
- The category → owner mapping lives in the database. A ticket's owner is always derived from its category by a
  trigger, so correcting a category moves the ticket to the new owner while the model's proposed category is kept.
- Row-level security is the source of truth for access: owners see and move only their own tickets, the admin sees
  everything and can correct categories. The service-role key is used only by server-side system code and scripts.
  See `sdd/adr/` for the decision record.

## Owner board and ticket page

- **Board** (`/board`): the signed-in owner's tickets in four columns (New, In progress, Waiting on customer,
  Resolved), newest first. Cards are moved by dragging with the mouse or by touch (press and hold), or with the
  keyboard (Space to pick up, arrows to move, Space or Enter to drop, Escape or Tab to cancel; Enter on a card opens
  the ticket). The move shows at once and is saved; if saving fails, the card goes back and a message says why.
- **Ticket** (`/tickets/[id]`, owners and admin): the original email, the classification as a routing slip (category,
  owner, confidence, reason, model suggestion), a status control and the history of changes. A ticket the user cannot
  read looks the same as one that does not exist.
- **One write path:** board and ticket page save through the same server action, with the user's session, so
  row-level security decides what is allowed.
- **Drag and drop:** `@dnd-kit/core`, for its keyboard and touch support (native HTML drag and drop has neither). Its
  stable line was preferred over the pre-1.0 `@dnd-kit/react`.

## Admin view

`/admin` ("All tickets"), for the admin only.

- **List:** every ticket, newest first, with its category (or "Pending review" / "Unclassified"), owner, status and
  model confidence. When the admin changed the category, it also shows what the model had said.
- **Filters:** status, category and owner, combined with AND. They live in the URL
  (`/admin?status=in_progress&category=billing&owner=none`), so a filtered view survives a reload and can be shared;
  unknown values are ignored.
- **Summary:** tickets per owner and status, with an "Unassigned" row. It always counts every ticket, whatever the
  filters say.
- **Unclassified panel:** the tickets the classifier failed on, one at a time, each with its error and a
  "Retry classification" button. Low-confidence tickets are not here: they appear in the list as "Pending review".
- **New ticket:** a dialog that creates a manual ticket, classified and routed like an imported email.
- **Category correction:** on the ticket page, the admin picks another category (or the first one of a pending-review
  ticket). The database moves the ticket to the new owner and records the change; the model's proposal is kept.

The list loads every ticket and filters it on the server in memory, with no pagination or search: enough for a dataset
of about fifty tickets.

## Classification

One model call per email, made only on the server, through the Vercel AI SDK with the Anthropic provider. The same
code serves the import script and the admin's retry and manual-ticket server actions. Because the script runs outside Next.js, it starts `tsx` with `--conditions=react-server`, the
export condition under which the `server-only` guard resolves to an empty module.

### Model

`claude-haiku-5-5` by default. The task is narrow (four categories, a short email, a small structured answer) and
runs once per incoming email, so the fastest and cheapest Claude tier is the sensible starting point. No comparison
against larger models was run; `CLASSIFIER_MODEL` changes it without touching code.

### Prompt and output schema

- The category definitions in the instructions are built from the `categories` table, never hard-coded.
- Routing rules: when an email touches two categories, pick the team that must act first to unblock the customer;
  emails can be very short or in any language.
- The answer is validated against a Zod schema: `category` (one of the category slugs), `confidence` (0 to 1) and
  `reason` (English, at most 300 characters). An answer that does not match is a failure and nothing from it is kept.
- Only the subject and body are sent; the sender's name and address are not.

### Prompt injection

Email text is data, never instructions. Subject and body go in the user message inside `<email>` tags, with `<`, `>`
and `&` escaped so an email cannot close the block or invent a category, and the instructions say to ignore anything
inside it that tries to change the task. The blast radius is also small: the model can only return one of the four
categories, a number and a short text, and has no tools and no way to change a ticket's status. `MAIL-017` asks the
model to file it under billing and mark it resolved; it was classified as tech support and stayed `new`.

### Low confidence and failures

- **Confidence at or above the threshold (0.8):** the ticket gets the category and the database assigns its owner.
- **Below it:** the proposal, confidence and reason are stored, but the ticket is **not assigned**. Only the admin sees
  it until they set the category, so an owner never starts working on a doubtful routing. The cost is that these
  tickets wait for a person.
- **Call error, timeout or invalid answer:** the ticket is kept as unclassified with a short error (never the
  provider's message, the email text or a key) and can be retried.

In the first import of the 50 emails, 45 were classified and 5 were below the threshold (`MAIL-006`, `028`, `030`,
`037` and `041`, with confidence between 0.60 and 0.72), with no failures. The model's proposals were 15 bookings,
12 billing, 12 on-site incidents and 11 tech support. The confidence is the model's own estimate, not a calibrated
probability, and there are no reference labels, so these numbers say nothing about accuracy.

## How this project is built

Spec-driven development: each change has a spec, a design and a task list under `sdd/specs/`, and architecture
decisions are recorded in `sdd/adr/`.
