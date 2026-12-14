# State: admin-view
Admin view — `/admin` with the ticket list, filters, owner × status summary, unclassified panel with retry, manual
ticket dialog, and category correction on the ticket page.

## Phases
- [x] /sdd:spec — 2026-12-14
- [x] /sdd:plan — 2026-12-14
- [x] /sdd:apply — 2026-12-14
- [x] /sdd:verify — 2026-12-14

## Tasks
- [x] T01: Admin row view and summary — depends on —
- [x] T02: Filter parsing, filtering and URLs — depends on T01
- [x] T03: Admin data loader and ticket categories — depends on T01
- [x] T04: Category server action — depends on —
- [x] T05: Retry and manual actions return the category and refresh — depends on —
- [x] T06: Summary and ticket tables — depends on T01
- [x] T07: Filter bar — depends on T02
- [x] T08: Unclassified panel — depends on T01, T05
- [x] T09: New ticket dialog — depends on T05
- [x] T10: Admin page — depends on T02, T03, T06, T07, T08, T09
- [x] T11: Category control on the ticket page — depends on T03, T04
- [x] T12: Browser check with real data (user + assistant) — depends on T10, T11
- [x] T13: README — depends on T12
- [x] T14: Final verification — depends on T01–T13

Details: `tasks.md`. Design: `design.md`. No new ADR (reason in design.md).

## Notes to resume
- Spec approved by the user 2026-12-14 (assumptions accepted as written).
- Implemented 2026-12-14 (T01–T14); verified and closed. Open review issues: `spec.md` › Deviations.
- Plan clarifications of the spec (to confirm with the user):
  - The Unclassified panel lists `classification_state = 'unclassified'` tickets **without category** (a failed ticket
    the admin already routed is not retried from the panel).
  - The retry outcome is a status line under the card ("“anular”: Routed to Bookings and changes"), because the
    refresh removes the routed ticket from the panel; if that empties the panel, it stays with the outcome line until
    the next navigation.
  - `retryClassification` and `createManualTicket` gain a `categorySlug` field and call `refresh()`.
- Next 16 docs checked (bundled): page `searchParams` is a Promise; `refresh()` from `next/cache` only in server
  actions (`router.refresh()` on the client); `next/form` exists but filters use `router.push` on change.
- jsdom 31 has no `HTMLDialogElement.showModal`: dialog tests stub it.
- Context7 not authorised: React `useActionState` form-reset behaviour with `defaultValue` is confirmed in T09's
  component test.
- Decisions taken in /sdd:spec (user, 2026-12-14):
  - Category correction lives on the ticket page (`/tickets/[id]`), admin only; the list links to it.
  - Filters are single-select URL search params (`status`, `category`, `owner`) applied on the server, with
    "No category" and "Unassigned" options. The summary always counts every ticket (it ignores the filters).
  - Manual ticket: "New ticket" button → dialog; on success the dialog shows the outcome with a link to the ticket and
    the list refreshes; field errors inline with values kept.
  - Unclassified panel: keep the prototype's panel (one ticket card with its error and "Retry classification"), plus
    two small previous / next arrows under the card to step through the unclassified tickets. Added to the prototype
    canvas (`Admin.dc.html`, version 1797248325-76d7). Three alternatives (error groups + bulk retry, queue view with
    selection, compact banner) were offered and not chosen.
- Approved prototype: private canvas (see memory `project-ui-design`), artboards `Admin`, `NewTicket`, `Ticket`.

## TDD log
Each new test was run before its implementation and failed for the expected reason:
- T01 `admin-rows.test.ts` — module missing.
- T02 `admin-filters.test.ts` — module missing.
- T03 `queries.test.ts` — `loadAdminData is not a function`; `categories` undefined.
- T04 `app/tickets/actions.test.ts` — `updateTicketCategory is not a function`.
- T05 `app/admin/actions.test.ts` — no `categorySlug`, `refresh` not called.
- T06 `summary-table.test.tsx`, `ticket-table.test.tsx` — components missing.
- T07 `filter-bar.test.tsx` — component missing.
- T08 `unclassified-panel.test.tsx` — component missing.
- T09 `new-ticket-dialog.test.tsx` — component missing.
- T11 `category-control.test.tsx` — component missing.

- Review fixes: `filter-bar.test.tsx` (second choice during a pending navigation), `new-ticket-dialog.test.tsx` and
  `app/admin/actions.test.ts` (values kept on a creation error) — all three seen failing.

## Implementation notes
- The unclassified panel keeps only the last retry's outcome (one string, not a record per ticket).
- "Open ticket" also closes the dialog, so it is not left open when the page is kept in memory (checked in the browser).
- The retry and category controls show the generic error when the request itself fails.

## Browser check (T12) — 2026-12-14, assistant only
Run as the demo admin at `admin.localhost:3000` (dev server of another session), with the owner session on `localhost`.
- 50 tickets; owner rows 13, 12, 11, 9 and 5 unassigned add up to 50.
- Status, owner, "No category" and "Unassigned" filters; reload of a filtered URL; invalid parameters ignored; "Clear
  filters".
- New ticket: field errors with values kept; `CHECK-` ticket routed to billing (95%); Escape returns the focus.
- Category correction on that `CHECK-` ticket, not on a real one: slip, history, "Corrected, model said" and Lucía's
  board. Pending-review ticket shows the prompt and the suggestion (not saved). No selector for an owner.
- Two `CHECK-` unclassified tickets: arrows wrap and hide with one; retries gave "Routed to Bookings and changes" and
  "Pending review — not assigned".
- Phone width: no sideways page scroll, tables scroll in their boxes, dialog fits.
- The three temporary tickets were deleted; 50 tickets remain. No real ticket was changed.

## Final verification (T14)
`npm test` (374 after the review fixes), `npm run typecheck`, `npm run lint`, `npm run build` and `npm run check:rls` pass.

## Blockers
None
