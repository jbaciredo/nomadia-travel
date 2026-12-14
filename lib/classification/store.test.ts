import { describe, expect, it, vi } from "vitest";

import { storeOutcome } from "@/lib/classification/store";

type Db = Parameters<typeof storeOutcome>[0];
type Result = { data: unknown; error: unknown };

function fakeDb({ rpc, update }: { rpc?: Result; update?: Result } = {}) {
  const calls = {
    rpc: vi.fn(async () => rpc ?? { data: "classified", error: null }),
    update: vi.fn(),
    eq: vi.fn(),
  };
  const filter = {
    eq(column: string, value: string) {
      calls.eq(column, value);
      return filter;
    },
    select: async () => update ?? { data: [{ id: "t1" }], error: null },
  };
  const db = {
    rpc: calls.rpc,
    from: () => ({
      update(values: unknown) {
        calls.update(values);
        return filter;
      },
    }),
  } as unknown as Db; // only the methods storeOutcome calls
  return { db, calls };
}

const success = { category: "billing", confidence: 0.93, reason: "Duplicate charge." };
const failed = { kind: "failed", error: "The model call timed out." } as const;

describe("storeOutcome", () => {
  it.each(["classified", "low_confidence"] as const)("records a %s result through the database function", async (kind) => {
    const { db, calls } = fakeDb({ rpc: { data: kind, error: null } });

    await expect(storeOutcome(db, "t1", { kind, ...success })).resolves.toBe(kind);
    expect(calls.rpc).toHaveBeenCalledWith("record_classification", {
      p_ticket_id: "t1",
      p_state: kind,
      p_model_category: "billing",
      p_confidence: 0.93,
      p_reason: "Duplicate charge.",
    });
    expect(calls.update).not.toHaveBeenCalled();
  });

  it("reports a ticket that was no longer pending", async () => {
    const { db } = fakeDb({ rpc: { data: null, error: null } });

    await expect(storeOutcome(db, "t1", { kind: "classified", ...success })).resolves.toBe("not_pending");
  });

  it("stores only the error of a failure, and only on an unclassified ticket", async () => {
    const { db, calls } = fakeDb();

    await expect(storeOutcome(db, "t1", failed)).resolves.toBe("unclassified");
    expect(calls.update).toHaveBeenCalledWith({ classification_error: "The model call timed out." });
    expect(calls.eq.mock.calls).toEqual([
      ["id", "t1"],
      ["classification_state", "unclassified"],
    ]);
    expect(calls.rpc).not.toHaveBeenCalled();
  });

  it("reports a failure on a ticket that was no longer pending", async () => {
    const { db } = fakeDb({ update: { data: [], error: null } });

    await expect(storeOutcome(db, "t1", failed)).resolves.toBe("not_pending");
  });

  it.each([
    ["the function call", { kind: "classified", ...success } as const, { rpc: { data: null, error: {} } }],
    ["the failure update", failed, { update: { data: null, error: {} } }],
  ])("throws when %s errors", async (_label, outcome, results) => {
    const { db } = fakeDb(results);

    await expect(storeOutcome(db, "t1", outcome)).rejects.toThrow("Could not store the classification");
  });
});
