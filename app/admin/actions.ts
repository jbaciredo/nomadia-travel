"use server";

import "server-only";

import { z } from "zod";

import { getCurrentProfile } from "@/lib/auth";
import { classifyTicketById } from "@/lib/classification/service";
import { createClient } from "@/lib/supabase/server";
import { parseManualTicket, type ManualTicketField, type ManualTicketInput } from "@/lib/tickets/manual-ticket";

type Classification = "classified" | "low_confidence" | "unclassified";

export type RetryResult = { ok: true; state: Classification } | { ok: false; error: string };
export type ManualTicketState =
  | { status: "idle" }
  | { status: "invalid"; fieldErrors: Partial<Record<ManualTicketField, string>>; values: ManualTicketInput }
  | { status: "created"; ticketId: string; classification: Classification }
  | { status: "error"; error: string };

const ADMIN_ONLY = "Only the admin can do this.";

// Server actions are public endpoints: the role is checked here, not only where the button is rendered.
async function isAdmin(): Promise<boolean> {
  return (await getCurrentProfile())?.role === "admin";
}

export async function retryClassification(ticketId: string): Promise<RetryResult> {
  if (!(await isAdmin())) return { ok: false, error: ADMIN_ONLY };
  if (!z.uuid().safeParse(ticketId).success) return { ok: false, error: "Invalid ticket id." };

  try {
    const state = await classifyTicketById(ticketId);
    if (state === "not_pending") return { ok: false, error: "This ticket is already classified." };
    return { ok: true, state };
  } catch (error) {
    console.error("Retry failed:", error);
    const notFound = error instanceof Error && error.message === "Ticket not found";
    return { ok: false, error: notFound ? "Ticket not found." : "The classification could not be saved." };
  }
}

export async function createManualTicket(_prev: ManualTicketState, formData: FormData): Promise<ManualTicketState> {
  if (!(await isAdmin())) return { status: "error", error: ADMIN_ONLY };

  const input = {
    fromName: String(formData.get("fromName") ?? ""),
    fromEmail: String(formData.get("fromEmail") ?? ""),
    subject: String(formData.get("subject") ?? ""),
    body: String(formData.get("body") ?? ""),
  };
  const parsed = parseManualTicket(input);
  if (!parsed.ok) return { status: "invalid", fieldErrors: parsed.fieldErrors, values: input };

  // Inserted with the admin's own session, so row-level security applies.
  const { fromName, fromEmail, subject, body } = parsed.value;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .insert({
      source: "manual",
      from_name: fromName,
      from_email: fromEmail,
      subject,
      body,
      received_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) {
    console.error("Manual ticket insert failed:", error.message);
    return { status: "error", error: "The ticket could not be created." };
  }

  let classification: Classification = "unclassified";
  try {
    const state = await classifyTicketById(data.id);
    // "not_pending" means another writer classified the new ticket first, which cannot be told apart here.
    if (state !== "not_pending") classification = state;
  } catch (classifyError) {
    console.error("Classification of a manual ticket failed:", classifyError);
  }
  return { status: "created", ticketId: data.id, classification };
}
