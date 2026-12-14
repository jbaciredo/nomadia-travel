# State: owner-board
Owner board — each owner's four-column kanban (drag to change status, persisted) and the shared ticket detail page
(original email, classification, status, history).

## Phases
- [x] /sdd:spec — 2026-12-14
- [x] /sdd:plan — 2026-12-14
- [x] /sdd:apply — 2026-12-14
- [x] /sdd:verify — 2026-12-14

## Tasks
- [x] T01: Drag-and-drop dependency — depends on —
- [x] T02: Status constants and date labels — depends on —
- [x] T03: Board grouping and moves — depends on T02
- [x] T04: Routing-slip view and history timeline — depends on T02
- [x] T05: Data loaders — depends on T03, T04
- [x] T06: Status server action — depends on T02
- [x] T07: Optimistic status hook — depends on T03, T06
- [x] T08: Board column and card — depends on T01, T03
- [x] T09: Board with drag and drop, and the board page — depends on T05, T07, T08
- [x] T10: Detail pieces — letter, routing slip, history — depends on T04, T08
- [x] T11: Status control — depends on T07
- [x] T12: Detail route — depends on T05, T10, T11
- [x] T13: Browser check with real data (user + assistant) — depends on T09, T12
- [x] T14: README — depends on T13
- [x] T15: Final verification — depends on T01–T14

Details: `tasks.md`. Design: `design.md`. ADR: `sdd/adr/ADR-20261214095844-owner-board.md`.

## Notes to resume
- Spec approved by the user 2026-12-14 (assumptions accepted as written). Plan written 2026-12-14; next:
  user approval, then `/sdd:apply T01`.
- Decisions taken in /sdd:spec (user, 2026-12-14):
  - Ticket detail is a full page at `/tickets/[id]`, shared by owners (their tickets only) and the admin; the admin's
    category selector is added by `admin-view`. The back link depends on the role.
  - Drag and drop uses `@dnd-kit` (keyboard and touch support on the board itself); the detail page also has a status
    control.
  - The detail page shows the change history (`ticket_events`) plus "Received" / "Classified" lines derived from the
    ticket.
  - Cards are ordered newest first (`received_at` descending); dates shown in Europe/Madrid.
- Plan 2026-12-14: npm shows `@dnd-kit/core` 6.3.1 (stable, React >=16.8 peer) and `@dnd-kit/react` 0.5.4 (pre-1.0);
  chose core + `@dnd-kit/utilities` 3.2.2. Context7 unavailable: dnd-kit API names in design.md come from prior
  knowledge — confirm against the installed types in T01/T09.
- Next 16 docs checked (bundled): `refresh()` from `next/cache` only in server actions; async `params`; `not-found.tsx`
  rendered by `notFound()`; `instant = false` on blocking layouts.

## Blockers
None

## TDD log (2026-12-14)
| Task | Red (expected reason) | Green |
|------|-----------------------|-------|
| T02 | `status.test.ts`, `format-date.test.ts`: module not found | pass |
| T03 | `board.test.ts`: module not found | pass |
| T04 | `slip.test.ts`, `timeline.test.ts`: module not found | pass |
| T05 | `queries.test.ts`: module not found | pass |
| T06 | `actions.test.ts`: module not found | pass |
| T07 | `use-status-moves.test.tsx`: module not found | pass |
| T08 | `category-style`, `board-column`, `board-card` tests: module not found | pass |
| T09 | `keyboard-coordinates.test.ts`, `board.test.tsx`: module not found | pass |
| T10 | `email-letter`, `routing-slip`, `ticket-history` tests: module not found | pass |
| T11 | `status-control.test.tsx`: module not found | pass |
| T12 | `back-link.test.ts`: module not found | pass |

## Implementation choices not written in design.md
- T01: the installed types have every dnd-kit name of design.md.
- `export const instant = false` also on `app/board/page.tsx` and `app/tickets/[id]/page.tsx`: a layout's opt-out does
  not cover its pages (the dev server reported it on `/board`).
- `slipView` takes the ticket's classification columns (`SlipTicket`), which `DetailTicket` does not carry.
- `lib/tickets/back-link.ts` holds the page's pure part (T12).
- `moveCard` and `useStatusMoves` are generic over `{ id, status }`, so the status control passes only those.
- The hook also reports "The status could not be saved." when the action request itself fails.
- Cards keep the link role (`useDraggable` would announce a button); `DndContext` has a fixed id (hydration).

## T13 (2026-12-14, dev server, signed in as the owner Lucía Ferrer)
- Passed: keyboard move and mouse drag persist after reload; a drag does not navigate and a click opens the ticket;
  status control updates the history, which names the owner; random UUID and malformed id -> "Ticket not found";
  phone width has no horizontal scroll and the columns stack.
- Status restored: MAIL-050 is "New" again (its history keeps the four test changes).
- Passed as admin: MAIL-006 shows "Pending review — not assigned" (72%, suggestion, reason); MAIL-002 shows Marc
  Oliver's routing slip; both have the "All tickets" back link. No status changed.
- Unclassified slip not seen with real data (no unclassified ticket exists); covered by `routing-slip.test.tsx`.
- Passed: signed in as Lucía Ferrer, Marc Oliver's MAIL-002 -> "Ticket not found" (404).

## T15 (2026-12-14)
- `npm test` (263), typecheck, lint, build, `check:rls` and `check:import` pass. Next: `/sdd:verify`.

## /sdd:verify, first pass (2026-12-14): not closed
Quality passes (263 tests, typecheck, lint, build, `check:rls` 60 checks). Code review: no HIGH.
- MEDIUM: on the ticket page, "This ticket is no longer assigned to you." is never seen: the action's `refresh()`
  turns the page into "Ticket not found" (requirement 15).
- MEDIUM: the board's `onDragEnd` -> `move` wiring has no test (design.md › Tests).
- LOW: a thrown action does not reload the data; a cancelled mouse drag can open the ticket; Enter during a keyboard
  drag follows the link; the "session has ended" message is probably unreachable; the status radios have no arrow-key
  navigation and lose focus while disabled.
- Not checked: touch drag (requirement 7).

## /sdd:verify, closed (2026-12-14)
- All nine findings of the two review passes fixed (the second pass approved with four LOW).
- New tests seen red first: 15 (refresh, hook, status control, card, Tab/Enter codes), then 2 (Tab cancel, drop
  announcement). The three drop-wiring tests describe existing behaviour: seen failing on a deliberately broken copy.
- Browser, with temporary `CHECK-*` tickets (deleted): the "no longer assigned" message on the ticket page and on the
  board; Enter drop; touch drag with synthetic touch events (not on a physical phone).
- Not checked in a browser: Escape during a mouse drag, a failed request (covered by tests).
