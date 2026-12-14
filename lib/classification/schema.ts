import { z } from "zod";

export const REASON_MAX_LENGTH = 300;

/** The structured answer the model must return. The allowed categories come from the database. */
export function classificationSchema(slugs: readonly string[]) {
  const [first, ...rest] = slugs;
  if (first === undefined) {
    throw new Error("No categories to classify into");
  }

  return z.object({
    category: z.enum([first, ...rest]),
    confidence: z.number().min(0).max(1),
    reason: z.string().trim().min(1).max(REASON_MAX_LENGTH),
  });
}
