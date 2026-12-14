# Tasks: Admin view

- [x] T01: Admin row view and summary
  - Module: web
  - Files: `lib/tickets/admin-rows.ts`
  - Depends on: —
  - Done when: `admin-rows.test.ts` (category cells, corrected line, fallbacks, confidence, `summarize` totals and
    rows, `unclassifiedTickets`) seen red, then green
  - Covers: AC-1, AC-4, AC-5

- [x] T02: Filter parsing, filtering and URLs
  - Module: web
  - Files: `lib/tickets/admin-filters.ts`
  - Depends on: T01
  - Done when: `admin-filters.test.ts` (valid / "none" / invalid / array values, AND, `adminHref`, `hasFilters`) seen
    red, then green
  - Covers: AC-2

- [x] T03: Admin data loader and ticket categories
  - Module: web
  - Files: `lib/tickets/queries.ts`
  - Depends on: T01
  - Done when: `queries.test.ts` covers `loadAdminData` (queries, order, owners, error → throw) and the ordered
    `categories` of `loadTicketDetail`; new cases seen red, then green
  - Covers: AC-1, AC-4, AC-9

- [x] T04: Category server action
  - Module: web
  - Files: `app/tickets/actions.ts`
  - Depends on: —
  - Done when: `app/tickets/actions.test.ts` covers every row of the `updateTicketCategory` table in design.md; seen
    red, then green
  - Covers: AC-8

- [x] T05: Retry and manual actions return the category and refresh
  - Module: web
  - Files: `app/admin/actions.ts`
  - Depends on: —
  - Done when: `app/admin/actions.test.ts` covers `categorySlug` (classified / others / failed read) and the
    `refresh()` rules; new cases seen red, then green, existing cases still green
  - Covers: AC-6, AC-7

- [x] T06: Summary and ticket tables
  - Module: web
  - Files: `components/admin/summary-table.tsx`, `components/admin/ticket-table.tsx`
  - Depends on: T01
  - Done when: component tests for both tables (rows, markers, footer, category kinds, corrected line, link, empty
    state with "Clear filters") seen red, then green
  - Covers: AC-1, AC-3, AC-4

- [x] T07: Filter bar
  - Module: web
  - Files: `components/admin/filter-bar.tsx`
  - Depends on: T02
  - Done when: `filter-bar.test.tsx` (values from props, `router.push` hrefs, "Showing N of M") seen red, then green
  - Covers: AC-2, AC-3

- [x] T08: Unclassified panel
  - Module: web
  - Files: `components/admin/unclassified-panel.tsx`
  - Depends on: T01, T05
  - Done when: `unclassified-panel.test.tsx` (card, arrows step/wrap/hidden, pending, outcome messages, clamp, outcome
    kept when the list empties) seen red, then green
  - Covers: AC-5, AC-6

- [x] T09: New ticket dialog
  - Module: web
  - Files: `components/admin/new-ticket-dialog.tsx`
  - Depends on: T05
  - Done when: `new-ticket-dialog.test.tsx` (open/cancel with stubbed `showModal`, field errors with values kept,
    pending, three outcomes with link, reset after close) seen red, then green
  - Covers: AC-7

- [x] T10: Admin page
  - Module: web
  - Files: `app/admin/page.tsx`
  - Depends on: T02, T03, T06, T07, T08, T09
  - Done when: `npm run typecheck` and `npm run build` pass, and `/admin` renders the summary, panel, filters and
    table with real data on the dev server
  - Covers: AC-1, AC-2, AC-4, AC-5

- [x] T11: Category control on the ticket page
  - Module: web
  - Files: `components/ticket/category-control.tsx`, `app/tickets/[id]/page.tsx`
  - Depends on: T03, T04
  - Done when: `category-control.test.tsx` (prompt, suggestion label, same-value no-op, saving, error reverts) seen
    red, then green; the page shows the control for the admin only (dev server)
  - Covers: AC-9

- [x] T12: Browser check with real data (user + assistant)
  - Module: web
  - Files: — (temporary `CHECK-*` tickets, removed afterwards)
  - Depends on: T10, T11
  - Done when: the browser checks of design.md › Tests pass, temporary data is removed and changed categories are
    restored; results recorded in STATE.md
  - Covers: AC-1, AC-2, AC-4, AC-6, AC-7, AC-9

- [x] T13: README
  - Module: web
  - Files: `README.md`
  - Depends on: T12
  - Done when: "Admin view" section (list, filters, summary, unclassified panel, new ticket, category correction) and
    the "Work in progress" note updated
  - Covers: —

- [x] T14: Final verification
  - Module: web
  - Files: —
  - Depends on: T01–T13
  - Done when: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run check:rls` pass; the TDD
    log in STATE.md lists every new test file seen red
  - Covers: AC-10
