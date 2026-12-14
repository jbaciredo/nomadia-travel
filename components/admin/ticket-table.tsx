import Link from "next/link";

import { CategoryMarker } from "@/components/admin/summary-table";
import type { AdminCategoryCell, AdminRow } from "@/lib/tickets/admin-rows";
import { STATUS_LABELS, type TicketStatus } from "@/lib/tickets/status";

const statusPills: Record<TicketStatus, string> = {
  new: "border-ink bg-white",
  in_progress: "border-ink bg-ink text-paper",
  waiting_customer: "border-dashed border-muted bg-ground",
  resolved: "border-rule bg-[#F6F7F3] text-muted",
};

const head = "border-b border-rule-soft px-3.5 py-3 text-left font-semibold text-muted";
const cell = "border-b border-rule-soft px-3.5 py-3 align-top group-last:border-b-0 group-hover:bg-[#F6F7F3]";

function Category({ category }: { category: AdminCategoryCell }) {
  const routed = category.kind === "routed";
  return (
    <span className="flex flex-col gap-1">
      <span className="flex items-center gap-2 font-semibold">
        <CategoryMarker slug={routed ? category.slug : null} />
        {routed ? category.name : category.kind === "pending_review" ? "Pending review" : "Unclassified"}
      </span>
      {routed && category.correctedFrom && (
        <span className="text-[13px] text-muted">Corrected, model said {category.correctedFrom}</span>
      )}
    </span>
  );
}

export function TicketTable({ rows }: { rows: AdminRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="px-5 py-7 text-center text-[15px] text-muted">
        No tickets match these filters.{" "}
        <Link href="/admin" className="font-semibold text-ink underline">
          Clear filters
        </Link>
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] border-separate border-spacing-0 text-[15px]">
        <thead>
          <tr>
            <th scope="col" className={`${head} w-[30%]`}>
              Ticket
            </th>
            <th scope="col" className={head}>
              Received
            </th>
            <th scope="col" className={head}>
              Category
            </th>
            <th scope="col" className={head}>
              Owner
            </th>
            <th scope="col" className={head}>
              Status
            </th>
            <th scope="col" className={`${head} text-right`}>
              Confidence
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="group">
              <th scope="row" className={`${cell} text-left font-normal`}>
                <span className="flex flex-col gap-0.5 [overflow-wrap:anywhere]">
                  <Link href={`/tickets/${row.id}`} className="font-bold hover:text-focus">
                    {row.subject}
                  </Link>
                  <span className="text-sm text-muted">{row.fromName}</span>
                </span>
              </th>
              <td className={`${cell} whitespace-nowrap text-ink-soft tabular-nums`}>{row.receivedLabel}</td>
              <td className={cell}>
                <Category category={row.category} />
              </td>
              <td className={`${cell} text-ink-soft`}>{row.ownerName ?? "Unassigned"}</td>
              <td className={cell}>
                <span
                  className={`inline-block rounded-full border px-2.5 py-0.5 text-sm font-semibold ${statusPills[row.status]}`}
                >
                  {STATUS_LABELS[row.status]}
                </span>
              </td>
              <td className={`${cell} text-right font-semibold tabular-nums`}>
                {row.confidencePct === null ? "" : `${row.confidencePct}%`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
