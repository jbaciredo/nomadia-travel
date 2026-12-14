import { describe, expect, it } from "vitest";

import { type BoardCard, groupByStatus, moveCard, statusForDrop } from "@/lib/tickets/board";

function card(id: string, over: Partial<BoardCard> = {}): BoardCard {
  return {
    id,
    externalId: `MAIL-${id}`,
    subject: `Subject ${id}`,
    fromName: "Test Sender",
    fromEmail: "sender@customer.example",
    receivedAt: "2026-02-01T10:00:00+00:00",
    receivedLabel: "1 Feb, 11:00",
    status: "new",
    ...over,
  };
}

const ids = (cards: BoardCard[]) => cards.map((c) => c.id);

describe("groupByStatus", () => {
  it("has a list for every status, empty when there are no tickets", () => {
    expect(groupByStatus([])).toEqual({ new: [], in_progress: [], waiting_customer: [], resolved: [] });
  });

  it("groups by status, newest received first", () => {
    const columns = groupByStatus([
      card("a", { receivedAt: "2026-02-01T10:00:00+00:00" }),
      card("b", { receivedAt: "2026-02-03T10:00:00+00:00" }),
      card("c", { status: "resolved" }),
      card("d", { receivedAt: "2026-02-02T10:00:00+00:00" }),
    ]);

    expect(ids(columns.new)).toEqual(["b", "d", "a"]);
    expect(ids(columns.resolved)).toEqual(["c"]);
  });

  it("compares instants, not strings, across offsets", () => {
    const columns = groupByStatus([
      card("earlier", { receivedAt: "2026-02-01T11:30:00+02:00" }),
      card("later", { receivedAt: "2026-02-01T10:00:00+00:00" }),
    ]);

    expect(ids(columns.new)).toEqual(["later", "earlier"]);
  });

  it("breaks ties by id", () => {
    expect(ids(groupByStatus([card("z"), card("a")]).new)).toEqual(["a", "z"]);
  });
});

describe("moveCard", () => {
  it("returns a new array with the card's status changed", () => {
    const cards = [card("a"), card("b")];

    const moved = moveCard(cards, { id: "b", status: "resolved" });

    expect(moved.map((c) => c.status)).toEqual(["new", "resolved"]);
    expect(moved).not.toBe(cards);
    expect(cards[1].status).toBe("new");
  });

  it("keeps the same contents for an unknown id", () => {
    const cards = [card("a")];

    expect(moveCard(cards, { id: "nope", status: "resolved" })).toEqual(cards);
  });
});

describe("statusForDrop", () => {
  it("returns the column's status when it differs from the card's", () => {
    expect(statusForDrop("new", "resolved")).toBe("resolved");
  });

  it.each([
    ["its own column", "new"],
    ["outside any column", null],
    ["something that is not a column", "some-card-id"],
    ["a numeric id", 3],
  ])("returns null when dropped on %s", (_case, overId) => {
    expect(statusForDrop("new", overId)).toBeNull();
  });
});
