import type { Database } from "@/lib/database.types";

type TicketRow = Database["public"]["Tables"]["tickets"]["Row"];

/** The classification columns of a ticket. */
export type SlipTicket = Pick<
  TicketRow,
  | "category_slug"
  | "classification_state"
  | "classification_error"
  | "model_category_slug"
  | "model_confidence"
  | "model_reason"
>;

export type SlipView =
  | {
      kind: "routed";
      categoryName: string;
      categorySlug: string;
      ownerName: string | null;
      confidencePct: number | null;
      reason: string | null;
      suggestedName: string | null;
    }
  | { kind: "pending_review"; suggestedName: string; suggestedSlug: string; confidencePct: number; reason: string }
  | { kind: "unclassified"; error: string | null };

const percent = (confidence: number) => Math.round(confidence * 100);

export function slipView(
  ticket: SlipTicket,
  categoryNames: Record<string, string>,
  ownerName: string | null,
): SlipView {
  const { category_slug, model_category_slug, model_confidence, model_reason } = ticket;
  const name = (slug: string) => categoryNames[slug] ?? slug;

  if (category_slug) {
    return {
      kind: "routed",
      categoryName: name(category_slug),
      categorySlug: category_slug,
      ownerName,
      confidencePct: model_confidence === null ? null : percent(model_confidence),
      reason: model_reason,
      suggestedName: model_category_slug ? name(model_category_slug) : null,
    };
  }

  // The database guarantees the model fields of a low-confidence ticket; the checks narrow the types.
  if (
    ticket.classification_state === "low_confidence" &&
    model_category_slug &&
    model_confidence !== null &&
    model_reason !== null
  ) {
    return {
      kind: "pending_review",
      suggestedName: name(model_category_slug),
      suggestedSlug: model_category_slug,
      confidencePct: percent(model_confidence),
      reason: model_reason,
    };
  }

  return { kind: "unclassified", error: ticket.classification_error };
}
