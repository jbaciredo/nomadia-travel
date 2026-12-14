"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isTicketStatus } from "@/lib/tickets/status";

export type StatusResult = { ok: true } | { ok: false; error: string; unassigned?: true };

const failed = (error: string): StatusResult => ({ ok: false, error });

/**
 * The only write path for a ticket's status. It runs with the user's session: RLS and the tickets_guard_update
 * trigger decide whether the change is allowed, and the database records it in ticket_events.
 */
export async function updateTicketStatus(ticketId: string, status: string): Promise<StatusResult> {
  if (!(await getCurrentProfile())) return failed("Your session has ended. Sign in again.");
  if (!z.uuid().safeParse(ticketId).success || !isTicketStatus(status)) return failed("Invalid request.");

  const supabase = await createClient();
  const { data, error } = await supabase.from("tickets").update({ status }).eq("id", ticketId).select("id");
  if (!error && data.length === 0) {
    // No refresh: it would turn the ticket page into "not found" and hide this message. The board reloads itself.
    return { ok: false, error: "This ticket is no longer assigned to you.", unassigned: true };
  }
  // Re-render with the server's data, whether the change was saved or not.
  refresh();

  if (error) {
    console.error("Status update failed:", error.code);
    return failed("The status could not be saved.");
  }
  return { ok: true };
}
