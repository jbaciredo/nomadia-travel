// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StatusResult } from "@/app/tickets/actions";
import { useStatusMoves } from "@/components/tickets/use-status-moves";
import type { BoardCard } from "@/lib/tickets/board";

// The default action is a server action; each test passes its own.
vi.mock("@/app/tickets/actions", () => ({ updateTicketStatus: vi.fn() }));
const router = { refresh: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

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
const initial = [card];

beforeEach(() => router.refresh.mockReset());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function setup(action = vi.fn<(id: string, status: string) => Promise<StatusResult>>()) {
  const onUnassigned = vi.fn();
  const hook = renderHook(({ cards }) => useStatusMoves(cards, { action, onUnassigned }), {
    initialProps: { cards: initial },
  });
  return { ...hook, action, onUnassigned };
}

function deferred() {
  let resolve!: (result: StatusResult) => void;
  const promise = new Promise<StatusResult>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("useStatusMoves", () => {
  it("shows the move at once while the action is pending", async () => {
    const pending = deferred();
    const { result, action } = setup(vi.fn(() => pending.promise));

    await act(async () => result.current.move("t1", "resolved"));

    expect(action).toHaveBeenCalledWith("t1", "resolved");
    expect(result.current.cards[0].status).toBe("resolved");
    expect(result.current.pending).toBe(true);

    await act(async () => pending.resolve({ ok: true }));
    expect(result.current.pending).toBe(false);
  });

  it("keeps the move when the server data arrives with it", async () => {
    const pending = deferred();
    const { result, rerender } = setup(vi.fn(() => pending.promise));

    await act(async () => result.current.move("t1", "resolved"));
    // A successful action refreshes the page, which passes the saved status back in.
    rerender({ cards: [{ ...card, status: "resolved" }] });
    await act(async () => pending.resolve({ ok: true }));

    expect(result.current.cards[0].status).toBe("resolved");
    expect(result.current.error).toBeNull();
  });

  it.each(["The status could not be saved.", "This ticket is no longer assigned to you."])(
    "returns the card to its column and reports '%s'",
    async (message) => {
      const { result } = setup(vi.fn().mockResolvedValue({ ok: false, error: message }));

      await act(async () => result.current.move("t1", "resolved"));

      expect(result.current.cards[0].status).toBe("new");
      expect(result.current.error).toBe(message);
    },
  );

  it("tells the caller when the ticket is no longer assigned", async () => {
    const message = "This ticket is no longer assigned to you.";
    const { result, onUnassigned } = setup(vi.fn().mockResolvedValue({ ok: false, error: message, unassigned: true }));

    await act(async () => result.current.move("t1", "resolved"));

    expect(result.current.unassigned).toBe(true);
    expect(onUnassigned).toHaveBeenCalledTimes(1);
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it.each([
    ["reloads the data", true, 1],
    ["does not reload while offline", false, 0],
  ])("after a request that failed, %s", async (_case, online, calls) => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
    const { result } = setup(vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await act(async () => result.current.move("t1", "resolved"));

    expect(router.refresh).toHaveBeenCalledTimes(calls);
  });

  it("reports a request that never reached the server", async () => {
    const { result } = setup(vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await act(async () => result.current.move("t1", "resolved"));

    expect(result.current.cards[0].status).toBe("new");
    expect(result.current.error).toBe("The status could not be saved.");
  });

  it("does nothing when the card already has that status or does not exist", async () => {
    const { result, action } = setup();

    await act(async () => {
      result.current.move("t1", "new");
      result.current.move("nope", "resolved");
    });

    expect(action).not.toHaveBeenCalled();
  });

  it("clears the error on the next move", async () => {
    const action = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: "The status could not be saved." })
      .mockReturnValueOnce(new Promise(() => {}));
    const { result } = setup(action);

    await act(async () => result.current.move("t1", "resolved"));
    await act(async () => result.current.move("t1", "in_progress"));

    expect(result.current.error).toBeNull();
  });
});
