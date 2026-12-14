import type { SupabaseClient } from "@supabase/supabase-js";

import type { ClassificationOutcome, StoredState } from "@/lib/classification/outcome";
import type { Database } from "@/lib/database.types";

type Db = SupabaseClient<Database>;

const STORE_ERROR = "Could not store the classification";

/**
 * Writes an outcome on a ticket that is still unclassified; "not_pending" means another writer got there first.
 * Needs the service-role client.
 */
export async function storeOutcome(db: Db, ticketId: string, outcome: ClassificationOutcome): Promise<StoredState> {
  if (outcome.kind === "failed") {
    const { data, error } = await db
      .from("tickets")
      .update({ classification_error: outcome.error })
      .eq("id", ticketId)
      .eq("classification_state", "unclassified")
      .select("id");
    if (error) throw new Error(STORE_ERROR, { cause: error });
    return data.length === 0 ? "not_pending" : "unclassified";
  }

  const { data, error } = await db.rpc("record_classification", {
    p_ticket_id: ticketId,
    p_state: outcome.kind,
    p_model_category: outcome.category,
    p_confidence: outcome.confidence,
    p_reason: outcome.reason,
  });
  if (error) throw new Error(STORE_ERROR, { cause: error });
  // The function returns null when the ticket was not updated, which the generated types do not express.
  return (data as typeof data | null) === null ? "not_pending" : outcome.kind;
}
