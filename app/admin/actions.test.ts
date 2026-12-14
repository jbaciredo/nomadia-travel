import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createManualTicket, retryClassification, type ManualTicketState } from "@/app/admin/actions";
import { classifyTicketById } from "@/lib/classification/service";
import { getCurrentProfile, type CurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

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
function sessionClient(result: { data: unknown; error: unknown }) {
  insert.mockReturnValue({ select: () => ({ single: async () => result }) });
  vi.mocked(createClient).mockResolvedValue({ from: () => ({ insert }) } as unknown as Awaited<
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
  });
});

describe("retryClassification", () => {
  it.each(["classified", "low_confidence", "unclassified"] as const)("returns the %s state", async (state) => {
    vi.mocked(classifyTicketById).mockResolvedValue(state);

    await expect(retryClassification(TICKET_ID)).resolves.toEqual({ ok: true, state });
    expect(classifyTicketById).toHaveBeenCalledWith(TICKET_ID);
  });

  it("says when the ticket is already classified", async () => {
    vi.mocked(classifyTicketById).mockResolvedValue("not_pending");

    await expect(retryClassification(TICKET_ID)).resolves.toEqual({
      ok: false,
      error: "This ticket is already classified.",
    });
  });

  it("rejects an id that is not a UUID", async () => {
    await expect(retryClassification("1 or 1=1")).resolves.toEqual({ ok: false, error: "Invalid ticket id." });
    expect(classifyTicketById).not.toHaveBeenCalled();
  });

  it.each([
    ["Ticket not found", "Ticket not found."],
    ["connection to db.internal failed", "The classification could not be saved."],
  ])("does not leak the error %j", async (thrown, shown) => {
    vi.mocked(classifyTicketById).mockRejectedValue(new Error(thrown));

    await expect(retryClassification(TICKET_ID)).resolves.toEqual({ ok: false, error: shown });
    expect(console.error).toHaveBeenCalled();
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
    });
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
  });

  it("keeps the ticket as unclassified when the classification throws", async () => {
    vi.mocked(classifyTicketById).mockRejectedValue(new Error("ANTHROPIC_API_KEY is not set"));

    await expect(createManualTicket(idle, form(fields))).resolves.toEqual({
      status: "created",
      ticketId: TICKET_ID,
      classification: "unclassified",
    });
  });

  it("returns a generic message when the insert fails", async () => {
    sessionClient({ data: null, error: { message: "permission denied for table tickets" } });

    await expect(createManualTicket(idle, form(fields))).resolves.toEqual({
      status: "error",
      error: "The ticket could not be created.",
    });
    expect(classifyTicketById).not.toHaveBeenCalled();
  });
});
