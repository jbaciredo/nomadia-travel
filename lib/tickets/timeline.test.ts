import { describe, expect, it } from "vitest";

import { buildTimeline } from "@/lib/tickets/timeline";

type Input = Parameters<typeof buildTimeline>[0];
type Event = Input["events"][number];

const actorNames = { "owner-1": "Marc Oliver" };
const categoryNames = { billing: "Billing and payments", bookings: "Bookings and changes" };

const ticket: Input["ticket"] = {
  source: "email",
  receivedAt: "2026-02-02T09:04:00+00:00",
  createdAt: "2026-02-10T08:00:00+00:00",
  classifiedAt: "2026-02-10T08:00:30+00:00",
};

function event(over: Partial<Event> = {}): Event {
  return {
    id: 1,
    eventType: "status_changed",
    fromValue: "new",
    toValue: "in_progress",
    actorId: "owner-1",
    createdAt: "2026-02-11T09:00:00+00:00",
    ...over,
  };
}

const build = (events: Event[], over: Partial<Input["ticket"]> = {}) =>
  buildTimeline({ ticket: { ...ticket, ...over }, events, actorNames, categoryNames });

describe("buildTimeline", () => {
  it("lists events and derived lines newest first", () => {
    const entries = build([
      event(),
      event({ id: 2, fromValue: "in_progress", toValue: "resolved", createdAt: "2026-02-12T09:00:00+00:00" }),
    ]);

    expect(entries.map((e) => e.text)).toEqual([
      "Status changed from In progress to Resolved",
      "Status changed from New to In progress",
      "Classified",
      "Received",
    ]);
    expect(entries[1].meta).toBe("Marc Oliver, 11 Feb, 10:00");
    expect(entries[2].meta).toBe("Classifier, 10 Feb, 09:00");
    expect(entries[3]).toMatchObject({ meta: "System, 2 Feb, 10:04", at: ticket.receivedAt });
    expect(new Set(entries.map((e) => e.key)).size).toBe(entries.length);
  });

  it("uses category names, and 'Category set to' when there was none", () => {
    const entries = build([
      event({ id: 1, eventType: "category_changed", fromValue: "billing", toValue: "bookings" }),
      event({ id: 2, eventType: "category_changed", fromValue: null, toValue: "billing" }),
    ]);

    expect(entries.map((e) => e.text)).toContain("Category changed from Billing and payments to Bookings and changes");
    expect(entries.map((e) => e.text)).toContain("Category set to Billing and payments");
  });

  it("names a null actor System and a missing one Unknown user", () => {
    const entries = build([
      event({ id: 1, actorId: null }),
      event({ id: 2, actorId: "gone", createdAt: "2026-02-12T09:00:00+00:00" }),
    ]);

    expect(entries[0].meta).toBe("Unknown user, 12 Feb, 10:00");
    expect(entries[1].meta).toBe("System, 11 Feb, 10:00");
  });

  it("shows 'Created manually' at the creation date for manual tickets", () => {
    const entries = build([], { source: "manual", classifiedAt: null });

    expect(entries).toEqual([
      expect.objectContaining({ text: "Created manually", meta: "System, 10 Feb, 09:00", at: ticket.createdAt }),
    ]);
  });

  it("puts an event before a derived line with the same time", () => {
    const entries = build([event({ createdAt: "2026-02-10T08:00:30+00:00" })]);

    expect(entries[0].text).toBe("Status changed from New to In progress");
    expect(entries[1].text).toBe("Classified");
  });
});
