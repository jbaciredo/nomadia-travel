import { describe, expect, it } from "vitest";

import type { EmailRecord } from "@/lib/import/emails-file";
import { planImport, type ExistingTicket } from "@/lib/import/import-plan";

const email = (id: string): EmailRecord => ({
  id,
  received_at: "2026-11-02T09:15:00+01:00",
  from_name: "Ana Prueba",
  from_email: "ana@agencia.example",
  subject: id,
  body: "Fixture",
});
const existing = (externalId: string, state: ExistingTicket["classification_state"]): ExistingTicket => ({
  id: `ticket-${externalId}`,
  external_id: externalId,
  classification_state: state,
});

describe("planImport", () => {
  it("inserts new emails, retries unclassified tickets and skips the handled ones, in file order", () => {
    const emails = ["MAIL-001", "MAIL-002", "MAIL-003", "MAIL-004", "MAIL-005", "MAIL-006"].map(email);

    const plan = planImport(emails, [
      existing("MAIL-004", "low_confidence"),
      existing("MAIL-002", "unclassified"),
      existing("MAIL-005", "unclassified"),
      existing("MAIL-003", "classified"),
    ]);

    expect(plan.toInsert.map((item) => item.id)).toEqual(["MAIL-001", "MAIL-006"]);
    expect(plan.toRetry).toEqual([
      { ticketId: "ticket-MAIL-002", externalId: "MAIL-002" },
      { ticketId: "ticket-MAIL-005", externalId: "MAIL-005" },
    ]);
    expect(plan.skipped).toEqual([
      { externalId: "MAIL-003", state: "classified" },
      { externalId: "MAIL-004", state: "low_confidence" },
    ]);
  });
});
