import { generateText, Output, type LanguageModel } from "ai";

import {
  decideOutcome,
  describeFailure,
  type CategoryDefinition,
  type ClassificationOutcome,
  type EmailText,
} from "@/lib/classification/outcome";
import { buildClassificationPrompt } from "@/lib/classification/prompt";
import { classificationSchema } from "@/lib/classification/schema";

export const MODEL_MAX_RETRIES = 2;
export const MODEL_TIMEOUT_MS = 30_000;
// Room for adaptive thinking on Claude 5 models plus the small object.
export const MODEL_MAX_OUTPUT_TOKENS = 2_000;
const OUTPUT_NAME = "ticket_classification";
const OUTPUT_DESCRIPTION = "The routing decision for one support email.";

/** One model call for one email. Never throws: any error becomes a "failed" outcome. */
export async function classifyEmail({
  model,
  categories,
  email,
  minConfidence,
}: {
  model: LanguageModel;
  categories: CategoryDefinition[];
  email: EmailText;
  minConfidence: number;
}): Promise<ClassificationOutcome> {
  try {
    const { instructions, prompt } = buildClassificationPrompt({ categories, email });
    // No temperature: Claude 5 models reject sampling parameters.
    const { output } = await generateText({
      model,
      instructions,
      prompt,
      output: Output.object({
        schema: classificationSchema(categories.map((category) => category.slug)),
        name: OUTPUT_NAME,
        description: OUTPUT_DESCRIPTION,
      }),
      maxRetries: MODEL_MAX_RETRIES,
      timeout: { totalMs: MODEL_TIMEOUT_MS },
      maxOutputTokens: MODEL_MAX_OUTPUT_TOKENS,
    });
    return decideOutcome(output, minConfidence);
  } catch (error) {
    return { kind: "failed", error: describeFailure(error) };
  }
}
