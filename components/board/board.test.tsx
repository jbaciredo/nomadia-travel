// @vitest-environment jsdom
import type { DndContextProps, DragEndEvent } from "@dnd-kit/core";
import { KeyboardSensor } from "@dnd-kit/core";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Board } from "@/components/board/board";
import { useStatusMoves } from "@/components/tickets/use-status-moves";
import type { BoardCard } from "@/lib/tickets/board";

vi.mock("@/components/tickets/use-status-moves", () => ({ useStatusMoves: vi.fn() }));
const router = { refresh: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
// The real context, keeping its props: jsdom has no layout, so drops are triggered by hand.
let context: DndContextProps;
vi.mock("@dnd-kit/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@dnd-kit/core")>();
  return {
    ...actual,
    DndContext: (props: DndContextProps) => {
      context = props;
      return <actual.DndContext {...props} />;
    },
  };
});

const card: BoardCard = {
  id: "t1",
  externalId: "MAIL-002",
  subject: "Cancellation fee",
  fromName: "Test Sender",
  fromEmail: "sender@customer.example",
  receivedAt: "2026-02-06T10:58:00+00:00",
  receivedLabel: "6 Feb, 11:58",
  status: "new",
};
const billing = { slug: "billing", name: "Billing and payments" };

const move = vi.fn();
function useMoves(error: string | null = null) {
  vi.mocked(useStatusMoves).mockImplementation((cards) => ({
    cards,
    move,
    error,
    pending: false,
    unassigned: false,
  }));
}

beforeEach(() => {
  move.mockReset();
  router.refresh.mockReset();
  useMoves();
});
afterEach(cleanup);

const heading = () => screen.getByRole("heading", { level: 1 }).textContent;

describe("Board", () => {
  it("is headed by the owner's categories", () => {
    render(<Board categories={[billing, { slug: "bookings", name: "Bookings and changes" }]} cards={[]} />);

    expect(heading()).toBe("Billing and payments · Bookings and changes");
  });

  it("is headed 'Your board' for an owner without categories", () => {
    render(<Board categories={[]} cards={[card]} />);

    expect(heading()).toBe("Your board");
  });

  it.each([
    [[], "No tickets assigned to you yet."],
    [[card], "1 ticket assigned to you. Drag a card to change its status."],
    [[card, { ...card, id: "t2" }], "2 tickets assigned to you. Drag a card to change its status."],
  ])("says how many tickets there are", (cards, text) => {
    render(<Board categories={[billing]} cards={cards} />);

    expect(screen.getByText(text)).toBeTruthy();
  });

  it("shows the four columns in order", () => {
    render(<Board categories={[billing]} cards={[card]} />);

    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "New",
      "In progress",
      "Waiting on customer",
      "Resolved",
    ]);
  });

  it("shows the error of a failed move in an alert", () => {
    useMoves("The status could not be saved.");

    render(<Board categories={[billing]} cards={[card]} />);

    expect(screen.getByRole("alert").textContent).toBe("The status could not be saved.");
  });

  const drop = (over: string | null) =>
    act(() => context.onDragEnd?.({ active: { id: "t1" }, over: over && { id: over } } as unknown as DragEndEvent));

  it("saves a card dropped on another column", async () => {
    render(<Board categories={[billing]} cards={[card]} />);

    await drop("resolved");

    expect(move).toHaveBeenCalledWith("t1", "resolved");
  });

  it.each([["its own column", "new"], ["outside the columns", null]])("saves nothing on a drop on %s", async (_case, over) => {
    render(<Board categories={[billing]} cards={[card]} />);

    await drop(over);

    expect(move).not.toHaveBeenCalled();
  });

  it("reloads the board when a ticket is no longer assigned", () => {
    render(<Board categories={[billing]} cards={[card]} />);

    vi.mocked(useStatusMoves).mock.lastCall?.[1]?.onUnassigned?.();

    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("cancels a keyboard drag on Tab, so it cannot drop a card from somewhere else", () => {
    render(<Board categories={[billing]} cards={[card]} />);

    const keyboard = context.sensors?.find((descriptor) => descriptor.sensor === KeyboardSensor);

    expect(keyboard?.options).toMatchObject({ keyboardCodes: { cancel: ["Escape", "Tab"] } });
  });

  it.each([
    ["new", '"Cancellation fee" was not moved.'],
    ["resolved", '"Cancellation fee" moved to Resolved.'],
  ])("announces a drop on %s", (over, message) => {
    render(<Board categories={[billing]} cards={[card]} />);
    const active = { id: "t1", data: { current: { subject: "Cancellation fee", status: "new" } } };

    const announced = context.accessibility?.announcements?.onDragEnd({
      active,
      over: { id: over },
    } as unknown as DragEndEvent);

    expect(announced).toBe(message);
  });

  it("drops with Space or Enter, and leaves Enter free to open a card", () => {
    render(<Board categories={[billing]} cards={[card]} />);

    const keyboard = context.sensors?.find((descriptor) => descriptor.sensor === KeyboardSensor);

    expect(keyboard?.options).toMatchObject({ keyboardCodes: { start: ["Space"], end: ["Space", "Enter"] } });
  });
});
