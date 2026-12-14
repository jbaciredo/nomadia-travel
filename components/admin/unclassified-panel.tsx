"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { retryClassification, type RetryResult } from "@/app/admin/actions";
import type { AdminRow, CategoryOption } from "@/lib/tickets/admin-rows";

type Props = {
  tickets: Pick<AdminRow, "id" | "subject" | "fromName" | "receivedLabel" | "classificationError">[];
  categories: CategoryOption[];
};

function outcomeMessage(result: RetryResult, categories: CategoryOption[]): string {
  if (!result.ok) return result.error;
  if (result.state === "low_confidence") return "Pending review — not assigned";
  if (result.state === "unclassified") return "Still unclassified";
  const category = categories.find((candidate) => candidate.slug === result.categorySlug);
  return `Routed to ${category?.name ?? "its owner"}`;
}

const arrow =
  "grid h-9 w-11 cursor-pointer place-items-center rounded-md border border-rule bg-white hover:border-ink";

function Arrow({ label, path, onClick }: { label: string; path: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={arrow}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  );
}

/** The tickets the classifier failed on, one card at a time. */
export function UnclassifiedPanel({ tickets, categories }: Props) {
  const [index, setIndex] = useState(0);
  // Kept with the subject: a routed ticket leaves the list as soon as the page refreshes.
  const [outcome, setOutcome] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const count = tickets.length;
  if (count === 0 && outcome === null) return null;

  const position = Math.min(index, Math.max(count - 1, 0));
  const ticket = tickets[position];
  const step = (by: number) => setIndex((position + by + count) % count);

  function retry(id: string, subject: string) {
    if (pending) return;
    setOutcome(null);
    startTransition(async () => {
      let message: string;
      try {
        message = outcomeMessage(await retryClassification(id), categories);
      } catch {
        // The request itself failed: there is no result to read.
        message = "The classification could not be saved.";
      }
      setOutcome(`“${subject}”: ${message}`);
    });
  }

  return (
    <section className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 rounded-[10px] border-2 border-dashed border-field bg-paper px-5 py-4.5">
      <h2 className="text-[17px] font-bold">Unclassified</h2>
      {ticket && (
        <>
          <p className="text-[15px] leading-normal text-ink-soft">
            These tickets have no category or owner yet because the classifier failed. Retry them to route them.
          </p>
          <div className="flex flex-col gap-2.5 rounded-lg border border-rule bg-white p-3.5 [overflow-wrap:anywhere]">
            <div className="flex flex-col gap-0.5">
              <Link href={`/tickets/${ticket.id}`} className="font-bold hover:text-focus">
                {ticket.subject}
              </Link>
              <span className="text-sm text-muted">
                {ticket.fromName}, {ticket.receivedLabel}
              </span>
            </div>
            <p className="text-sm leading-snug text-danger">
              {ticket.classificationError ?? "The classifier could not process this email."}
            </p>
            <button
              type="button"
              // Not `disabled`, which would drop the keyboard focus while retrying.
              aria-disabled={pending}
              onClick={() => retry(ticket.id, ticket.subject)}
              className="h-11 cursor-pointer self-start rounded-md border border-ink bg-white px-4 text-[15px] font-bold aria-disabled:cursor-progress"
            >
              {pending ? "Retrying…" : "Retry classification"}
            </button>
          </div>
        </>
      )}
      {outcome !== null && (
        <p role="status" className="text-sm font-semibold [overflow-wrap:anywhere]">
          {outcome}
        </p>
      )}
      {count > 1 && (
        <div className="flex justify-center gap-2">
          <Arrow label="Previous unclassified ticket" path="M15 18l-6-6 6-6" onClick={() => step(-1)} />
          <Arrow label="Next unclassified ticket" path="M9 18l6-6-6-6" onClick={() => step(1)} />
        </div>
      )}
    </section>
  );
}
