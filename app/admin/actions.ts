"use server";

import "server-only";

import { refresh } from "next/cache";
import { z } from "zod";

import { getCurrentProfile } from "@/lib/auth";
import { classifyTicketById } from "@/lib/classification/service";
import { createClient } from "@/lib/supabase/server";
import { parseManualTicket, type ManualTicketField, type ManualTicketInput } from "@/lib/tickets/manual-ticket";

type Classification = "classified" | "low_confidence" | "unclassified";

export type RetryResult =
  /** `categorySlug` is set only when the ticket was routed. */
  { ok: true; state: Classification; categorySlug: string | null } | { ok: false; error: string };
export type ManualTicketState =
  | { status: "idle" }
  | { status: "invalid"; fieldErrors: Partial<Record<ManualTicketField, string>>; values: ManualTicketInput }
  | { status: "created"; ticketId: string; classification: Classification; categorySlug: string | null }
  /** `values` gives the typed text back to the form. */
  | { status: "error"; error: string; values?: ManualTicketInput };

const ADMIN_ONLY = "Only the admin can do this.";

// Server actions are public endpoints: the role is checked here, not only where the button is rendered.
async function isAdmin(): Promise<boolean> {
  return (await getCurrentProfile())?.role === "admin";
}

/** The category a classification just chose, to name it in the outcome. A failed read only loses the name. */
async function routedCategory(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ticketId: string,
  state: Classification,
): Promise<string | null> {
  if (state !== "classified") return null;
  const { data, error } = await supabase.from("tickets").select("category_slug").eq("id", ticketId).maybeSingle();
  return error ? null : (data?.category_slug ?? null);
}

export async function retryClassification(ticketId: string): Promise<RetryResult> {
  if (!(await isAdmin())) return { ok: false, error: ADMIN_ONLY };
  if (!z.uuid().safeParse(ticketId).success) return { ok: false, error: "Invalid ticket id." };

  let state: Awaited<ReturnType<typeof classifyTicketById>>;
  try {
    state = await classifyTicketById(ticketId);
  } catch (error) {
    console.error("Retry failed:", error);
    refresh();
    const notFound = error instanceof Error && error.message === "Ticket not found";
    return { ok: false, error: notFound ? "Ticket not found." : "The classification could not be saved." };
  }
  // Re-render with the server's data: even "not_pending" means the page was out of date.
  refresh();
  if (state === "not_pending") return { ok: false, error: "This ticket is already classified." };
  return { ok: true, state, categorySlug: await routedCategory(await createClient(), ticketId, state) };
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
    return { status: "error", error: "The ticket could not be created.", values: input };
  }

  let classification: Classification = "unclassified";
  try {
    const state = await classifyTicketById(data.id);
    // "not_pending" means another writer classified the new ticket first, which cannot be told apart here.
    if (state !== "not_pending") classification = state;
  } catch (classifyError) {
    console.error("Classification of a manual ticket failed:", classifyError);
  }
  refresh();
  const categorySlug = await routedCategory(supabase, data.id, classification);
  return { status: "created", ticketId: data.id, classification, categorySlug };
}
