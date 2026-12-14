import type { Database } from "@/lib/database.types";
import { formatShortDate } from "@/lib/tickets/format-date";
import type { TicketStatus } from "@/lib/tickets/status";

type TicketRow = Database["public"]["Tables"]["tickets"]["Row"];

export type CategoryOption = { slug: string; name: string; ownerId: string | null; ownerName: string | null };
/** `categorySlug` picks the owner's colour marker. */
export type OwnerOption = { id: string; name: string; categorySlug: string | null };

export type AdminCategoryCell =
  /** `correctedFrom` is the model's category name, when the admin chose a different one. */
  | { kind: "routed"; slug: string; name: string; correctedFrom: string | null }
  | { kind: "pending_review" }
  | { kind: "unclassified" };

export type AdminRow = {
  id: string;
  externalId: string | null;
  subject: string;
  fromName: string;
  /** ISO timestamp, used for ordering. */
  receivedAt: string;
  receivedLabel: string;
  status: TicketStatus;
  category: AdminCategoryCell;
  categorySlug: string | null;
  ownerId: string | null;
  ownerName: string | null;
  confidencePct: number | null;
  classificationState: Database["public"]["Enums"]["classification_state"];
  classificationError: string | null;
};

export type AdminTicketRow = Pick<
  TicketRow,
  | "id"
  | "external_id"
  | "subject"
  | "from_name"
  | "received_at"
  | "status"
  | "category_slug"
  | "owner_id"
  | "model_category_slug"
  | "model_confidence"
  | "classification_state"
  | "classification_error"
>;

function categoryCell(ticket: AdminTicketRow, categoryNames: Record<string, string>): AdminCategoryCell {
  const { category_slug: slug, model_category_slug: modelSlug } = ticket;
  const name = (value: string) => categoryNames[value] ?? value;

  if (slug) {
    const correctedFrom = modelSlug && modelSlug !== slug ? name(modelSlug) : null;
    return { kind: "routed", slug, name: name(slug), correctedFrom };
  }
  return { kind: ticket.classification_state === "low_confidence" ? "pending_review" : "unclassified" };
}

export function adminRow(
  ticket: AdminTicketRow,
  categoryNames: Record<string, string>,
  ownerNames: Record<string, string>,
): AdminRow {
  return {
    id: ticket.id,
    externalId: ticket.external_id,
    subject: ticket.subject,
    fromName: ticket.from_name,
    receivedAt: ticket.received_at,
    receivedLabel: formatShortDate(ticket.received_at),
    status: ticket.status,
    category: categoryCell(ticket, categoryNames),
    categorySlug: ticket.category_slug,
    ownerId: ticket.owner_id,
    ownerName: ticket.owner_id ? (ownerNames[ticket.owner_id] ?? "Unknown user") : null,
    confidencePct: ticket.model_confidence === null ? null : Math.round(ticket.model_confidence * 100),
    classificationState: ticket.classification_state,
    classificationError: ticket.classification_error,
  };
}

export type SummaryRow = {
  /** Owner id, or "unassigned". */
  key: string;
  name: string;
  categorySlug: string | null;
  counts: Record<TicketStatus, number>;
  total: number;
};
export type Summary = { rows: SummaryRow[]; totals: Record<TicketStatus, number>; total: number };

const zeroCounts = (): Record<TicketStatus, number> => ({
  new: 0,
  in_progress: 0,
  waiting_customer: 0,
  resolved: 0,
});

/** Tickets per owner and status. Every owner has a row, even without tickets; "Unassigned" comes last. */
export function summarize(rows: AdminRow[], owners: OwnerOption[]): Summary {
  const summaryRow = (key: string, name: string, categorySlug: string | null): SummaryRow => ({
    key,
    name,
    categorySlug,
    counts: zeroCounts(),
    total: 0,
  });
  const byOwner = new Map(owners.map((owner) => [owner.id, summaryRow(owner.id, owner.name, owner.categorySlug)]));
  const unassigned = summaryRow("unassigned", "Unassigned", null);
  const totals = zeroCounts();

  for (const row of rows) {
    let target = unassigned;
    if (row.ownerId) {
      const known = byOwner.get(row.ownerId);
      target = known ?? summaryRow(row.ownerId, row.ownerName ?? "Unknown user", null);
      if (!known) byOwner.set(row.ownerId, target);
    }
    target.counts[row.status] += 1;
    target.total += 1;
    totals[row.status] += 1;
  }

  return { rows: [...byOwner.values(), unassigned], totals, total: rows.length };
}

/** Tickets the classifier failed on and nobody has routed yet, in the given order. */
export function unclassifiedTickets(rows: AdminRow[]): AdminRow[] {
  return rows.filter((row) => row.classificationState === "unclassified" && row.categorySlug === null);
}
