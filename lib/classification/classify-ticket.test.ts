import { describe, expect, it, vi } from "vitest";

import { classifyTicket, loadCategories } from "@/lib/classification/classify-ticket";
import { answering } from "@/lib/classification/test-model";

type Db = Parameters<typeof loadCategories>[0];
type Ticket = { subject: string; body: string; classification_state: string } | null;

const categories = [{ slug: "billing", name: "Billing and payments", description: "Invoices." }];
const pending = { subject: "Cobro duplicado", body: "Dos cargos para NMD-00000.", classification_state: "unclassified" };

function fakeDb(ticket: Ticket) {
  const calls = {
    rpc: vi.fn(async () => ({ data: "classified", error: null })),
    categories: vi.fn(async () => ({ data: categories, error: null })),
  };
  const db = {
    rpc: calls.rpc,
    from: (table: string) =>
      table === "categories"
        ? { select: () => ({ order: calls.categories }) }
        : { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: ticket, error: null }) }) }) },
  } as unknown as Db; // only the methods classifyTicket calls
  return { db, calls };
}

const model = () => answering({ category: "billing", confidence: 0.93, reason: "Duplicate charge." });

describe("loadCategories", () => {
  it("reads the categories in their sort order", async () => {
    const { db, calls } = fakeDb(null);

    await expect(loadCategories(db)).resolves.toEqual(categories);
    expect(calls.categories).toHaveBeenCalledWith("sort_order");
  });
});

describe("classifyTicket", () => {
  it("classifies an unclassified ticket once and stores the outcome", async () => {
    const { db, calls } = fakeDb(pending);
    const mock = model();

    await expect(classifyTicket({ db, model: mock, minConfidence: 0.8 }, "t1")).resolves.toBe("classified");
    expect(mock.doGenerateCalls).toHaveLength(1);
    expect(calls.rpc).toHaveBeenCalledWith(
      "record_classification",
      expect.objectContaining({ p_ticket_id: "t1", p_state: "classified" }),
    );
  });

  it.each(["classified", "low_confidence"])("does not call the model for a %s ticket", async (state) => {
    const { db, calls } = fakeDb({ ...pending, classification_state: state });
    const mock = model();

    await expect(classifyTicket({ db, model: mock, minConfidence: 0.8 }, "t1")).resolves.toBe("not_pending");
    expect(mock.doGenerateCalls).toHaveLength(0);
    expect(calls.rpc).not.toHaveBeenCalled();
  });

  it("throws for a ticket that does not exist", async () => {
    const { db } = fakeDb(null);

    await expect(classifyTicket({ db, model: model(), minConfidence: 0.8 }, "t1")).rejects.toThrow("Ticket not found");
  });

  it("does not query the categories when they are passed in", async () => {
    const { db, calls } = fakeDb(pending);

    await classifyTicket({ db, model: model(), minConfidence: 0.8, categories }, "t1");
    expect(calls.categories).not.toHaveBeenCalled();
  });
});
