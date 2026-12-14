import type { SupabaseClient } from "@supabase/supabase-js";

import type { StoredState } from "@/lib/classification/outcome";
import type { Database } from "@/lib/database.types";
import { parseEmailsFile, type EmailRecord, type InvalidRecord } from "@/lib/import/emails-file";
import { planImport, type ExistingTicket } from "@/lib/import/import-plan";

type Db = SupabaseClient<Database>;
type Pending = { ticketId: string; externalId: string };

export const IMPORT_CONCURRENCY = 4;

export type ImportSummary = {
  read: number;
  invalid: InvalidRecord[];
  inserted: number;
  alreadyPresent: number;
  classified: string[];
  lowConfidence: string[];
  failed: string[];
};

async function findExisting(db: Db, emails: EmailRecord[]): Promise<ExistingTicket[]> {
  const { data, error } = await db
    .from("tickets")
    .select("id, external_id, classification_state")
    .in("external_id", emails.map((email) => email.id));
  if (error) throw new Error("Could not read the existing tickets", { cause: error });
  // Filtering by external_id excludes the rows where it is null.
  return data as ExistingTicket[];
}

async function insertTickets(db: Db, emails: EmailRecord[]): Promise<Pending[]> {
  if (emails.length === 0) return [];

  const rows = emails.map(({ id, from_name, from_email, subject, body, received_at }) => ({
    external_id: id,
    source: "email" as const,
    from_name,
    from_email,
    subject,
    body,
    received_at,
  }));
  // A ticket inserted meanwhile by another run is skipped, not duplicated.
  const { data, error } = await db
    .from("tickets")
    .upsert(rows, { onConflict: "external_id", ignoreDuplicates: true })
    .select("id, external_id");
  if (error) throw new Error("Could not insert the tickets", { cause: error });
  return data.map((row) => ({ ticketId: row.id, externalId: row.external_id as string }));
}

async function classifyAll(
  pending: Pending[],
  classify: (ticketId: string) => Promise<StoredState>,
  concurrency: number,
): Promise<(StoredState | "error")[]> {
  const states: (StoredState | "error")[] = new Array(pending.length);
  let next = 0;

  async function worker() {
    while (next < pending.length) {
      const index = next++;
      try {
        states[index] = await classify(pending[index].ticketId);
      } catch {
        states[index] = "error";
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, worker));
  return states;
}

export async function runImport(
  deps: { db: Db; classify: (ticketId: string) => Promise<StoredState>; concurrency?: number },
  raw: unknown,
): Promise<ImportSummary> {
  const { db, classify, concurrency = IMPORT_CONCURRENCY } = deps;
  const { valid, invalid } = parseEmailsFile(raw);

  const plan = planImport(valid, valid.length > 0 ? await findExisting(db, valid) : []);
  const inserted = await insertTickets(db, plan.toInsert);
  const pending = [...inserted, ...plan.toRetry];
  const states = await classifyAll(pending, classify, concurrency);

  // "not_pending" tickets were handled by someone else and appear in no list.
  const idsWith = (...wanted: (StoredState | "error")[]) =>
    pending.filter((_item, index) => wanted.includes(states[index])).map((item) => item.externalId);

  return {
    read: valid.length + invalid.length,
    invalid,
    inserted: inserted.length,
    alreadyPresent: plan.toRetry.length + plan.skipped.length,
    classified: idsWith("classified"),
    lowConfidence: idsWith("low_confidence"),
    failed: idsWith("unclassified", "error"),
  };
}

export function formatSummary(summary: ImportSummary): string {
  const lines = [
    `Read ${summary.read} emails (${summary.invalid.length} invalid)`,
    `Inserted ${summary.inserted}, already present ${summary.alreadyPresent}`,
    `Classified ${summary.classified.length}, low confidence ${summary.lowConfidence.length}, failed ${summary.failed.length}`,
    ...summary.invalid.map(({ index, id, reason }) => `Invalid: ${index}/${id ?? "no id"}: ${reason}`),
  ];
  if (summary.failed.length > 0) lines.push(`Failed: ${summary.failed.join(", ")}`);
  return lines.join("\n");
}

export function importExitCode(summary: ImportSummary): 0 | 1 {
  return summary.failed.length > 0 ? 1 : 0;
}
