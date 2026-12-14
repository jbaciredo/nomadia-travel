import type { SupabaseClient } from "@supabase/supabase-js";
import type { LanguageModel } from "ai";

import { classifyEmail } from "@/lib/classification/classifier";
import type { CategoryDefinition, StoredState } from "@/lib/classification/outcome";
import { storeOutcome } from "@/lib/classification/store";
import type { Database } from "@/lib/database.types";

type Db = SupabaseClient<Database>;

export async function loadCategories(db: Db): Promise<CategoryDefinition[]> {
  const { data, error } = await db.from("categories").select("slug, name, description").order("sort_order");
  if (error) throw new Error("Could not load the categories", { cause: error });
  return data;
}

/** Classifies one ticket if it is still unclassified; the model is not called otherwise. */
export async function classifyTicket(
  deps: { db: Db; model: LanguageModel; minConfidence: number; categories?: CategoryDefinition[] },
  ticketId: string,
): Promise<StoredState> {
  const { db, model, minConfidence } = deps;
  const { data: ticket, error } = await db
    .from("tickets")
    .select("subject, body, classification_state")
    .eq("id", ticketId)
    .maybeSingle();
  if (error) throw new Error("Could not load the ticket", { cause: error });
  if (!ticket) throw new Error("Ticket not found");
  if (ticket.classification_state !== "unclassified") return "not_pending";

  const outcome = await classifyEmail({
    model,
    categories: deps.categories ?? (await loadCategories(db)),
    email: { subject: ticket.subject, body: ticket.body },
    minConfidence,
  });
  return storeOutcome(db, ticketId, outcome);
}
