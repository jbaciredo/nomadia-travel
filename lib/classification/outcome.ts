import { APICallError, NoObjectGeneratedError, RetryError } from "ai";

export type CategoryDefinition = { slug: string; name: string; description: string };
export type EmailText = { subject: string; body: string };
export type ClassificationAnswer = { category: string; confidence: number; reason: string };
export type ClassificationOutcome =
  | { kind: "classified" | "low_confidence"; category: string; confidence: number; reason: string }
  | { kind: "failed"; error: string };
export type StoredState = "classified" | "low_confidence" | "unclassified" | "not_pending";

export function decideOutcome(answer: ClassificationAnswer, minConfidence: number): ClassificationOutcome {
  // The database stores 3 decimals: decide on the same number that gets stored.
  const confidence = Math.round(answer.confidence * 1000) / 1000;
  return {
    kind: confidence >= minConfidence ? "classified" : "low_confidence",
    category: answer.category,
    confidence,
    reason: answer.reason.trim(),
  };
}

/** A short description safe to store. Never includes the error's message: it may echo the email or a key. */
export function describeFailure(error: unknown): string {
  // Once the retries are used up the SDK wraps the errors: describe the last one.
  if (RetryError.isInstance(error)) {
    return describeFailure(error.lastError);
  }
  if (NoObjectGeneratedError.isInstance(error)) {
    return "The model answer did not match the schema.";
  }
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return "The model call timed out.";
  }
  if (APICallError.isInstance(error)) {
    return `The model API returned an error (status ${error.statusCode ?? "unknown"}).`;
  }
  return "The model call failed.";
}
