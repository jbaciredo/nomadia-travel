import type { EmailRecord } from "@/lib/import/emails-file";

export type ExistingTicket = {
  id: string;
  external_id: string;
  classification_state: "unclassified" | "classified" | "low_confidence";
};
export type ImportPlan = {
  toInsert: EmailRecord[];
  toRetry: { ticketId: string; externalId: string }[];
  skipped: { externalId: string; state: "classified" | "low_confidence" }[];
};

/** What to do with each email of the file, given the tickets that already exist. */
export function planImport(emails: EmailRecord[], existing: ExistingTicket[]): ImportPlan {
  const byExternalId = new Map(existing.map((ticket) => [ticket.external_id, ticket]));
  const plan: ImportPlan = { toInsert: [], toRetry: [], skipped: [] };

  for (const email of emails) {
    const ticket = byExternalId.get(email.id);
    if (!ticket) {
      plan.toInsert.push(email);
    } else if (ticket.classification_state === "unclassified") {
      plan.toRetry.push({ ticketId: ticket.id, externalId: email.id });
    } else {
      plan.skipped.push({ externalId: email.id, state: ticket.classification_state });
    }
  }

  return plan;
}
