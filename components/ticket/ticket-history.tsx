import type { TimelineEntry } from "@/lib/tickets/timeline";

export function TicketHistory({ entries }: { entries: TimelineEntry[] }) {
  return (
    <section className="flex flex-col gap-3 px-1">
      <h2 className="text-base font-bold">History</h2>
      <ol className="flex flex-col gap-3.5 border-l-2 border-rule pl-4.5">
        {entries.map((entry) => (
          <li key={entry.key} className="relative flex flex-col gap-0.5">
            <span
              aria-hidden="true"
              className="absolute top-[5px] -left-[24px] size-2.5 rounded-full border-2 border-ink bg-ground"
            />
            <span className="text-[15px] font-semibold">{entry.text}</span>
            <span className="text-sm text-muted tabular-nums">{entry.meta}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
