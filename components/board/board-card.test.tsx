// @vitest-environment jsdom
import { DndContext } from "@dnd-kit/core";
import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { BoardCard } from "@/components/board/board-card";
import type { BoardCard as Card } from "@/lib/tickets/board";

const card: Card = {
  id: "t1",
  externalId: "MAIL-002",
  subject: "Cancellation fee",
  fromName: "Test Sender",
  fromEmail: "sender@customer.example",
  receivedAt: "2026-02-06T10:58:00+00:00",
  receivedLabel: "6 Feb, 11:58",
  status: "new",
};

afterEach(cleanup);

const renderCard = (value: Card, draggedRef = { current: false }) =>
  render(
    <DndContext>
      <BoardCard card={value} draggedRef={draggedRef} />
    </DndContext>,
  );

/** True when the click's default action (following the link) was cancelled. `detail` is 0 for keyboard clicks. */
function clickIsCancelled(dragged: boolean, { detail = 1, pressFirst = false } = {}) {
  cleanup();
  renderCard(card, { current: dragged });
  const link = screen.getByRole("link");
  let cancelled = false;
  // Runs after React's handlers, before jsdom would try to navigate.
  const stop = (event: Event) => {
    cancelled = event.defaultPrevented;
    event.preventDefault();
  };
  window.addEventListener("click", stop);
  if (pressFirst) fireEvent.pointerDown(link);
  fireEvent(link, createEvent.click(link, { detail }));
  window.removeEventListener("click", stop);
  return cancelled;
}

describe("BoardCard", () => {
  it("shows subject, sender, date and external id, linking to the ticket", () => {
    renderCard(card);

    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toBe("/tickets/t1");
    for (const text of ["Cancellation fee", "Test Sender", "sender@customer.example", "6 Feb, 11:58", "MAIL-002"]) {
      expect(link.textContent).toContain(text);
    }
  });

  it("omits a missing external id", () => {
    renderCard({ ...card, externalId: null });

    expect(screen.getByRole("link").textContent).not.toContain("MAIL-");
  });

  it("does not follow the link on the click that ends a drag", () => {
    expect(clickIsCancelled(true)).toBe(true);
  });

  it("follows the link on a new press or from the keyboard after a drag", () => {
    expect(clickIsCancelled(true, { pressFirst: true })).toBe(false);
    expect(clickIsCancelled(true, { detail: 0 })).toBe(false);
  });
});
