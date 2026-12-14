// @vitest-environment jsdom
import { DndContext } from "@dnd-kit/core";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { BoardColumn } from "@/components/board/board-column";
import type { BoardCard } from "@/lib/tickets/board";

const card: BoardCard = {
  id: "t1",
  externalId: "MAIL-002",
  subject: "Cancellation fee",
  fromName: "Test Sender",
  fromEmail: "sender@customer.example",
  receivedAt: "2026-02-06T10:58:00+00:00",
  receivedLabel: "6 Feb, 11:58",
  status: "in_progress",
};

afterEach(cleanup);

const column = (cards: BoardCard[]) =>
  render(
    <DndContext>
      <BoardColumn status="in_progress" cards={cards} />
    </DndContext>,
  );

describe("BoardColumn", () => {
  it("is a region named by its status, with the number of tickets", () => {
    column([card, { ...card, id: "t2" }]);

    const region = screen.getByRole("region", { name: "In progress" });
    expect(within(region).getByText("2")).toBeTruthy();
    expect(within(region).getAllByRole("link")).toHaveLength(2);
    expect(within(region).queryByText("No tickets here.")).toBeNull();
  });

  it("shows an empty state", () => {
    column([]);

    expect(screen.getByText("No tickets here.")).toBeTruthy();
    expect(screen.getByText("0")).toBeTruthy();
  });
});
