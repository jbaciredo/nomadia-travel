import { describe, expect, expectTypeOf, it } from "vitest";

import type { Database } from "@/lib/database.types";
import { isTicketStatus, STATUS_LABELS, TICKET_STATUSES, type TicketStatus } from "@/lib/tickets/status";

describe("ticket statuses", () => {
  it("lists the four statuses in board column order", () => {
    expect(TICKET_STATUSES).toEqual(["new", "in_progress", "waiting_customer", "resolved"]);
  });

  it("has a display label for each status", () => {
    expect(STATUS_LABELS).toEqual({
      new: "New",
      in_progress: "In progress",
      waiting_customer: "Waiting on customer",
      resolved: "Resolved",
    });
  });

  it("matches the database enum", () => {
    expectTypeOf<TicketStatus>().toEqualTypeOf<Database["public"]["Enums"]["ticket_status"]>();
  });

  it.each(["new", "in_progress", "waiting_customer", "resolved"])("accepts %s", (value) => {
    expect(isTicketStatus(value)).toBe(true);
  });

  it.each(["closed", "New", "", null, undefined, 1, "toString"])("rejects %s", (value) => {
    expect(isTicketStatus(value)).toBe(false);
  });
});
