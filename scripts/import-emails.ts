/**
 * Imports docs/emails.json as tickets and classifies them. Safe to re-run: existing emails are not inserted again and
 * only tickets still unclassified are sent to the model. Exits 1 when it could not run or an email stayed
 * unclassified.
 *
 * Usage: npm run import:emails   (after db:push and seed:users; reads .env.local)
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { loadCategories } from "../lib/classification/classify-ticket";
import { classifyTicketById, getClassifierDb } from "../lib/classification/service";
import { createClassifierModel, getClassifierSettings } from "../lib/classification/settings";
import { formatSummary, importExitCode, runImport } from "../lib/import/run-import";

const EMAILS_FILE = join(process.cwd(), "docs", "emails.json");

async function main(): Promise<void> {
  // Fail before writing anything when the model cannot be configured.
  createClassifierModel(getClassifierSettings().modelId);
  const db = getClassifierDb();
  const raw: unknown = JSON.parse(await readFile(EMAILS_FILE, "utf8"));
  const categories = await loadCategories(db);

  const classify = async (ticketId: string) => {
    try {
      return await classifyTicketById(ticketId, categories);
    } catch (error) {
      console.error(`Ticket ${ticketId}:`, error instanceof Error ? error.message : error);
      throw error;
    }
  };

  const summary = await runImport({ db, classify }, raw);
  console.log(formatSummary(summary));
  process.exitCode = importExitCode(summary);
}

main().catch((error: unknown) => {
  console.error("Import aborted:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
