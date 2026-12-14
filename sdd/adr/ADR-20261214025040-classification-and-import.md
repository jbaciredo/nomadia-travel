# ADR 20261214025040 — Classification outcomes and how they are recorded
**Status:** Accepted · **Spec:** `sdd/specs/classification-and-import/spec.md`

## Context
Every ticket goes through an LLM that returns a category, a confidence and a reason (brief 4.2). Three things have to
be decided once, because the import, the retry action, the manual-ticket action and later the admin view all depend on
them:

1. What happens when the model answers but is unsure. The brief asks what we do with low-confidence cases (section 8)
   and says the ticket is assigned when it is classified (4.3).
2. How a result reaches the database without breaking the invariants of ADR-20261214005013: the owner follows the
   category (trigger), a ticket is classified once, an admin's correction is never overwritten, and concurrent
   writers (two retries, an import re-run during a retry) cannot both win.
3. How the classifier code is shared between Next.js server actions (where secret-reading modules are marked
   `server-only`) and the import script that runs under `tsx`.

## Decision
- **Three outcomes.** `classified` (confidence ≥ threshold), `low_confidence` (confidence < threshold) and failure
  (state stays `unclassified` with `classification_error`). The threshold is `CLASSIFIER_MIN_CONFIDENCE`
  (default `0.8`, user decision 2026-12-14). The decision is made on the confidence rounded to 3 decimals, the precision stored in the database.
- **Low confidence is not assigned** (user decision, 2026-12-14). The model's proposal, confidence and reason are
  stored, but the effective category (`category_slug`) stays null, so the ticket has no owner and only the admin sees
  it until they set the category through the existing correction path. New enum value
  `classification_state = 'low_confidence'`; it records the model's outcome and never changes afterwards.
- **One atomic database function records a successful answer:** `public.record_classification(...)` updates the
  ticket only while it is `unclassified`, sets `category_slug = coalesce(category_slug, <model category when
  classified>)` (an admin's earlier choice wins) and returns the new state, or null when the ticket was no longer
  pending. Owner assignment and the `category_changed` event keep coming from the existing triggers. Only the service
  role can execute it. Failures are recorded with a conditional update (`where classification_state =
  'unclassified'`).
- **Dependency-injected core, one composition point.** The classification and import logic receive the language model
  and the Supabase client as parameters (testable with a mock model and fakes). `lib/classification/service.ts`
  (`server-only`) builds the real ones from environment variables. The import script reuses it by running `tsx` with
  `--conditions=react-server`, the export condition under which `server-only` resolves to an empty module.

## Rejected alternatives
- **Always assign, flag low confidence for review** — keeps every ticket on an owner's board, but the user chose to
  keep unsure tickets with the admin so an owner never starts on a misrouted ticket.
- **Low confidence as `unclassified`** — mixes "the model failed" with "the model was unsure", loses the proposal for
  accuracy measurement and makes retry semantics ambiguous.
- **Read-then-update from TypeScript** — two round trips with a race between the read and the write, and no way to
  express "set the category only if still empty" in one PostgREST update.
- **A separate copy of the classifier for scripts** (as `seed-users.ts` builds its own client) — two code paths to
  keep in sync for the part the brief evaluates most.

## Consequences
- Some of the 50 imported emails may stay without owner until the admin reviews them; the README explains why and
  `admin-view` must surface them ("needs review" = `low_confidence` and no category).
- Accuracy can be measured later by comparing `model_category_slug` with `category_slug` for every ticket the admin
  has set or corrected.
- Changing the threshold affects only new classifications; already stored outcomes are not re-evaluated.
- The import script depends on the `react-server` export condition; if a dependency behaves differently under it, the
  fallback is to drop the condition and pass a model and client built in the script to the same core functions.
