import { refresh } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { updateTicketCategory, updateTicketStatus } from "@/app/tickets/actions";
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

describe("updateTicketCategory", () => {
  const admin = { ...profile, id: "admin-1", role: "admin" as const };

  type Read = { data: unknown; error: { code: string; message: string } | null };

  function useTickets({
    category = { data: { slug: "bookings" }, error: null },
    current = { data: { category_slug: "tech_support" }, error: null },
    updated = { data: [{ id }], error: null },
  }: { category?: Read; current?: Read; updated?: Read } = {}) {
    const calls: unknown[][] = [];
    const from = (table: string) => ({
      select: (columns: string) => ({
        eq: (column: string, value: string) => ({
          maybeSingle: async () => {
            calls.push([table, "select", columns, column, value]);
            return table === "categories" ? category : current;
          },
        }),
      }),
      update: (values: unknown) => ({
        eq: (column: string, value: string) => ({
          select: async (columns: string) => {
            calls.push([table, "update", values, column, value, columns]);
            return updated;
          },
        }),
      }),
    });
    // The fake only implements the chains the action makes.
    vi.mocked(createClient).mockResolvedValue({ from } as unknown as Awaited<ReturnType<typeof createClient>>);
    return { calls, updates: () => calls.filter(([, method]) => method === "update") };
  }

  const failure: Read = { data: null, error: { code: "42501", message: "permission denied for table tickets" } };
  const notSaved = { ok: false, error: "The category could not be saved." };

  beforeEach(() => {
    vi.mocked(createClient).mockReset();
    vi.mocked(refresh).mockReset();
    vi.mocked(getCurrentProfile).mockReset().mockResolvedValue(admin);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["a caller without a session", null],
    ["an owner", profile],
  ])("refuses %s without querying", async (_case, caller) => {
    vi.mocked(getCurrentProfile).mockResolvedValue(caller);

    await expect(updateTicketCategory(id, "bookings")).resolves.toEqual({
      ok: false,
      error: "Only the admin can do this.",
    });
    expect(createClient).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it.each([
    ["a malformed id", "123", "bookings"],
    ["an empty slug", id, ""],
    ["a slug that is too long", id, "x".repeat(65)],
    ["a missing slug", id, undefined as unknown as string],
  ])("rejects %s without querying", async (_case, ticketId, slug) => {
    await expect(updateTicketCategory(ticketId, slug)).resolves.toEqual({ ok: false, error: "Invalid request." });
    expect(createClient).not.toHaveBeenCalled();
  });

  it("rejects a category that is not in the database, without updating", async () => {
    const db = useTickets({ category: { data: null, error: null } });

    await expect(updateTicketCategory(id, "legal")).resolves.toEqual({ ok: false, error: "Invalid request." });
    expect(db.calls).toContainEqual(["categories", "select", "slug", "slug", "legal"]);
    expect(db.updates()).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("reports a ticket that does not exist", async () => {
    const db = useTickets({ current: { data: null, error: null } });

    await expect(updateTicketCategory(id, "bookings")).resolves.toEqual({ ok: false, error: "Ticket not found." });
    expect(db.updates()).toEqual([]);
  });

  it("does nothing when the category is already the current one", async () => {
    const db = useTickets({ current: { data: { category_slug: "bookings" }, error: null } });

    await expect(updateTicketCategory(id, "bookings")).resolves.toEqual({ ok: true });
    expect(db.updates()).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it.each(["category", "current"] as const)("hides the database error when reading the %s fails", async (read) => {
    const db = useTickets({ [read]: failure });
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(updateTicketCategory(id, "bookings")).resolves.toEqual(notSaved);
    expect(db.updates()).toEqual([]);
  });

  it.each([null, "tech_support"])("updates only the category when it was %j", async (previous) => {
    const db = useTickets({ current: { data: { category_slug: previous }, error: null } });

    await expect(updateTicketCategory(id, "bookings")).resolves.toEqual({ ok: true });
    expect(db.calls).toContainEqual(["tickets", "select", "category_slug", "id", id]);
    expect(db.updates()).toEqual([["tickets", "update", { category_slug: "bookings" }, "id", id, "id"]]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["fails", failure, "42501"],
    ["changes no row", { data: [], error: null }, undefined],
  ])("reports an update that %s, logging only the code", async (_case, updated, code) => {
    useTickets({ updated });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(updateTicketCategory(id, "bookings")).resolves.toEqual(notSaved);
    expect(log).toHaveBeenCalledWith("Category update failed:", code);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
