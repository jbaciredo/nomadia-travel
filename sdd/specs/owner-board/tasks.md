# Tasks: Owner board

Every task that adds TypeScript follows the TDD workflow of design.md › Tests (test first, red for the expected
reason, then green) and records the red run in STATE.md › TDD log.

- [x] T01: Drag-and-drop dependency
  - Module: web
  - Files: `package.json`, `package-lock.json`
  - Depends on: —
  - Done when: `@dnd-kit/core@6.3.1` and `@dnd-kit/utilities@3.2.2` installed with exact versions (`npm ls`); the
    installed types confirm the names used in design.md (`DndContext`, `useDraggable`, `useDroppable`, `MouseSensor`,
    `TouchSensor`, `KeyboardSensor`, `KeyboardCoordinateGetter`, `pointerWithin`, `rectIntersection`, `CSS.Translate`)
    — differences noted in STATE.md; `npm test` and `npm run typecheck` pass.
  - Covers: AC-4 (prerequisite)

- [x] T02: Status constants and date labels
  - Module: web
  - Files: `lib/tickets/status.ts`, `lib/tickets/format-date.ts` (+ tests)
  - Depends on: —
  - Done when: `status.test.ts` and `format-date.test.ts` red then green with the cases of design.md (column order,
    labels, guard, enum equality; "6 Feb, 11:58", "Monday 2 February 2026, 10:04", summer-time and midnight cases).
  - Covers: AC-1, AC-3

- [x] T03: Board grouping and moves
  - Module: web
  - Files: `lib/tickets/board.ts` (+ test)
  - Depends on: T02
  - Done when: `board.test.ts` red then green: `groupByStatus` (all four keys, newest first, ties by id), `moveCard`
    (immutable, unknown id), `statusForDrop` (same column → null, other column → status, null/unknown id → null).
  - Covers: AC-2

- [x] T04: Routing-slip view and history timeline
  - Module: web
  - Files: `lib/tickets/slip.ts`, `lib/tickets/timeline.ts` (+ tests)
  - Depends on: T02
  - Done when: `slip.test.ts` (routed with and without model data, corrected category keeps suggestion,
    pending_review, unclassified with/without error, unknown slug) and `timeline.test.ts` (status/category texts with
    labels, "Category set to", System / Classifier / Unknown user, Received vs Created manually, newest first) red
    then green.
  - Covers: AC-8, AC-10

- [x] T05: Data loaders
  - Module: web
  - Files: `lib/tickets/queries.ts` (+ test)
  - Depends on: T03, T04
  - Done when: `queries.test.ts` with a mock client red then green: `loadBoard` passes `owner_id` filters and
    `received_at` desc order and maps to `BoardCard` with labels; errors throw the generic message; `loadTicketDetail`
    returns null for a non-UUID without querying and for a missing row, assembles slip and timeline, throws on errors.
  - Covers: AC-2, AC-9

- [x] T06: Status server action
  - Module: web
  - Files: `app/tickets/actions.ts` (+ test)
  - Depends on: T02
  - Done when: `actions.test.ts` red then green for every row of design.md › Server action (no profile, bad id, bad
    status → no `createClient` call; update error; 0 rows; 1 row; `refresh` called after each database attempt; no
    database message in any result).
  - Covers: AC-6

- [x] T07: Optimistic status hook
  - Module: web
  - Files: `components/tickets/use-status-moves.ts` (+ test)
  - Depends on: T03, T06
  - Done when: `use-status-moves.test.tsx` (jsdom, mocked action) red then green: optimistic move visible while
    pending; success with new props keeps the move; each error message shown and the card back in its column;
    same-status move makes no call; error cleared on next move.
  - Covers: AC-5

- [x] T08: Board column and card
  - Module: web
  - Files: `components/board/board-column.tsx`, `components/board/board-card.tsx`, `lib/tickets/category-style.ts`
    (+ tests)
  - Depends on: T01, T03
  - Done when: component tests inside a `DndContext` red then green: column label, count, empty state; card subject,
    name, email, date label, external id, href `/tickets/<id>`; `category-style.test.ts` for the four slugs and the
    fallback.
  - Covers: AC-1, AC-3

- [x] T09: Board with drag and drop, and the board page
  - Module: web
  - Files: `components/board/board.tsx`, `components/board/keyboard-coordinates.ts`, `app/board/page.tsx` (+ tests)
  - Depends on: T05, T07, T08
  - Done when: `keyboard-coordinates.test.ts` (`nextColumnPoint`: right/down, left/up, ends, other keys) and
    `board.test.tsx` (heading with category names / "Your board", ticket count wording, four columns in order, alert
    on error) red then green; sensors, collision detection, announcements and instructions as in design.md, adapter
    checked against the installed types; `/board` renders the real data in the dev server.
  - Covers: AC-1, AC-2, AC-4, AC-5

- [x] T10: Detail pieces — letter, routing slip, history
  - Module: web
  - Files: `components/ticket/email-letter.tsx`, `components/ticket/routing-slip.tsx`,
    `components/ticket/ticket-history.tsx` (+ tests)
  - Depends on: T04, T08
  - Done when: component tests red then green: letter fields and source variants, body with line breaks and literal
    `<b>` text; slip per kind (percentage, meter label, reason, suggestion, error); history entries in order.
  - Covers: AC-7, AC-8, AC-10

- [x] T11: Status control
  - Module: web
  - Files: `components/ticket/status-control.tsx` (+ test)
  - Depends on: T07
  - Done when: `status-control.test.tsx` red then green: four radios in order with the current one checked, choosing
    another calls the action with the ticket id and status, error shown in an alert, disabled while pending.
  - Covers: AC-7, AC-5

- [x] T12: Detail route
  - Module: web
  - Files: `app/tickets/layout.tsx`, `app/tickets/[id]/page.tsx`, `app/tickets/[id]/not-found.tsx`
  - Depends on: T05, T10, T11
  - Done when: a unit test of the page's pure part (back link by role) red then green; `npm run typecheck` (route
    types) and `npm run build` pass; in the dev server a classified ticket renders and a random UUID gives
    "Ticket not found".
  - Covers: AC-7, AC-9, AC-11

- [x] T13: Browser check with real data (user + assistant)
  - Module: web
  - Files: — (results in STATE.md)
  - Depends on: T09, T12
  - Done when: the checks of design.md › Tests › Browser pass as Marc Oliver and as the admin (mouse drag and keyboard
    move persist after reload; history names the owner; another owner's ticket and a random UUID → not found;
    unclassified / pending-review slips; back links; phone width); every status changed during the check is restored
    and recorded in STATE.md.
  - Covers: AC-1, AC-4, AC-7, AC-9, AC-11

- [x] T14: README
  - Module: web
  - Files: `README.md`
  - Depends on: T13
  - Done when: README describes the owner board (drag with mouse, touch or keyboard; status saved), the ticket detail
    page and the dependency choice in a few lines.
  - Covers: — (delivery documentation, brief section 8)

- [x] T15: Final verification
  - Module: web
  - Files: —
  - Depends on: T01–T14
  - Done when: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run check:rls` pass; the TDD
    log in STATE.md has a red run for every task with tests.
  - Covers: AC-12
