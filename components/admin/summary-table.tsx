import type { Summary, SummaryRow } from "@/lib/tickets/admin-rows";
import { categoryStyle } from "@/lib/tickets/category-style";
import { STATUS_LABELS, TICKET_STATUSES } from "@/lib/tickets/status";

/** A category's colour square; dashed when there is no category. Decorative: the name is always next to it. */
export function CategoryMarker({ slug }: { slug: string | null }) {
  return (
    <span
      data-testid="marker"
      aria-hidden="true"
      className={`size-2.5 flex-none rounded-sm ${
        slug ? categoryStyle(slug).bar : "border-[1.5px] border-dashed border-muted"
      }`}
    />
  );
}

const cell = "border-b border-rule-soft px-3.5 py-3";
const footCell = "border-t border-field px-3.5 py-3 text-right font-bold";

function OwnerRow({ row }: { row: SummaryRow }) {
  return (
    <tr>
      <th scope="row" className={`${cell} text-left font-semibold`}>
        <span className="flex items-center gap-2.5">
          <CategoryMarker slug={row.categorySlug} />
          {row.name}
        </span>
      </th>
      {TICKET_STATUSES.map((status) => (
        <td key={status} className={`${cell} text-right`}>
          {row.counts[status]}
        </td>
      ))}
      <td className={`${cell} text-right font-bold`}>{row.total}</td>
    </tr>
  );
}

/** Every ticket counted by owner and status, whatever the list's filters say. */
export function SummaryTable({ summary }: { summary: Summary }) {
  return (
    <section className="flex min-w-0 flex-[999_1_620px] flex-col gap-2 rounded-[10px] border border-rule bg-white px-2 pt-4.5 pb-2">
      <h2 className="px-3.5 text-[17px] font-bold">Tickets by owner and status</h2>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-[15px] tabular-nums">
          <thead>
            <tr>
              <th scope="col" className={`${cell} w-[30%] text-left font-semibold text-muted`}>
                Owner
              </th>
              {TICKET_STATUSES.map((status) => (
                <th key={status} scope="col" className={`${cell} text-right font-semibold text-muted`}>
                  {STATUS_LABELS[status]}
                </th>
              ))}
              <th scope="col" className={`${cell} text-right font-bold`}>
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {summary.rows.map((row) => (
              <OwnerRow key={row.key} row={row} />
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className={`${footCell} text-left`}>
                All owners
              </th>
              {TICKET_STATUSES.map((status) => (
                <td key={status} className={footCell}>
                  {summary.totals[status]}
                </td>
              ))}
              <td className={`${footCell} font-extrabold`}>{summary.total}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
