# Data model

The schema lives in Supabase Postgres and is defined only by the SQL migrations in `supabase/migrations/`
(apply with `npm run db:push`). Generated TypeScript types: `lib/database.types.ts` (`npm run db:types`).

Introduced by spec [`data-and-auth`](../sdd/specs/data-and-auth/spec.md); access model decided in
[ADR-20261214005013](../sdd/adr/ADR-20261214005013-data-and-auth.md).

## Enums

| Type | Values |
|------|--------|
| `app_role` | `admin`, `owner` |
| `ticket_status` | `new`, `in_progress`, `waiting_customer`, `resolved` |
| `ticket_source` | `email`, `manual` |
| `classification_state` | `unclassified`, `classified` |
| `ticket_event_type` | `status_changed`, `category_changed` |

## Tables

### `profiles`
One row per Supabase Auth user **that has a role**: created by `handle_new_user()` from the `on_auth_user_created`
trigger, or from `on_auth_user_role_set` when the role is written after the insert (the Admin API does that). Role
from `app_metadata.role` (only the service role can set it), name from `user_metadata.full_name`. A user without a
role (e.g. self-registered) gets no profile and is signed out by the app.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` | PK, = `auth.users.id` (cascade delete) |
| `email` | `text` | unique |
| `full_name` | `text` | |
| `role` | `app_role` | default `owner` |
| `created_at` | `timestamptz` | |

### `categories`
The four ticket categories and the single owner of each. The category → owner mapping lives here and nowhere else.

| Column | Type | Notes |
|--------|------|-------|
| `slug` | `text` | PK: `bookings`, `billing`, `on_site_incidents`, `tech_support` |
| `name` | `text` | Bookings and changes · Billing and payments · On-site incidents · Access and tech support |
| `description` | `text` | what the category covers |
| `sort_order` | `smallint` | unique, 1–4 |
| `owner_id` | `uuid` | → `profiles.id`, set by `npm run seed:users` |

### `tickets`
The original email, its classification and its workflow status.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` | PK |
| `external_id` | `text` | unique when present (e.g. `MAIL-001`); used to make the import idempotent |
| `source` | `ticket_source` | `email` (pool import) or `manual` (admin form) |
| `from_name`, `from_email`, `subject`, `body` | `text` | the original email, unchanged |
| `received_at` | `timestamptz` | |
| `category_slug` | `text` | → `categories.slug`; the effective category (null while unclassified) |
| `owner_id` | `uuid` | → `profiles.id`; **derived** from the category by trigger, never written by code |
| `status` | `ticket_status` | default `new` |
| `model_category_slug` | `text` | category proposed by the model; kept when the admin corrects `category_slug` |
| `model_confidence` | `numeric(4,3)` | 0–1 |
| `model_reason` | `text` | |
| `classification_state` | `classification_state` | default `unclassified` |
| `classification_error` | `text` | last classifier failure |
| `classified_at`, `created_at`, `updated_at` | `timestamptz` | `updated_at` maintained by trigger |

Constraint `tickets_classified_has_model`: a `classified` ticket has model category, confidence and reason.

Triggers:
- `tickets_assign_owner` (before insert / update of `category_slug` or `owner_id`) — `owner_id` := the category's
  owner, overriding any direct write; no category → no owner.
- `tickets_guard_update` (before update) — for signed-in users: owners may change only `status`; the admin only
  `status` and `category_slug`, and may not clear a category. The service role is not restricted.
- `tickets_touch_updated_at` (before update).
- `tickets_log_events` (after update) — writes `ticket_events` for status and category changes.

### `ticket_events`
History of status and category changes, written only by the database.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `bigint` | identity |
| `ticket_id` | `uuid` | → `tickets.id` (cascade delete) |
| `event_type` | `ticket_event_type` | |
| `from_value`, `to_value` | `text` | previous and new status / category slug |
| `actor_id` | `uuid` | → `profiles.id`; null when the change was made by the system (service role) |
| `created_at` | `timestamptz` | |

## Access (row-level security)

RLS is enabled on all four tables. Helper `is_admin()` (security definer) reads the caller's profile role.

| Table | Signed-in user can… |
|-------|---------------------|
| `profiles`, `categories` | read all rows; never write |
| `tickets` | read: the admin all rows, an owner only rows where `owner_id` is them. Insert: admin only, columns `source`, `from_name`, `from_email`, `subject`, `body`, `received_at` only, with `source = 'manual'`, `status = 'new'`, unclassified, no category. Update: columns `status`, `category_slug` only (further limited by the guard trigger). No delete |
| `ticket_events` | read events of tickets they can read; never write |

Anonymous users have no access. The service role (server-side system code and scripts) has full table privileges
and bypasses RLS.

## Demo data

`supabase/seed/demo-users.json` lists the five demo users (one admin, one owner per category);
`npm run seed:users` creates or updates them idempotently and links each category to its owner.
