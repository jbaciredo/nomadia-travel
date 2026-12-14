import { refresh } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createManualTicket, retryClassification, type ManualTicketState } from "@/app/admin/actions";
import { classifyTicketById } from "@/lib/classification/service";
import { getCurrentProfile, type CurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentProfile: vi.fn() }));
vi.mock("@/lib/classification/service", () => ({ classifyTicketById: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const TICKET_ID = "7f1c2a9e-4b3d-4c8a-9f21-0a1b2c3d4e5f";
const admin: CurrentProfile = { id: "u1", email: "admin@nomadia.example", fullName: "Admin", role: "admin" };
const owner: CurrentProfile = { id: "u2", email: "irene.salas@nomadia.example", fullName: "Irene Salas", role: "owner" };
const idle: ManualTicketState = { status: "idle" };
const fields = {
  fromName: "Ana Prueba",
  fromEmail: "ana@agencia.example",
  subject: "Factura sin recibir",
  body: "No hemos recibido la factura de la reserva NMD-00001.",
};

const form = (values: Record<string, string>) => {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
};

const insert = vi.fn();
const readCategory = vi.fn();
function sessionClient(
  result: { data: unknown; error: unknown },
  category: { data: unknown; error: unknown } = { data: { category_slug: "billing" }, error: null },
) {
  insert.mockReturnValue({ select: () => ({ single: async () => result }) });
  readCategory.mockResolvedValue(category);
  const select = (columns: string) => ({
    eq: (column: string, value: string) => ({ maybeSingle: () => readCategory(columns, column, value) }),
  });
  vi.mocked(createClient).mockResolvedValue({ from: () => ({ insert, select }) } as unknown as Awaited<
    ReturnType<typeof createClient>
  >);
}

beforeEach(() => {
  vi.mocked(getCurrentProfile).mockResolvedValue(admin);
  sessionClient({ data: { id: TICKET_ID }, error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe.each([
  ["an owner", owner],
  ["an anonymous caller", null],
])("%s", (_label, profile) => {
  it("is rejected without touching the database or the model", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue(profile);

    await expect(retryClassification(TICKET_ID)).resolves.toEqual({ ok: false, error: "Only the admin can do this." });
    await expect(createManualTicket(idle, form(fields))).resolves.toEqual({
      status: "error",
      error: "Only the admin can do this.",
    });
    expect(createClient).not.toHaveBeenCalled();
    expect(classifyTicketById).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("retryClassification", () => {
  it("returns the category the ticket was routed to and refreshes", async () => {
    vi.mocked(classifyTicketById).mockResolvedValue("classified");

    await expect(retryClassification(TICKET_ID)).resolves.toEqual({
      ok: true,
      state: "classified",
      categorySlug: "billing",
    });
    expect(classifyTicketById).toHaveBeenCalledWith(TICKET_ID);
    expect(readCategory).toHaveBeenCalledWith("category_slug", "id", TICKET_ID);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it.each(["low_confidence", "unclassified"] as const)("returns the %s state without a category", async (state) => {
    vi.mocked(classifyTicketById).mockResolvedValue(state);

    await expect(retryClassification(TICKET_ID)).resolves.toEqual({ ok: true, state, categorySlug: null });
    expect(readCategory).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("still succeeds when the category cannot be read", async () => {
    sessionClient({ data: null, error: null }, { data: null, error: { message: "timeout" } });
    vi.mocked(classifyTicketById).mockResolvedValue("classified");

    await expect(retryClassification(TICKET_ID)).resolves.toEqual({
      ok: true,
      state: "classified",
      categorySlug: null,
    });
  });

  it("says when the ticket is already classified", async () => {
    vi.mocked(classifyTicketById).mockResolvedValue("not_pending");

    await expect(retryClassification(TICKET_ID)).resolves.toEqual({
      ok: false,
      error: "This ticket is already classified.",
    });
    // The page is stale: it still offers the retry.
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("rejects an id that is not a UUID", async () => {
    await expect(retryClassification("1 or 1=1")).resolves.toEqual({ ok: false, error: "Invalid ticket id." });
    expect(classifyTicketById).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it.each([
    ["Ticket not found", "Ticket not found."],
    ["connection to db.internal failed", "The classification could not be saved."],
  ])("does not leak the error %j", async (thrown, shown) => {
    vi.mocked(classifyTicketById).mockRejectedValue(new Error(thrown));

    await expect(retryClassification(TICKET_ID)).resolves.toEqual({ ok: false, error: shown });
    expect(console.error).toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe("createManualTicket", () => {
  it("inserts the trimmed email as a manual ticket and classifies it", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-14T10:00:00.000Z"));
    vi.mocked(classifyTicketById).mockResolvedValue("classified");

    await expect(createManualTicket(idle, form({ ...fields, subject: `  ${fields.subject}  ` }))).resolves.toEqual({
      status: "created",
      ticketId: TICKET_ID,
      classification: "classified",
      categorySlug: "billing",
    });
    expect(readCategory).toHaveBeenCalledWith("category_slug", "id", TICKET_ID);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalledWith({
      source: "manual",
      from_name: fields.fromName,
      from_email: fields.fromEmail,
      subject: fields.subject,
      body: fields.body,
      received_at: "2026-12-14T10:00:00.000Z",
    });
    expect(classifyTicketById).toHaveBeenCalledWith(TICKET_ID);
  });

  it("returns field errors without inserting or calling the model", async () => {
    const values = { ...fields, subject: "", fromEmail: "not-an-email" };

    await expect(createManualTicket(idle, form(values))).resolves.toEqual({
      status: "invalid",
      fieldErrors: { subject: "Enter a subject.", fromEmail: "Enter a valid email address." },
      values,
    });
    expect(insert).not.toHaveBeenCalled();
    expect(classifyTicketById).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("keeps the ticket as unclassified when the classification throws", async () => {
    vi.mocked(classifyTicketById).mockRejectedValue(new Error("ANTHROPIC_API_KEY is not set"));

    await expect(createManualTicket(idle, form(fields))).resolves.toEqual({
      status: "created",
      ticketId: TICKET_ID,
      classification: "unclassified",
      categorySlug: null,
    });
    // The ticket exists, so the list has to show it.
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("returns a generic message when the insert fails", async () => {
    sessionClient({ data: null, error: { message: "permission denied for table tickets" } });

    await expect(createManualTicket(idle, form(fields))).resolves.toEqual({
      status: "error",
      error: "The ticket could not be created.",
      values: fields,
    });
    expect(classifyTicketById).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
});
