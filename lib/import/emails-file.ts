import { z } from "zod";

export type EmailRecord = {
  id: string;
  received_at: string;
  from_name: string;
  from_email: string;
  subject: string;
  body: string;
};
export type InvalidRecord = { index: number; id: string | null; reason: string };
export class EmailsFileError extends Error {}

// Unknown keys are dropped, so a category in the file is never read. Email fields are stored unchanged.
const recordSchema = z.object({
  id: z.string().trim().min(1),
  received_at: z.iso.datetime({ offset: true }),
  from_name: z.string().min(1),
  from_email: z.email(),
  subject: z.string().min(1),
  body: z.string().min(1),
});

function rawId(item: unknown): string | null {
  if (typeof item !== "object" || item === null || !("id" in item)) return null;
  return typeof item.id === "string" ? item.id : null;
}

export function parseEmailsFile(raw: unknown): { valid: EmailRecord[]; invalid: InvalidRecord[] } {
  if (!Array.isArray(raw)) {
    throw new EmailsFileError("The emails file must be a JSON array");
  }

  const valid: EmailRecord[] = [];
  const invalid: InvalidRecord[] = [];
  const seen = new Set<string>();

  raw.forEach((item: unknown, index) => {
    const result = recordSchema.safeParse(item);
    if (!result.success) {
      const [issue] = result.error.issues;
      invalid.push({ index, id: rawId(item), reason: `${issue.path.join(".") || "record"}: ${issue.message}` });
    } else if (seen.has(result.data.id)) {
      invalid.push({ index, id: result.data.id, reason: "Duplicate id" });
    } else {
      seen.add(result.data.id);
      valid.push(result.data);
    }
  });

  return { valid, invalid };
}
