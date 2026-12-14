import "server-only";

import type { LanguageModel } from "ai";

import { classifyTicket } from "@/lib/classification/classify-ticket";
import type { CategoryDefinition, StoredState } from "@/lib/classification/outcome";
import { createClassifierModel, getClassifierSettings } from "@/lib/classification/settings";
import { storeOutcome } from "@/lib/classification/store";
import { createAdminClient } from "@/lib/supabase/admin";

// Composition point: the only place that builds the real database client and model from the environment.
let db: ReturnType<typeof createAdminClient> | undefined;
let classifier: { model: LanguageModel; minConfidence: number } | undefined;

export function getClassifierDb() {
  db ??= createAdminClient();
  return db;
}

function getClassifier() {
  if (!classifier) {
    const { modelId, minConfidence } = getClassifierSettings();
    classifier = { model: createClassifierModel(modelId), minConfidence };
  }
  return classifier;
}

export async function classifyTicketById(ticketId: string, categories?: CategoryDefinition[]): Promise<StoredState> {
  const db = getClassifierDb();
  let configured: ReturnType<typeof getClassifier>;
  try {
    configured = getClassifier();
  } catch (error) {
    // The ticket must still say why it stayed unclassified; the detail (a variable name) goes to the server log.
    console.error("The classifier is not configured:", error);
    return storeOutcome(db, ticketId, { kind: "failed", error: "The classifier is not configured." });
  }
  return classifyTicket({ db, ...configured, categories }, ticketId);
}
