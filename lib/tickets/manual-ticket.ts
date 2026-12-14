import { z } from "zod";

export type ManualTicketField = "fromName" | "fromEmail" | "subject" | "body";
export type ManualTicketInput = Record<ManualTicketField, string>;

export const MANUAL_LIMITS = { fromName: 200, subject: 300, body: 10_000 } as const;

const required = (empty: string, max: number) =>
  z
    .string()
    .min(1, { error: empty, abort: true })
    .max(max, { error: `Use ${max.toLocaleString("en-US")} characters or fewer.` });

const manualTicketSchema = z.object({
  fromName: required("Enter the sender's name.", MANUAL_LIMITS.fromName),
  fromEmail: z.email({ error: "Enter a valid email address." }),
  subject: required("Enter a subject.", MANUAL_LIMITS.subject),
  body: required("Enter the message.", MANUAL_LIMITS.body),
});

// Browsers submit textarea line breaks as CRLF, but count each as one character against maxLength.
const trimmed = (value: unknown) => (typeof value === "string" ? value.replaceAll("\r\n", "\n").trim() : "");

export function parseManualTicket(
  input: Record<ManualTicketField, unknown>,
):
  | { ok: true; value: ManualTicketInput }
  | { ok: false; fieldErrors: Partial<Record<ManualTicketField, string>> } {
  const result = manualTicketSchema.safeParse({
    fromName: trimmed(input.fromName),
    fromEmail: trimmed(input.fromEmail),
    subject: trimmed(input.subject),
    body: trimmed(input.body),
  });
  if (result.success) return { ok: true, value: result.data };

  const fieldErrors: Partial<Record<ManualTicketField, string>> = {};
  for (const issue of result.error.issues) {
    fieldErrors[issue.path[0] as ManualTicketField] ??= issue.message;
  }
  return { ok: false, fieldErrors };
}
