# Design: Admin view

No new ADR: there's no schema change, and access stays with RLS and the triggers of
[ADR-20261214005013](../../adr/ADR-20261214005013-data-and-auth.md). The new category action follows the single write
path and the `refresh()` rules of [ADR-20261214095844](../../adr/ADR-20261214095844-owner-board.md). Both choices
below are easy to reverse:
- the admin data is loaded once and filtered in memory (about 50 rows);
- the existing actions get an extra `categorySlug` field, which doesn't break their callers.

## Files (create / modify)
| Path | What it does or what changes |
|------|------------------------------|
| `lib/tickets/admin-rows.ts` | `AdminRow`, `CategoryOption`, `OwnerOption` types; `adminRow`, `summarize`, `unclassifiedTickets` (pure) |
| `lib/tickets/admin-filters.ts` | `AdminFilters`, `parseFilters`, `filterRows`, `adminHref`, `hasFilters` (pure) |
| `lib/tickets/queries.ts` | add `loadAdminData`; `loadTicketDetail` also returns `categories` in `sort_order` (modify) |
| `app/tickets/actions.ts` | add `updateTicketCategory` (modify) |
| `app/admin/actions.ts` | `retryClassification` and `createManualTicket` return `categorySlug` and call `refresh()` (modify) |
| `components/admin/summary-table.tsx` | "Tickets by owner and status" table (server-renderable) |
| `components/admin/ticket-table.tsx` | ticket list table + empty state (server-renderable) |
| `components/admin/filter-bar.tsx` | client; three selects, "Showing N of M", URL navigation |
| `components/admin/unclassified-panel.tsx` | client; one card at a time, arrows, retry |
| `components/admin/new-ticket-dialog.tsx` | client; "New ticket" button, `<dialog>`, form bound to `createManualTicket` |
| `components/ticket/category-control.tsx` | client; admin category selector on the ticket page |
| `app/admin/page.tsx` | loads data, parses filters, renders the pieces (modify) |
| `app/tickets/[id]/page.tsx` | renders `CategoryControl` for the admin (modify) |
| `README.md` | "Admin view" section; "Work in progress" note updated (modify) |

Tests sit next to each file as `*.test.ts(x)`.

## Data
No schema change and no migration. Existing pieces used:
- `tickets` read under RLS (the admin reads every row); `category_slug` updated by the admin (column grant + RLS
  policy). `tickets_guard_update` rejects clearing a category (`22023`); `tickets_assign_owner` sets `owner_id`;
  `tickets_log_events` writes `category_changed` only when the value is distinct (so writing the same slug logs
  nothing).
- `categories` (`slug`, `name`, `sort_order`, `owner_id`) and `profiles` (`id`, `full_name`, `role`) are readable by
  every signed-in user.
- Manual insert policy `tickets_insert_admin_manual` and `record_classification` (service role) via the existing
  actions.

## Contracts

### View model (`lib/tickets/admin-rows.ts`, pure, isomorphic)
```ts
export type CategoryOption = { slug: string; name: string; ownerId: string | null; ownerName: string | null };
export type OwnerOption = { id: string; name: string; categorySlug: string | null }; // categorySlug: colour marker

export type AdminCategoryCell =
  | { kind: "routed"; slug: string; name: string; correctedFrom: string | null } // model category name when it differs
  | { kind: "pending_review" }                                                    // low_confidence, no category
  | { kind: "unclassified" };                                                     // no category, other states

export type AdminRow = {
  id: string; externalId: string | null; subject: string; fromName: string;
  receivedAt: string;           // ISO, ordering
  receivedLabel: string;        // formatShortDate(receivedAt)
  status: TicketStatus;
  category: AdminCategoryCell;
  categorySlug: string | null;  // raw, for filtering
  ownerId: string | null; ownerName: string | null;
  confidencePct: number | null; // Math.round(model_confidence * 100)
  classificationState: "unclassified" | "classified" | "low_confidence";
  classificationError: string | null;
};

export type AdminTicketRow = Pick<TicketRow, "id" | "external_id" | "subject" | "from_name" | "received_at" | "status"
  | "category_slug" | "owner_id" | "model_category_slug" | "model_confidence" | "classification_state"
  | "classification_error">;

export function adminRow(t: AdminTicketRow, categoryNames: Record<string, string>,
                         ownerNames: Record<string, string>): AdminRow;
```
Category cell rule, in order: `category_slug` set → `routed`, with `correctedFrom = name(model_category_slug)` when
`model_category_slug` is set and different from `category_slug` (otherwise `null`); then `classification_state =
'low_confidence'` → `pending_review`; otherwise `unclassified`. If a slug is unknown, its name is the slug itself. If
an owner id isn't in `ownerNames`, the name is `"Unknown user"`.

```ts
export type SummaryRow = { key: string;               // owner id or "unassigned"
  name: string; categorySlug: string | null;          // null → dashed marker
  counts: Record<TicketStatus, number>; total: number };
export type Summary = { rows: SummaryRow[]; totals: Record<TicketStatus, number>; total: number };
export function summarize(rows: AdminRow[], owners: OwnerOption[]): Summary;
```
There's one row per owner, in `owners` order, even when an owner has no tickets (a row of zeros). After them comes
`{ key: "unassigned", name: "Unassigned", categorySlug: null }` for tickets with `ownerId = null`. If a ticket's owner
isn't in `owners`, it counts under an extra row named after the owner, placed before "Unassigned". `totals` and
`total` count every row passed in.

```ts
export function unclassifiedTickets(rows: AdminRow[]): AdminRow[];
// classificationState === "unclassified" && categorySlug === null, keeping the input order (newest first)
```

### Filters (`lib/tickets/admin-filters.ts`, pure, isomorphic)
```ts
export const NO_VALUE = "none";                       // "No category" / "Unassigned"
export type AdminFilters = { status: TicketStatus | null; category: string | null; owner: string | null };
                                                      // null = all; category: slug | "none"; owner: profile id | "none"
export function parseFilters(
  params: Record<string, string | string[] | undefined>,
  valid: { categorySlugs: string[]; ownerIds: string[] },
): AdminFilters;
export function filterRows(rows: AdminRow[], filters: AdminFilters): AdminRow[];
export function adminHref(filters: AdminFilters): string; // "/admin" or "/admin?status=…&category=…&owner=…"
export function hasFilters(filters: AdminFilters): boolean;
```
- `parseFilters`: an array value takes its first element. `status` must pass `isTicketStatus`. `category` must be in
  `valid.categorySlugs` or equal `"none"`. `owner` must be in `valid.ownerIds` or equal `"none"`. Any other value →
  `null`. The values are only compared with these lists and never reach a query.
- `filterRows` combines the filters with AND. `category: "none"` matches `categorySlug === null`, and `owner: "none"`
  matches `ownerId === null`.
- `adminHref` writes the parameters that aren't null in the fixed order `status`, `category`, `owner`, with
  `URLSearchParams`.

### Loader (`lib/tickets/queries.ts`, `server-only`)
```ts
export type AdminData = { rows: AdminRow[]; categories: CategoryOption[]; owners: OwnerOption[] };
export async function loadAdminData(supabase: Client): Promise<AdminData>;
```
Three queries in parallel:
- `tickets.select("id, external_id, subject, from_name, received_at, status, category_slug, owner_id,
  model_category_slug, model_confidence, classification_state, classification_error").order("received_at",
  { ascending: false }).order("id")`;
- `categories.select("slug, name, owner_id").order("sort_order")`;
- `profiles.select("id, full_name, role")`.

Any error → `throw new Error("Could not load the tickets")`. `owners` = the owners of the categories in `sort_order`
(deduplicated, `categorySlug` = their first category), then any profile with `role = 'owner'` and no category, by
name (`categorySlug: null`).

`loadTicketDetail` changes its categories query to `categories.select("slug, name").order("sort_order")` and returns
`categories: { slug: string; name: string }[]` in `TicketDetail` (this is additive).

### `updateTicketCategory` (`app/tickets/actions.ts`)
```ts
export type CategoryResult = { ok: true } | { ok: false; error: string };
export async function updateTicketCategory(ticketId: string, categorySlug: string): Promise<CategoryResult>;
```
| Case | Result | DB calls |
|------|--------|----------|
| profile null or role ≠ `admin` | `{ ok: false, error: "Only the admin can do this." }` | none |
| `ticketId` not a UUID or `categorySlug` not a string of 1–64 chars | `{ ok: false, error: "Invalid request." }` | none |
| `categories.select("slug").eq("slug", categorySlug).maybeSingle()` → no row | `{ ok: false, error: "Invalid request." }` | 1 |
| `tickets.select("category_slug").eq("id", ticketId).maybeSingle()` → no row | `{ ok: false, error: "Ticket not found." }` | 2 |
| current `category_slug === categorySlug` | `{ ok: true }`, no update, no refresh | 2 |
| `tickets.update({ category_slug }).eq("id", ticketId).select("id")` error or 0 rows | `{ ok: false, error: "The category could not be saved." }` (logs `error.code` only) + `refresh()` | 3 |
| update returns 1 row | `{ ok: true }` + `refresh()` | 3 |

Every call uses `createClient()` (the user session) and `getCurrentProfile()`. The two reads run in parallel. Either
read failing → `"The category could not be saved."`.

### Existing admin actions (`app/admin/actions.ts`)
```ts
export type RetryResult =
  | { ok: true; state: Classification; categorySlug: string | null } // slug only when state === "classified"
  | { ok: false; error: string };
export type ManualTicketState = /* unchanged variants */ | { status: "created"; ticketId: string;
  classification: Classification; categorySlug: string | null };
```
- When `state === "classified"`, both actions read `tickets.select("category_slug").eq("id", id).maybeSingle()` with
  the session client. If that read fails, `categorySlug` is `null`; the failure isn't an error for the action.
- `retryClassification` calls `refresh()` after `classifyTicketById` returns or throws "Ticket not found" / another
  error. It doesn't call it for the admin, invalid-id or not-pending refusals before a database attempt;
  `not_pending` does refresh.
- `createManualTicket` calls `refresh()` once the ticket has been inserted, whatever the classification result.
- Existing messages are unchanged.

### UI: admin page (`app/admin/page.tsx`)
- `export const instant = false`. `searchParams` is awaited. `requireProfile("admin")` (cached).
  `data = await loadAdminData(await createClient())`.
- `filters = parseFilters(params, { categorySlugs, ownerIds })` and `shown = filterRows(data.rows, filters)`.
- Layout, as in the prototype:
  - heading `<h1>All tickets</h1>` + `"{n} tickets from the support inbox and manual entry."` (`1 ticket` singular),
    with `NewTicketDialog` on the right;
  - a row with `SummaryTable` (flex `999 1 620px`) and `UnclassifiedPanel` (flex `1 1 300px`, only when it has
    tickets);
  - then a section with `FilterBar` and `TicketTable`.

### UI: `SummaryTable({ summary })`
`<section>` with `<h2>Tickets by owner and status</h2>` and a `<table>` with columns Owner / New / In progress /
Waiting on customer / Resolved / Total (`scope="col"`):
- the row headers (`scope="row"`) carry a 10 px marker: the category `bar` class, or a dashed `border-muted` outline
  when `categorySlug` is null;
- the footer row reads "All owners";
- numbers are `tabular-nums` and right-aligned;
- the box scrolls horizontally (`overflow-x-auto`).

### UI: `TicketTable({ rows })`
The columns are Ticket (30%) / Received / Category / Owner / Status / Confidence, with `min-width: 900px` inside an
`overflow-x-auto` box:
- **Ticket:** `<Link href="/tickets/{id}">` subject (bold) and the sender name below.
- **Category:**
  - `routed`: the marker and the name, plus `"Corrected, model said {correctedFrom}"` in 13 px muted text when it's
    set;
  - `pending_review`: a dashed marker and `"Pending review"`;
  - `unclassified`: a dashed marker and `"Unclassified"`.
- **Owner:** the owner's name, or `"Unassigned"`.
- **Status:** a pill with `STATUS_LABELS`, styled as in the prototype. New is outlined. In progress is ink with
  paper text. Waiting on customer has a dashed border on ground. Resolved is muted on `#F6F7F3`.
- **Confidence:** `"{pct}%"`, or empty.

When `rows` is empty, a `<p>` takes the table's place: `"No tickets match these filters."` with a link `"Clear
filters"` → `/admin`.

### UI: `FilterBar({ filters, categories, owners, shown, total })` (client)
- Three labelled `<select>`s: `id="filter-status"` "Status", `id="filter-category"` "Category" and
  `id="filter-owner"` "Owner". Each has a first option `value=""` ("All statuses" / "All categories" / "All owners")
  and a last option `value="none"` ("No category" / "Unassigned") on category and owner. The value comes from
  `filters` (null → `""`).
- `onChange` → `router.push(adminHref({ ...filters, [key]: value || null }), { scroll: false })` inside
  `useTransition`. While the transition runs, `aria-busy` is set on the bar.
- `<p aria-live="polite">Showing {shown} of {total}</p>`.
- `useRouter` comes from `next/navigation`. There's no `useSearchParams`: the current filters come from the server
  as props.

### UI: `UnclassifiedPanel({ tickets, categories })` (client)
- `tickets: Pick<AdminRow, "id" | "subject" | "fromName" | "receivedLabel" | "classificationError">[]`.
- State: `index` (a number), `outcomes: Record<string, string>` (ticket id → message) and `useTransition` for the
  retry.
- The section has a dashed `2px border-field` outline on paper and:
  - `<h2>Unclassified</h2>`;
  - the text `"These tickets have no category or owner yet because the classifier failed. Retry them to route
    them."`;
  - a card for `tickets[clamp(index)]`:
    - the subject links to `/tickets/{id}`;
    - then `"{fromName}, {receivedLabel}"`;
    - the error in `text-danger`, or `"The classifier could not process this email."` when there's none;
    - a button reading `"Retry classification"`, or `"Retrying…"` with `aria-disabled` while pending.
- Arrows are shown when `tickets.length > 1`. They're two `<button>`s (44×36 px, 16 px chevrons) with `aria-label`
  `"Previous unclassified ticket"` / `"Next unclassified ticket"`. They compute `index = (index ± 1 + n) % n`.
- On retry:
  - the panel calls `retryClassification(id)` and builds the message;
  - `classified`: `Routed to {category name}` (looked up from `categories`; with no slug or an unknown one, `Routed
    to its owner`);
  - `low_confidence`: `Pending review — not assigned`;
  - `unclassified`: `Still unclassified`;
  - `{ ok: false }`: the error;
  - it stores the message in `outcomes[id]` and shows `"“{subject}”: {message}"` in a `role="status"` line under the
    card.
- After `refresh()` the props change: `index` is clamped to the new length. If the list is empty but an outcome was
  stored in this view, the panel stays with its heading and the outcome line only. Otherwise the page doesn't render
  the panel.

### UI: `NewTicketDialog({ categories })` (client)
- Button `"New ticket"` (primary, ink) → `dialogRef.current.showModal()`. A native `<dialog aria-labelledby>`
  provides modality, focus and Escape. On `close` the focus goes back to the button and `formKey` is incremented, so
  the next open starts from `{ status: "idle" }`.
- `const [state, formAction, pending] = useActionState(createManualTicket, { status: "idle" })`, mounted with
  `key={formKey}`.
- The form (`action={formAction}`, `noValidate`) has these fields:

| Name | Label | Control | `maxLength` | `defaultValue` |
|------|-------|---------|-------------|----------------|
| `fromName` | Sender name | `input` text | `MANUAL_LIMITS.fromName` (200) | `state.values.fromName` when invalid |
| `fromEmail` | Sender email | `input` email | — | idem |
| `subject` | Subject | `input` text | `MANUAL_LIMITS.subject` (300) | idem |
| `body` | Message | `textarea` rows 8 | `MANUAL_LIMITS.body` (10,000) | idem |

  A field error is shown in `<p id="{name}-error">` and wired with `aria-invalid` and `aria-describedby`. Buttons:
  `"Cancel"` (`dialog.close()`), and submit `"Create ticket"` / `"Creating…"` (`aria-disabled` while `pending`).
- `state.status === "error"` → a `role="alert"` line with `state.error`.
- `state.status === "created"` → the form is replaced by an outcome panel:
  - `classified` with a slug: `"Routed to {category name} — {ownerName ?? "No owner"}"`;
  - `classified` without a slug: `"Routed to its owner"`;
  - `low_confidence`: `"Pending review — not assigned"`;
  - `unclassified`: `"Created, but not classified yet. You can retry it from the Unclassified panel."`;
  - then a link `"Open ticket"` → `/tickets/{ticketId}` and a button `"Close"`.

### UI: `CategoryControl({ ticketId, current, categories, suggestedSlug })` (client, admin only)
- A `<section>` with `<h2>Category</h2>`, a `<label for="category-select">` "Change category", and a `<select
  id="category-select">`:
  - its options are the categories in `sort_order`;
  - the suggested slug's option reads `"{name} (model suggestion)"`;
  - when `current` is null, a first option `value=""` reads `"Choose a category"`, which is selected and disabled.
- A `"Save category"` button (`"Saving…"` while pending, `aria-disabled`) calls `updateTicketCategory(ticketId,
  value)` in `useTransition`. It does nothing when `value === current` or when `value` is empty.
- On `{ ok: false }` the select goes back to `current` and a `role="alert"` line shows `"The category could not be
  saved."`. Exception: for `"Only the admin can do this."` / `"Ticket not found."` / `"Invalid request."` the line
  shows the action's message.
- A save → `refresh()` re-renders the slip and history.
- `app/tickets/[id]/page.tsx` renders the control only when `profile.role === "admin"`, between the routing slip and
  the status control, with:
  - `current = slip.kind === "routed" ? slip.categorySlug : null`;
  - `suggestedSlug = slip.kind === "pending_review" ? slip.suggestedSlug : null`.

## Flow
1. **Load `/admin`:** layout `requireProfile("admin")` → page awaits `searchParams` → `loadAdminData` (3 queries,
   session client, RLS) → pure `adminRow` / `summarize` / `unclassifiedTickets` / `parseFilters` / `filterRows` →
   render.
2. **Filter:** a select changes → `router.push("/admin?…")` → the server re-renders the page with the new
   `searchParams`. The summary still uses every row.
3. **Retry:** panel → `retryClassification` → `classifyTicketById` (the service role core:
   `record_classification`, triggers) → the slug is read with the session client → `refresh()` → the outcome line is
   shown, and the page re-renders without the routed ticket.
4. **New ticket:** dialog form → `createManualTicket` → validation → insert (RLS) → classification → `refresh()` →
   outcome panel; the list, summary and panel are refreshed under the dialog.
5. **Correct category:** ticket page (admin) → `updateTicketCategory` → reads (category exists, current value) →
   update (RLS + guard) → `tickets_assign_owner` moves the owner, `tickets_log_events` logs `category_changed` with
   the admin → `refresh()` → the new slip and history are shown.

## Tests
TDD as in the previous specs: write each test first, see it fail for the expected reason (STATE.md › TDD log), then
make it pass.

| Level | What |
|-------|------|
| Unit (node) | `admin-rows`: the three category cells, corrected vs accepted suggestion, unknown slug / owner, confidence rounding; `summarize` (zero rows for idle owners, the Unassigned row, totals equal to the sum of cells and to the row count, an unknown owner); `unclassifiedTickets` (excludes low confidence and admin-set categories, keeps order). `admin-filters`: valid values, `"none"`, invalid / array / unknown values → null, AND combination, `adminHref` order and empty → `/admin`. `queries.loadAdminData` (mock client: selects and order passed, owners order and deduplication, an error → throw); `loadTicketDetail` returns ordered categories. `updateTicketCategory`: every row of its table (no DB call for refusals, `refresh` only after an update attempt, no database message leaked). Admin actions: `categorySlug` on classified / not on others / null when the read fails, and `refresh()` called per the rules above |
| Component (jsdom) | `SummaryTable` (headers, rows, footer, dashed marker); `TicketTable` (cells per category kind, corrected line, owner fallback, link href, empty state with clear link); `FilterBar` (values from props, `router.push` with the right href for each select and for "all", the "Showing" text); `UnclassifiedPanel` (one card, arrows step and wrap, arrows hidden for 1, pending label, each outcome message, index clamped after the props shrink, outcome kept when the list empties); `NewTicketDialog` (`HTMLDialogElement.prototype.showModal` / `close` stubbed, since jsdom 31 lacks them: open, cancel, field errors with values kept, pending label, the three outcomes with link, reset after close); `CategoryControl` (prompt for no category, suggestion label, no call for the same value, saving label, error reverts) |
| Integration | `npm run check:rls` unchanged and passing (the admin category change, owner move and event are already covered) |
| Browser (manual, T12) | As the admin with real data: summary totals = 50 and rows add up; each filter + reload + "No category" / "Unassigned"; invalid params ignored; create a manual ticket (`CHECK-` subject) and see it routed, then delete it with the service role; correct a ticket's category, check the slip, history, list "Corrected" line and the new owner's board, then restore it; produce an unclassified ticket (temporary `CHECK-*` ticket with `classification_error`, inserted with the service role) to check the panel, the arrows and the retry; phone width. Temporary data is removed and changed categories restored |

## ADRs
- None new. Builds on [ADR-20261214005013](../../adr/ADR-20261214005013-data-and-auth.md),
  [ADR-20261214025040](../../adr/ADR-20261214025040-classification-and-import.md) and
  [ADR-20261214095844](../../adr/ADR-20261214095844-owner-board.md).
