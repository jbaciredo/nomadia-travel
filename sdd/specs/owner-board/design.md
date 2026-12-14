# Design: Owner board

Decision record: [ADR-20261214095844](../../adr/ADR-20261214095844-owner-board.md) — one status action relying on RLS,
shared `/tickets/[id]`, `@dnd-kit/core`.

## Files (create / modify)
| Path | What it does or what changes |
|------|------------------------------|
| `package.json`, `package-lock.json` | add `@dnd-kit/core@6.3.1`, `@dnd-kit/utilities@3.2.2` (exact versions) |
| `lib/tickets/status.ts` | status list, labels, type guard (isomorphic) |
| `lib/tickets/format-date.ts` | short and long date labels in Europe/Madrid (isomorphic) |
| `lib/tickets/board.ts` | `BoardCard` type, `groupByStatus`, `moveCard` (pure) |
| `lib/tickets/slip.ts` | `slipView`: routing-slip state from a ticket (pure) |
| `lib/tickets/timeline.ts` | `buildTimeline`: history entries from ticket + events (pure) |
| `lib/tickets/queries.ts` | `server-only`; `loadBoard`, `loadTicketDetail` over an injected Supabase client |
| `lib/tickets/category-style.ts` | category slug → Tailwind class names (presentation only) |
| `app/tickets/actions.ts` | `"use server"`; `updateTicketStatus` |
| `components/tickets/use-status-moves.ts` | client hook: optimistic status changes + error message |
| `components/board/board.tsx` | client; `DndContext`, sensors, announcements, columns, error alert |
| `components/board/board-column.tsx` | client; droppable column (label, count, empty state, cards) |
| `components/board/board-card.tsx` | client; draggable card that is also a link to the detail |
| `components/board/keyboard-coordinates.ts` | keyboard coordinate getter that jumps between columns (pure core) |
| `components/ticket/email-letter.tsx` | the original email ("letter") |
| `components/ticket/routing-slip.tsx` | classification slip for the three `slipView` kinds |
| `components/ticket/ticket-history.tsx` | timeline list |
| `components/ticket/status-control.tsx` | client; four-option radio group using `useStatusMoves` |
| `app/board/page.tsx` | loads the board for the signed-in owner and renders `<Board>` (modify) |
| `app/tickets/layout.tsx` | `requireProfile()` (any role), `AppHeader`, `instant = false` |
| `app/tickets/[id]/page.tsx` | loads the detail, `notFound()` when null, renders the pieces |
| `app/tickets/[id]/not-found.tsx` | "Ticket not found" page |
| `README.md` | short section on the board and the detail page |

Tests sit next to each file as `*.test.ts(x)`.

## Data
No schema change and no migration. Existing pieces used:
- `tickets` read under RLS (owner: `owner_id = auth.uid()`; admin: all) and updated (`status` only for owners).
- `tickets_guard_update` allows the owner's status change; `tickets_log_events` writes `ticket_events`
  (`event_type = 'status_changed'`, `from_value`/`to_value` = status values, `actor_id` = the user).
- `categories` (`slug`, `name`, `sort_order`, `owner_id`) and `profiles` (`id`, `full_name`) are readable by every
  signed-in user.

## Contracts

### Constants (`lib/tickets/status.ts`)
```ts
export const TICKET_STATUSES = ["new", "in_progress", "waiting_customer", "resolved"] as const; // column order
export type TicketStatus = (typeof TICKET_STATUSES)[number];               // = Database enum ticket_status
export const STATUS_LABELS: Record<TicketStatus, string> = {
  new: "New", in_progress: "In progress", waiting_customer: "Waiting on customer", resolved: "Resolved",
};
export function isTicketStatus(value: unknown): value is TicketStatus;
```
A type-level assertion checks `TicketStatus` equals `Database["public"]["Enums"]["ticket_status"]`.

### Dates (`lib/tickets/format-date.ts`)
```ts
export const DISPLAY_TIME_ZONE = "Europe/Madrid";
export function formatShortDate(iso: string): string; // "2026-02-06T11:58:00+01:00" → "6 Feb, 11:58"
export function formatLongDate(iso: string): string;  // "2026-02-02T10:04:00+01:00" → "Monday 2 February 2026, 10:04"
```
Built from `Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hourCycle: "h23", ... }).formatToParts`
(short: `day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"`; long adds `weekday: "long",
year: "numeric"`, `month: "long"`) and assembled explicitly, so the output does not depend on the locale's
punctuation. Labels are computed **on the server** and passed to client components as strings (no hydration mismatch
from different ICU data).

### Board (`lib/tickets/board.ts`)
```ts
export type BoardCard = {
  id: string; externalId: string | null; subject: string; fromName: string; fromEmail: string;
  receivedAt: string;     // ISO, for ordering
  receivedLabel: string;  // formatShortDate(receivedAt)
  status: TicketStatus;
};
export type BoardColumns = Record<TicketStatus, BoardCard[]>;
export function groupByStatus(cards: BoardCard[]): BoardColumns;      // every status key present; each list sorted
                                                                     // by receivedAt desc, ties by id asc
export function moveCard(cards: BoardCard[], move: { id: string; status: TicketStatus }): BoardCard[];
                                                                     // new array; unknown id → same contents
export function statusForDrop(current: TicketStatus, overId: string | number | null): TicketStatus | null;
                                                                     // over a different status column → it; else null
```

### Routing slip (`lib/tickets/slip.ts`)
```ts
export type SlipView =
  | { kind: "routed"; categoryName: string; categorySlug: string; ownerName: string | null;
      confidencePct: number | null; reason: string | null; suggestedName: string | null }
  | { kind: "pending_review"; suggestedName: string; suggestedSlug: string; confidencePct: number; reason: string }
  | { kind: "unclassified"; error: string | null };
export function slipView(t: DetailTicket, categoryNames: Record<string, string>, ownerName: string | null): SlipView;
```
Rule, in order: `category_slug` set → `routed` (model fields when present; `confidencePct = Math.round(conf * 100)`);
else `classification_state = 'low_confidence'` → `pending_review`; else `unclassified` (`error =
classification_error`). Unknown slug → the slug itself as name.

### Timeline (`lib/tickets/timeline.ts`)
```ts
export type TimelineEntry = { key: string; text: string; meta: string; at: string };
export function buildTimeline(input: {
  ticket: { source: "email" | "manual"; receivedAt: string; createdAt: string; classifiedAt: string | null };
  events: { id: number; eventType: "status_changed" | "category_changed"; fromValue: string | null;
            toValue: string | null; actorId: string | null; createdAt: string }[];
  actorNames: Record<string, string>; categoryNames: Record<string, string>;
}): TimelineEntry[]; // newest first (by `at`, ties: events before derived lines)
```
Texts: `Status changed from New to In progress` (labels from `STATUS_LABELS`), `Category changed from Billing and
payments to Bookings and changes` (null from-value → `Category set to …`); meta `"<actor name or System>, <short
date>"`. Derived lines: `Received` (email, at `receivedAt`) or `Created manually` (manual, at `createdAt`), meta
`System, <short date>`; `Classified` at `classifiedAt` when present, meta `Classifier, <short date>`. An `actorId`
missing from `actorNames` → `Unknown user`.

### Loaders (`lib/tickets/queries.ts`, `server-only`)
```ts
type Client = SupabaseClient<Database>;
export async function loadBoard(supabase: Client, ownerId: string):
  Promise<{ categories: { slug: string; name: string }[]; cards: BoardCard[] }>;
export async function loadTicketDetail(supabase: Client, ticketId: string): Promise<TicketDetail | null>;
```
- `loadBoard`: `categories.select("slug, name").eq("owner_id", ownerId).order("sort_order")` and
  `tickets.select("id, external_id, subject, from_name, from_email, received_at, status").eq("owner_id", ownerId)
  .order("received_at", { ascending: false })` in parallel (the `eq` is defence in depth; RLS already limits rows).
  Any error → `throw new Error("Could not load the board")`.
- `loadTicketDetail`: not a UUID (`z.uuid()`) → `null` without querying. `tickets.select("*").eq("id", id)
  .maybeSingle()`: no row → `null`. Then in parallel: `ticket_events.select("id, event_type, from_value, to_value,
  actor_id, created_at").eq("ticket_id", id).order("created_at", { ascending: false })`,
  `categories.select("slug, name")`, `profiles.select("id, full_name")`. Any error → `throw new Error("Could not load
  the ticket")`. Returns:
```ts
export type TicketDetail = {
  ticket: DetailTicket;              // id, externalId, source, fromName, fromEmail, subject, body, status,
                                     // receivedLabelLong, receivedAt, createdAt, classifiedAt
  slip: SlipView; timeline: TimelineEntry[];
};
```

### Server action (`app/tickets/actions.ts`)
```ts
export type StatusResult = { ok: true } | { ok: false; error: string };
export async function updateTicketStatus(ticketId: string, status: string): Promise<StatusResult>;
```
| Case | Result | DB call |
|------|--------|---------|
| no session / no profile (`getCurrentProfile()` null) | `{ ok: false, error: "Your session has ended. Sign in again." }` | none |
| `ticketId` not a UUID or `status` not in `TICKET_STATUSES` | `{ ok: false, error: "Invalid request." }` | none |
| update error | `{ ok: false, error: "The status could not be saved." }` (logs `error.code` only) | yes |
| update returns 0 rows | `{ ok: false, error: "This ticket is no longer assigned to you." }` | yes |
| update returns 1 row | `{ ok: true }` | yes |

Update: `supabase.from("tickets").update({ status }).eq("id", ticketId).select("id")` with `createClient()` (user
session). After any database attempt it calls `refresh()` from `next/cache`.

### Client hook (`components/tickets/use-status-moves.ts`)
```ts
export function useStatusMoves(cards: BoardCard[], action = updateTicketStatus): {
  cards: BoardCard[];                       // optimistic view
  move(id: string, status: TicketStatus): void; // no-op when the card already has that status
  error: string | null; pending: boolean;
};
```
`useOptimistic(cards, moveCard)` + `useTransition`: inside the transition it applies the optimistic move, awaits the
action and sets `error` from a failed result (cleared on the next move). When the transition ends the optimistic
state falls back to `cards` from props, which `refresh()` has replaced with server data on success; on failure the
props are unchanged, so the card returns to its column. The detail page passes a one-element array.

### Board UI
- `Board({ categories, cards })`: heading = category names joined with " · " (none → "Your board") with the colour bar
  of the first category, subtitle `"{n} tickets assigned to you. Drag a card to change its status."` (`1 ticket`
  singular; zero → `"No tickets assigned to you yet."`). A `role="alert"` paragraph shows `error`.
- `DndContext` props: `sensors` = `MouseSensor { activationConstraint: { distance: 8 } }`, `TouchSensor
  { activationConstraint: { delay: 200, tolerance: 6 } }`, `KeyboardSensor { coordinateGetter: columnKeyboardCoordinates,
  keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] } }` (Enter is left to the link);
  `collisionDetection = pointerWithin` falling back to `rectIntersection` when it returns nothing;
  `onDragEnd({ active, over })` → `statusForDrop(card.status, over?.id ?? null)`; non-null → `move(active.id, it)`.
  `accessibility.announcements` in English using subjects and column labels (e.g. `Picked up "Cancellation fee".`,
  `"Cancellation fee" is over In progress.`, `"Cancellation fee" moved to In progress.`, `Move cancelled.`);
  `screenReaderInstructions.draggable = "Press Space to pick up a ticket, use the arrow keys to move it between
  columns, Space to drop it and Escape to cancel. Press Enter to open it."`.
- `BoardColumn({ status, cards })`: `useDroppable({ id: status })`; `<section aria-labelledby>` with `<h2>` label and
  count; drop-target style when `isOver` (`#DCE3F3` background, `2px dashed` focus-blue outline); empty state `"No
  tickets here."`. Grid `repeat(auto-fit, minmax(260px, 1fr))`, so columns stack on phones.
- `BoardCard({ card })`: `useDraggable({ id: card.id, data: { status } })`; renders a Next `<Link href={`/tickets/${id}`}>`
  with `attributes`, `listeners`, `transform` via `CSS.Translate.toString`; subject (bold), name, email
  (`overflow-wrap: anywhere`), footer with `receivedLabel` and `externalId`. A click right after a drag is suppressed
  (`onClickCapture` checks a ref set in `onDragStart`/cleared after `onDragEnd`), so a drag never navigates.
  Resolved cards use the dimmed `#F6F7F3` background.
- `columnKeyboardCoordinates(event, args)`: thin adapter over a pure `nextColumnPoint(code, columns, current)` where
  `columns` are the droppable rects in status order: `ArrowRight`/`ArrowDown` → the next column, `ArrowLeft`/`ArrowUp`
  → the previous one, at the column's `left + 12`, `top + 48`; at the ends or other keys → `undefined` (dnd-kit then
  keeps the position). The adapter's exact argument shape is checked against the installed types in T09.
- `lib/tickets/category-style.ts`: `categoryStyle(slug)` → `{ bar, ink, tint }` class names from a literal map:
  `bookings: bg-bookings / text-bookings-ink / bg-bookings-tint`, `billing: bg-billing / text-billing-ink /
  bg-billing-tint`, `on_site_incidents: bg-on-site / text-on-site-ink / bg-on-site-tint`, `tech_support: bg-tech /
  text-tech-ink / bg-tech-tint`; unknown → `bg-muted / text-ink / bg-rule-soft`. (Colours are presentation; the
  category → owner mapping stays in the database.)

### Detail UI (`/tickets/[id]`)
- `app/tickets/layout.tsx`: `export const instant = false`; `const profile = await requireProfile()`; header + main
  like `app/board/layout.tsx`.
- `page.tsx`: `const { id } = await params`; `profile = await requireProfile()` (cached per request);
  `detail = await loadTicketDetail(await createClient(), id)`; `null → notFound()`. Back link: owner →
  `"Your board"` `/board`, admin → `"All tickets"` `/admin`. Layout as the approved design: letter (flex 999 1 560px)
  and aside (slip, status, history). Metadata title `"<subject> · Nomadia support desk"` via `generateMetadata`
  sharing the cached loader (`React.cache`).
- `EmailLetter`: `<h1>` subject; `<dl>` From (name + email), Received (`receivedLabelLong`), Source (`"Support inbox,
  MAIL-002"` / `"Support inbox"` without external id / `"Manual ticket"`); body in `font-serif`, `whitespace-pre-line`,
  rendered as a text child (React escapes it; no `dangerouslySetInnerHTML`).
- `RoutingSlip({ view })`: `routed` → coloured band "Routing slip", "Routed to", category name, owner name (or "No
  owner"), "Model confidence" `NN%` with a 10-segment meter (`round(pct / 10)` filled, `role="img"
  aria-label="NN percent"`), "Why" + reason, "Model suggested" + name (both omitted when null); `pending_review` →
  neutral dashed band "Pending review — not assigned", suggestion, confidence, reason; `unclassified` → dashed band
  "Unclassified", text `"The classifier could not process this email."` and, when present, `"Last error: <error>"`.
- `StatusControl({ ticketId, status })`: `role="radiogroup" aria-label="Status"`, four `<button role="radio"
  aria-checked>` in `TICKET_STATUSES` order; uses `useStatusMoves`; shows `error` in `role="alert"`; buttons disabled
  while `pending`.
- `TicketHistory({ entries })`: `<h2>History</h2>` and an `<ol>` of `text` + `meta`.
- `not-found.tsx`: `<h1>Ticket not found</h1>`, `"It does not exist or is not assigned to you."`, link `"Back to your
  tickets"` → `/` (which redirects by role).

## Flow
1. **Board load:** `/board` layout runs `requireProfile("owner")`; the page reuses the cached profile, calls
   `loadBoard(createClient(), profile.id)` and renders `<Board>` with server-formatted labels.
2. **Drag:** a sensor activates → `DragOverlay`-free drag with `transform` → `onDragEnd` → `move(id, status)` →
   optimistic card in the new column → `updateTicketStatus` (user session, RLS + guard) → trigger writes
   `ticket_events` → `refresh()` → new server props; transition ends.
3. **Failure:** the action returns `{ ok: false }` → `error` shown; props unchanged → card back in its column (for
   "no longer assigned" the refreshed props no longer contain it).
4. **Detail:** `/tickets/[id]` layout gates the session; page loads the ticket under RLS; invisible → `notFound()`.
   Status control follows steps 2–3 with one card; `refresh()` also refreshes the history.

## Tests
TDD as in previous specs: each test is written first, run, seen failing for the expected reason (recorded in
STATE.md › TDD log), then made to pass.

| Level | What |
|-------|------|
| Unit (node) | `status` (order, labels, guard, enum equality), `format-date` (short/long, DST boundary e.g. `2026-07-01T09:00:00Z` → `1 Jul, 11:00`, midnight `00:05`), `board` (grouping keys, order, ties, `moveCard` immutability/unknown id, `statusForDrop` same/other/null/unknown id), `slip` (three kinds, corrected category keeps suggestion, unknown slug), `timeline` (labels, System/Classifier/Unknown user, manual source, order), `queries` (mock client: filters and order passed, error → throw, non-UUID → no query, missing row → null), `actions` (table above; `createClient`, `getCurrentProfile`, `next/cache` mocked), `nextColumnPoint` (keys, ends), `categoryStyle` |
| Component (jsdom) | `useStatusMoves` via a small harness: optimistic move, success keeps new props, each error message + rollback, same-status no-op; `BoardColumn`/`BoardCard` inside a `DndContext`: label, count, empty state, card fields, link href; `Board`: heading variants, four columns in order; `RoutingSlip` per kind; `EmailLetter` (body text with `<b>` stays literal, source variants); `StatusControl` (checked state, calls action, alert); `TicketHistory` |
| Integration | `npm run check:rls` unchanged and passing (owner status rules already covered) |
| Browser (manual, T13) | as Marc Oliver: mouse drag and keyboard move persist after reload, history names him; another owner's ticket URL and a random UUID show "Ticket not found"; as admin: unclassified/low-confidence detail, back link "All tickets"; phone width stacks columns. Statuses changed during the check are put back afterwards |

Drag gestures themselves are not simulated in jsdom (dnd-kit needs layout geometry); the logic around them
(`onDragEnd` mapping, `useStatusMoves`, `nextColumnPoint`) is unit-tested and the gesture is checked in the browser.

## ADRs
- [ADR-20261214095844 — One status action and a shared ticket detail page](../../adr/ADR-20261214095844-owner-board.md)

## Changes after review (2026-12-14)
These replace the statements above; see spec.md › Deviations.
