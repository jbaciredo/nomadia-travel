import type { DetailTicket } from "@/lib/tickets/queries";

function sourceLabel({ source, externalId }: DetailTicket): string {
  if (source === "manual") return "Manual ticket";
  return externalId ? `Support inbox, ${externalId}` : "Support inbox";
}

/** The original email, unchanged. Its text is rendered as text, never as HTML. */
export function EmailLetter({ ticket }: { ticket: DetailTicket }) {
  return (
    <article className="flex min-w-0 flex-[999_1_560px] flex-col gap-7 rounded border border-rule bg-white p-6 shadow-[0_1px_0_#cdd2c9,0_2px_0_#e2e5de] sm:p-12">
      <div className="flex flex-col gap-3.5">
        <h1 className="text-[30px] leading-tight font-extrabold tracking-tight [overflow-wrap:anywhere]">
          {ticket.subject}
        </h1>
        <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-5 gap-y-1.5 text-[15px]">
          <dt className="text-muted">From</dt>
          <dd className="[overflow-wrap:anywhere]">
            <span className="font-bold">{ticket.fromName}</span> <span className="text-muted">{ticket.fromEmail}</span>
          </dd>
          <dt className="text-muted">Received</dt>
          <dd className="tabular-nums">{ticket.receivedLabelLong}</dd>
          <dt className="text-muted">Source</dt>
          <dd>{sourceLabel(ticket)}</dd>
        </dl>
      </div>
      <div className="border-t border-rule-soft" />
      <div
        data-testid="email-body"
        className="max-w-[62ch] font-serif text-[19px] leading-[1.65] whitespace-pre-line [overflow-wrap:anywhere] text-[#232B27]"
      >
        {ticket.body}
      </div>
    </article>
  );
}
