"use client";

import Link from "next/link";

import { useStatusMoves } from "@/components/tickets/use-status-moves";
import { STATUS_LABELS, TICKET_STATUSES, type TicketStatus } from "@/lib/tickets/status";

export function StatusControl({ ticketId, status }: { ticketId: string; status: TicketStatus }) {
  const { cards, move, error, unassigned, pending } = useStatusMoves([{ id: ticketId, status }]);
  const current = cards[0].status;

  return (
    <section className="flex flex-col gap-3 rounded-[10px] border border-rule bg-white px-5 py-4.5">
      <h2 className="text-base font-bold">Status</h2>
      {/* Toggle buttons rather than radios: arrow keys on radios would save every status they pass over. */}
      <div role="group" aria-label="Status" className="grid grid-cols-2 gap-2">
        {TICKET_STATUSES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === current}
            // Not `disabled`, which would drop the keyboard focus while saving.
            aria-disabled={pending}
            onClick={() => {
              if (!pending) move(ticketId, option);
            }}
            className={`min-h-11 cursor-pointer rounded-md border px-2.5 py-2 text-[15px] aria-disabled:cursor-progress ${
              option === current
                ? "border-ink bg-ink font-bold text-paper"
                : "border-field bg-white font-semibold hover:border-ink"
            }`}
          >
            {STATUS_LABELS[option]}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
          {unassigned && (
            <>
              {" "}
              <Link href="/" className="underline">
                Back to your tickets
              </Link>
            </>
          )}
        </p>
      )}
    </section>
  );
}
