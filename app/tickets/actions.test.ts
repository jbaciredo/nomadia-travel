import { refresh } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { updateTicketStatus } from "@/app/tickets/actions";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentProfile: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const id = "3f1c2a9e-6d4b-4a57-9c1e-2b8f0d5a7c31";
const profile = { id: "owner-1", email: "owner@nomadia.example", fullName: "Test Owner", role: "owner" as const };

type Result = { data: { id: string }[] | null; error: { code: string; message: string } | null };

function useDatabase(result: Result) {
  const select = vi.fn().mockResolvedValue(result);
  const eq = vi.fn(() => ({ select }));
  const update = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ update }));
  // The fake only implements the update chain the action makes.
  vi.mocked(createClient).mockResolvedValue({ from } as unknown as Awaited<ReturnType<typeof createClient>>);
  return { from, update, eq, select };
}

describe("updateTicketStatus", () => {
  beforeEach(() => {
    vi.mocked(createClient).mockReset();
    vi.mocked(refresh).mockReset();
    vi.mocked(getCurrentProfile).mockReset().mockResolvedValue(profile);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects a caller without a session, without querying", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue(null);

    await expect(updateTicketStatus(id, "resolved")).resolves.toEqual({
      ok: false,
      error: "Your session has ended. Sign in again.",
    });
    expect(createClient).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it.each([
    ["a malformed id", "123", "resolved"],
    ["an unknown status", id, "closed"],
    ["a missing status", id, undefined as unknown as string],
  ])("rejects %s without querying", async (_case, ticketId, status) => {
    await expect(updateTicketStatus(ticketId, status)).resolves.toEqual({ ok: false, error: "Invalid request." });
    expect(createClient).not.toHaveBeenCalled();
  });

  it("updates only the status of the ticket with the user's session", async () => {
    const db = useDatabase({ data: [{ id }], error: null });

    await expect(updateTicketStatus(id, "resolved")).resolves.toEqual({ ok: true });
    expect(db.from).toHaveBeenCalledWith("tickets");
    expect(db.update).toHaveBeenCalledWith({ status: "resolved" });
    expect(db.eq).toHaveBeenCalledWith("id", id);
    expect(db.select).toHaveBeenCalledWith("id");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("reports a ticket that is no longer the caller's, leaving the refresh to the caller", async () => {
    useDatabase({ data: [], error: null });

    await expect(updateTicketStatus(id, "resolved")).resolves.toEqual({
      ok: false,
      error: "This ticket is no longer assigned to you.",
      unassigned: true,
    });
    // Refreshing here would turn the ticket page into "not found" and hide the message.
    expect(refresh).not.toHaveBeenCalled();
  });

  it("hides the database error and logs only its code", async () => {
    useDatabase({ data: null, error: { code: "42501", message: "Owners can only change the status" } });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(updateTicketStatus(id, "resolved")).resolves.toEqual({
      ok: false,
      error: "The status could not be saved.",
    });
    expect(log).toHaveBeenCalledWith("Status update failed:", "42501");
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
