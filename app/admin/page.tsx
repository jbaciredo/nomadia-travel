import type { Metadata } from "next";

import { FilterBar } from "@/components/admin/filter-bar";
import { NewTicketDialog } from "@/components/admin/new-ticket-dialog";
import { SummaryTable } from "@/components/admin/summary-table";
import { TicketTable } from "@/components/admin/ticket-table";
import { UnclassifiedPanel } from "@/components/admin/unclassified-panel";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { filterRows, parseFilters } from "@/lib/tickets/admin-filters";
import { summarize, unclassifiedTickets } from "@/lib/tickets/admin-rows";
import { loadAdminData } from "@/lib/tickets/queries";

export const metadata: Metadata = { title: "All tickets · Nomadia support desk" };

// A layout's opt-out does not cover its pages: this one loads the tickets on every request.
export const instant = false;

// Server actions take this page's limit: classifying calls the model for up to 30 s in total, plus database calls.
export const maxDuration = 60;

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const params = await searchParams;
  await requireProfile("admin");
  const { rows, categories, owners } = await loadAdminData(await createClient());

  const filters = parseFilters(params, {
    categorySlugs: categories.map((category) => category.slug),
    ownerIds: owners.map((owner) => owner.id),
  });
  const shown = filterRows(rows, filters);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] leading-tight font-extrabold tracking-tight">All tickets</h1>
          <p className="text-base text-muted">
            {rows.length} {rows.length === 1 ? "ticket" : "tickets"} from the support inbox and manual entry.
          </p>
        </div>
        <NewTicketDialog categories={categories} />
      </div>

      <div className="flex flex-wrap items-stretch gap-5">
        {/* The summary counts every ticket: the filters only narrow the list. */}
        <SummaryTable summary={summarize(rows, owners)} />
        {/* Always rendered: it keeps the last retry's outcome when its list empties, and hides itself otherwise. */}
        <UnclassifiedPanel tickets={unclassifiedTickets(rows)} categories={categories} />
      </div>

      <section aria-label="Tickets" className="rounded-[10px] border border-rule bg-white">
        <FilterBar filters={filters} categories={categories} owners={owners} shown={shown.length} total={rows.length} />
        <TicketTable rows={shown} />
      </section>
    </>
  );
}
