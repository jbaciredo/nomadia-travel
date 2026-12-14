// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type StatusResult, updateTicketStatus } from "@/app/tickets/actions";
import { StatusControl } from "@/components/ticket/status-control";

vi.mock("@/app/tickets/actions", () => ({ updateTicketStatus: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

beforeEach(() => {
  vi.mocked(updateTicketStatus).mockReset().mockResolvedValue({ ok: true });
});
afterEach(cleanup);

const option = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const pressed = (name: string) => option(name).getAttribute("aria-pressed");
const pick = (name: string) => act(async () => void fireEvent.click(option(name)));

describe("StatusControl", () => {
  it("offers the four statuses in order, with the current one pressed", () => {
    render(<StatusControl ticketId="t1" status="in_progress" />);

    expect(screen.getByRole("group", { name: "Status" })).toBeTruthy();
    expect(screen.getAllByRole("button").map((b) => [b.textContent, b.getAttribute("aria-pressed")])).toEqual([
      ["New", "false"],
      ["In progress", "true"],
      ["Waiting on customer", "false"],
      ["Resolved", "false"],
    ]);
  });

  it("saves the chosen status, showing it at once and ignoring other choices meanwhile", async () => {
    let finish!: (result: StatusResult) => void;
    vi.mocked(updateTicketStatus).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<StatusControl ticketId="t1" status="new" />);

    await pick("Resolved");

    expect(updateTicketStatus).toHaveBeenCalledWith("t1", "resolved");
    expect(pressed("Resolved")).toBe("true");
    // aria-disabled, not disabled: a disabled button would drop the keyboard focus.
    expect(screen.getAllByRole<HTMLButtonElement>("button").every((b) => b.ariaDisabled === "true")).toBe(true);
    expect(option("Resolved").disabled).toBe(false);
    await pick("New");
    expect(updateTicketStatus).toHaveBeenCalledTimes(1);
    await act(async () => finish({ ok: true }));
    expect(option("Resolved").ariaDisabled).toBe("false");
  });

  it("does nothing when the current status is chosen", async () => {
    render(<StatusControl ticketId="t1" status="new" />);

    await pick("New");

    expect(updateTicketStatus).not.toHaveBeenCalled();
  });

  it("goes back to the saved status and shows the error when saving fails", async () => {
    vi.mocked(updateTicketStatus).mockResolvedValue({ ok: false, error: "The status could not be saved." });
    render(<StatusControl ticketId="t1" status="new" />);

    await pick("Resolved");

    expect(screen.getByRole("alert").textContent).toBe("The status could not be saved.");
    expect(pressed("New")).toBe("true");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("says the ticket is no longer assigned and offers the way back", async () => {
    const error = "This ticket is no longer assigned to you.";
    vi.mocked(updateTicketStatus).mockResolvedValue({ ok: false, error, unassigned: true });
    render(<StatusControl ticketId="t1" status="new" />);

    await pick("Resolved");

    expect(screen.getByRole("alert").textContent).toContain(error);
    expect(screen.getByRole("link", { name: "Back to your tickets" }).getAttribute("href")).toBe("/");
  });
});
