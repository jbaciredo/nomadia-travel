import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { CategoryControl } from "@/components/ticket/category-control";
import { EmailLetter } from "@/components/ticket/email-letter";
import { RoutingSlip } from "@/components/ticket/routing-slip";
import { StatusControl } from "@/components/ticket/status-control";
import { TicketHistory } from "@/components/ticket/ticket-history";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { backLink } from "@/lib/tickets/back-link";
import { loadTicketDetail } from "@/lib/tickets/queries";

// Cached per request: the title and the page load the ticket once.
const getDetail = cache(async (id: string) => loadTicketDetail(await createClient(), id));

// A layout's opt-out does not cover its pages: this one loads the ticket on every request.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/tickets/[id]">): Promise<Metadata> {
  await requireProfile();
  const detail = await getDetail((await params).id);
  return { title: `${detail?.ticket.subject ?? "Ticket not found"} · Nomadia support desk` };
}

export default async function TicketPage({ params }: PageProps<"/tickets/[id]">) {
  const { id } = await params;
  const profile = await requireProfile();
  const detail = await getDetail(id);
  if (!detail) notFound();

  const { ticket, slip, timeline, categories } = detail;
  const back = backLink(profile.role);

  return (
    <>
      <Link href={back.href} className="inline-flex min-h-11 items-center gap-1.5 self-start text-[15px] font-semibold">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        {back.label}
      </Link>
      <div className="flex flex-wrap items-start gap-7">
        <EmailLetter ticket={ticket} />
        <aside className="flex max-w-full min-w-0 flex-[1_1_360px] flex-col gap-6 lg:max-w-[440px]">
          <RoutingSlip view={slip} />
          {profile.role === "admin" && (
            <CategoryControl
              ticketId={ticket.id}
              current={slip.kind === "routed" ? slip.categorySlug : null}
              categories={categories}
              suggestedSlug={slip.kind === "pending_review" ? slip.suggestedSlug : null}
            />
          )}
          <StatusControl ticketId={ticket.id} status={ticket.status} />
          <TicketHistory entries={timeline} />
        </aside>
      </div>
    </>
  );
}
