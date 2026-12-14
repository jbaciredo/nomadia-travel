import { describe, expect, it } from "vitest";

import {
  adminRow,
  summarize,
  unclassifiedTickets,
  type AdminRow,
  type AdminTicketRow,
  type OwnerOption,
} from "@/lib/tickets/admin-rows";

const categoryNames = { billing: "Billing and payments", tech_support: "Access and tech support" };
const ownerNames = { "owner-1": "Test Billing", "owner-2": "Test Support" };

const ticket = (patch: Partial<AdminTicketRow> = {}): AdminTicketRow => ({
  id: "t1",
  external_id: "MAIL-002",
  subject: "Cancellation fee",
  from_name: "Test Sender",
  received_at: "2026-02-06T10:58:00+00:00",
  status: "new",
  category_slug: "billing",
  owner_id: "owner-1",
  model_category_slug: "billing",
  model_confidence: 0.816,
  classification_state: "classified",
  classification_error: null,
  ...patch,
});

const row = (patch: Partial<AdminTicketRow> = {}): AdminRow => adminRow(ticket(patch), categoryNames, ownerNames);

describe("adminRow", () => {
  it("maps a routed ticket, with its date label and confidence as a percentage", () => {
    expect(row()).toEqual({
      id: "t1",
      externalId: "MAIL-002",
      subject: "Cancellation fee",
      fromName: "Test Sender",
      receivedAt: "2026-02-06T10:58:00+00:00",
      receivedLabel: "6 Feb, 11:58",
      status: "new",
      category: { kind: "routed", slug: "billing", name: "Billing and payments", correctedFrom: null },
      categorySlug: "billing",
      ownerId: "owner-1",
      ownerName: "Test Billing",
      confidencePct: 82,
      classificationState: "classified",
      classificationError: null,
    });
  });

  it("says which category the model proposed when the admin changed it", () => {
    expect(row({ category_slug: "tech_support" }).category).toEqual({
      kind: "routed",
      slug: "tech_support",
      name: "Access and tech support",
      correctedFrom: "Billing and payments",
    });
  });

  it("is not a correction when the model proposed nothing", () => {
    const manual = row({ model_category_slug: null, model_confidence: null, classification_state: "unclassified" });

    expect(manual.category).toMatchObject({ kind: "routed", correctedFrom: null });
    expect(manual.confidencePct).toBeNull();
  });

  it("is pending review when the confidence was low and there is no category", () => {
    const pending = row({
      category_slug: null,
      owner_id: null,
      classification_state: "low_confidence",
      model_confidence: 0.4,
    });

    expect(pending.category).toEqual({ kind: "pending_review" });
    expect(pending).toMatchObject({ categorySlug: null, ownerId: null, ownerName: null, confidencePct: 40 });
  });

  it("is unclassified when there is no category and no low-confidence answer", () => {
    const failed = row({
      category_slug: null,
      owner_id: null,
      classification_state: "unclassified",
      classification_error: "The model call timed out.",
      model_category_slug: null,
      model_confidence: null,
    });

    expect(failed.category).toEqual({ kind: "unclassified" });
    expect(failed.classificationError).toBe("The model call timed out.");
  });

  it("falls back to the slug and to a generic owner name for unknown values", () => {
    const unknown = row({ category_slug: "other", model_category_slug: null, owner_id: "gone" });

    expect(unknown.category).toMatchObject({ name: "other" });
    expect(unknown.ownerName).toBe("Unknown user");
  });
});

describe("summarize", () => {
  const owners: OwnerOption[] = [
    { id: "owner-2", name: "Test Support", categorySlug: "tech_support" },
    { id: "owner-1", name: "Test Billing", categorySlug: "billing" },
    { id: "owner-3", name: "Test Idle", categorySlug: null },
  ];
  const none = { new: 0, in_progress: 0, waiting_customer: 0, resolved: 0 };

  it("counts per owner and status in the given order, with idle owners and the unassigned row", () => {
    const summary = summarize(
      [
        row({ id: "a" }),
        row({ id: "b", status: "resolved" }),
        row({ id: "c", owner_id: "owner-2", status: "in_progress" }),
        row({ id: "d", owner_id: null, category_slug: null }),
      ],
      owners,
    );

    expect(summary.rows).toEqual([
      {
        key: "owner-2",
        name: "Test Support",
        categorySlug: "tech_support",
        counts: { ...none, in_progress: 1 },
        total: 1,
      },
      { key: "owner-1", name: "Test Billing", categorySlug: "billing", counts: { ...none, new: 1, resolved: 1 }, total: 2 },
      { key: "owner-3", name: "Test Idle", categorySlug: null, counts: none, total: 0 },
      { key: "unassigned", name: "Unassigned", categorySlug: null, counts: { ...none, new: 1 }, total: 1 },
    ]);
    expect(summary.totals).toEqual({ new: 2, in_progress: 1, waiting_customer: 0, resolved: 1 });
    expect(summary.total).toBe(4);
  });

  it("keeps the unassigned row when there are no tickets", () => {
    const summary = summarize([], owners);

    expect(summary.rows.map((r) => r.key)).toEqual(["owner-2", "owner-1", "owner-3", "unassigned"]);
    expect(summary.total).toBe(0);
  });

  it("adds a row, before Unassigned, for an owner that is not in the list", () => {
    const summary = summarize([row({ owner_id: "gone" })], owners);

    expect(summary.rows.map((r) => [r.name, r.total])).toEqual([
      ["Test Support", 0],
      ["Test Billing", 0],
      ["Test Idle", 0],
      ["Unknown user", 1],
      ["Unassigned", 0],
    ]);
    expect(summary.total).toBe(1);
  });
});

describe("unclassifiedTickets", () => {
  it("keeps only failed tickets without category, in the given order", () => {
    const failed = { category_slug: null, owner_id: null, classification_state: "unclassified" as const };
    const rows = [
      row({ id: "newest", ...failed }),
      row({ id: "pending", ...failed, classification_state: "low_confidence" }),
      row({ id: "routed-by-admin", classification_state: "unclassified" }),
      row({ id: "classified" }),
      row({ id: "oldest", ...failed }),
    ];

    expect(unclassifiedTickets(rows).map((r) => r.id)).toEqual(["newest", "oldest"]);
  });
});
