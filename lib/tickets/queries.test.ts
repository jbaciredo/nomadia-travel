import { describe, expect, it } from "vitest";

import { loadAdminData, loadBoard, loadTicketDetail } from "@/lib/tickets/queries";

type Result = { data: unknown; error: { message: string } | null };
type Call = [table: string, method: string, ...args: unknown[]];

/** Fake of the query builder: records every call and resolves with the result given for the table. */
function fakeClient(results: Record<string, Result>) {
  const calls: Call[] = [];
  const from = (table: string) => {
    const builder: Record<string, unknown> = {
      then: (resolve: (result: Result) => unknown) => resolve(results[table] ?? { data: [], error: null }),
    };
    for (const method of ["select", "eq", "order", "maybeSingle"]) {
      builder[method] = (...args: unknown[]) => {
        calls.push([table, method, ...args]);
        return builder;
      };
    }
    return builder;
  };
  // The fake only implements the query calls the loaders make.
  return { client: { from } as unknown as Parameters<typeof loadBoard>[0], calls };
}

const failure: Result = { data: null, error: { message: "relation does not exist" } };
const ok = (data: unknown): Result => ({ data, error: null });

describe("loadBoard", () => {
  const rows = [
    {
      id: "t1",
      external_id: "MAIL-002",
      subject: "Cancellation fee",
      from_name: "Test Sender",
      from_email: "sender@customer.example",
      received_at: "2026-02-06T10:58:00+00:00",
      status: "new",
    },
  ];

  it("returns the owner's categories and cards with date labels", async () => {
    const { client } = fakeClient({
      categories: ok([{ slug: "billing", name: "Billing and payments" }]),
      tickets: ok(rows),
    });

    await expect(loadBoard(client, "owner-1")).resolves.toEqual({
      categories: [{ slug: "billing", name: "Billing and payments" }],
      cards: [
        {
          id: "t1",
          externalId: "MAIL-002",
          subject: "Cancellation fee",
          fromName: "Test Sender",
          fromEmail: "sender@customer.example",
          receivedAt: "2026-02-06T10:58:00+00:00",
          receivedLabel: "6 Feb, 11:58",
          status: "new",
        },
      ],
    });
  });

  it("filters both queries by owner and orders tickets newest first", async () => {
    const { client, calls } = fakeClient({});

    await loadBoard(client, "owner-1");

    expect(calls).toContainEqual(["categories", "eq", "owner_id", "owner-1"]);
    expect(calls).toContainEqual(["categories", "order", "sort_order"]);
    expect(calls).toContainEqual(["tickets", "eq", "owner_id", "owner-1"]);
    expect(calls).toContainEqual(["tickets", "order", "received_at", { ascending: false }]);
  });

  it.each(["categories", "tickets"])("throws a generic error when the %s query fails", async (table) => {
    const { client } = fakeClient({ [table]: failure });

    await expect(loadBoard(client, "owner-1")).rejects.toThrow(/^Could not load the board$/);
  });
});

describe("loadTicketDetail", () => {
  const id = "3f1c2a9e-6d4b-4a57-9c1e-2b8f0d5a7c31";
  const row = {
    id,
    external_id: "MAIL-002",
    source: "email",
    from_name: "Test Sender",
    from_email: "sender@customer.example",
    subject: "Cancellation fee",
    body: "Hello,\nplease check.",
    status: "in_progress",
    received_at: "2026-02-02T09:04:00+00:00",
    created_at: "2026-02-10T08:00:00+00:00",
    classified_at: "2026-02-10T08:00:30+00:00",
    category_slug: "billing",
    owner_id: "owner-1",
    classification_state: "classified",
    classification_error: null,
    model_category_slug: "billing",
    model_confidence: 0.81,
    model_reason: "Disputes a fee.",
  };
  const related = {
    ticket_events: ok([
      {
        id: 7,
        event_type: "status_changed",
        from_value: "new",
        to_value: "in_progress",
        actor_id: "owner-1",
        created_at: "2026-02-11T09:00:00+00:00",
      },
    ]),
    categories: ok([{ slug: "billing", name: "Billing and payments" }]),
    profiles: ok([{ id: "owner-1", full_name: "Marc Oliver" }]),
  };

  it("returns null for a malformed id without querying", async () => {
    const { client, calls } = fakeClient({});

    await expect(loadTicketDetail(client, "not-a-uuid")).resolves.toBeNull();
    expect(calls).toEqual([]);
  });

  it("returns null for a missing or invisible ticket, without loading anything else", async () => {
    const { client, calls } = fakeClient({ tickets: ok(null) });

    await expect(loadTicketDetail(client, id)).resolves.toBeNull();
    expect(new Set(calls.map(([table]) => table))).toEqual(new Set(["tickets"]));
  });

  it("assembles the ticket, the routing slip and the timeline", async () => {
    const { client, calls } = fakeClient({ tickets: ok(row), ...related });

    const detail = await loadTicketDetail(client, id);

    expect(detail?.ticket).toEqual({
      id,
      externalId: "MAIL-002",
      source: "email",
      fromName: "Test Sender",
      fromEmail: "sender@customer.example",
      subject: "Cancellation fee",
      body: "Hello,\nplease check.",
      status: "in_progress",
      receivedLabelLong: "Monday 2 February 2026, 10:04",
      receivedAt: row.received_at,
      createdAt: row.created_at,
      classifiedAt: row.classified_at,
    });
    expect(detail?.slip).toMatchObject({ kind: "routed", ownerName: "Marc Oliver", confidencePct: 81 });
    expect(detail?.timeline.map((e) => e.text)).toEqual([
      "Status changed from New to In progress",
      "Classified",
      "Received",
    ]);
    expect(detail?.timeline[0].meta).toBe("Marc Oliver, 11 Feb, 10:00");
    expect(calls).toContainEqual(["tickets", "eq", "id", id]);
    expect(calls).toContainEqual(["ticket_events", "eq", "ticket_id", id]);
  });

  it("returns the categories for the selector in their order", async () => {
    const { client, calls } = fakeClient({ tickets: ok(row), ...related });

    const detail = await loadTicketDetail(client, id);

    expect(detail?.categories).toEqual([{ slug: "billing", name: "Billing and payments" }]);
    expect(calls).toContainEqual(["categories", "order", "sort_order"]);
  });

  it.each(["tickets", "ticket_events", "categories", "profiles"])(
    "throws a generic error when the %s query fails",
    async (table) => {
      const { client } = fakeClient({ tickets: ok(row), ...related, [table]: failure });

      await expect(loadTicketDetail(client, id)).rejects.toThrow(/^Could not load the ticket$/);
    },
  );
});

describe("loadAdminData", () => {
  const ticket = {
    id: "t1",
    external_id: "MAIL-002",
    subject: "Cancellation fee",
    from_name: "Test Sender",
    received_at: "2026-02-06T10:58:00+00:00",
    status: "new",
    category_slug: "billing",
    owner_id: "owner-1",
    model_category_slug: "billing",
    model_confidence: 0.81,
    classification_state: "classified",
    classification_error: null,
  };
  const results = {
    tickets: ok([ticket]),
    categories: ok([
      { slug: "bookings", name: "Bookings and changes", owner_id: "owner-2" },
      { slug: "billing", name: "Billing and payments", owner_id: "owner-1" },
      { slug: "tech_support", name: "Access and tech support", owner_id: "owner-2" },
    ]),
    profiles: ok([
      { id: "admin-1", full_name: "Test Admin", role: "admin" },
      { id: "owner-1", full_name: "Test Billing", role: "owner" },
      { id: "owner-4", full_name: "Zoe Idle", role: "owner" },
      { id: "owner-2", full_name: "Test Bookings", role: "owner" },
      { id: "owner-3", full_name: "Ana Idle", role: "owner" },
    ]),
  };

  it("returns the rows, the categories with their owner and the owners in category order", async () => {
    const { client } = fakeClient(results);

    const data = await loadAdminData(client);

    expect(data.rows).toHaveLength(1);
    expect(data.rows[0]).toMatchObject({
      id: "t1",
      category: { kind: "routed", name: "Billing and payments" },
      ownerName: "Test Billing",
    });
    expect(data.categories).toEqual([
      { slug: "bookings", name: "Bookings and changes", ownerId: "owner-2", ownerName: "Test Bookings" },
      { slug: "billing", name: "Billing and payments", ownerId: "owner-1", ownerName: "Test Billing" },
      { slug: "tech_support", name: "Access and tech support", ownerId: "owner-2", ownerName: "Test Bookings" },
    ]);
    expect(data.owners).toEqual([
      { id: "owner-2", name: "Test Bookings", categorySlug: "bookings" },
      { id: "owner-1", name: "Test Billing", categorySlug: "billing" },
      { id: "owner-3", name: "Ana Idle", categorySlug: null },
      { id: "owner-4", name: "Zoe Idle", categorySlug: null },
    ]);
  });

  it("reads every ticket newest first, without an owner filter or the email body", async () => {
    const { client, calls } = fakeClient({});

    await loadAdminData(client);

    expect(calls).toContainEqual([
      "tickets",
      "select",
      "id, external_id, subject, from_name, received_at, status, category_slug, owner_id, model_category_slug, " +
        "model_confidence, classification_state, classification_error",
    ]);
    expect(calls.filter(([table, method]) => table === "tickets" && method === "order")).toEqual([
      ["tickets", "order", "received_at", { ascending: false }],
      ["tickets", "order", "id"],
    ]);
    expect(calls).toContainEqual(["categories", "order", "sort_order"]);
    expect(calls.some(([, method]) => method === "eq")).toBe(false);
  });

  it.each(["tickets", "categories", "profiles"])("throws a generic error when the %s query fails", async (table) => {
    const { client } = fakeClient({ ...results, [table]: failure });

    await expect(loadAdminData(client)).rejects.toThrow(/^Could not load the tickets$/);
  });
});
