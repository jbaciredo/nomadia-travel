import { APICallError, NoObjectGeneratedError, RetryError } from "ai";
import { describe, expect, it } from "vitest";

import { decideOutcome, describeFailure } from "@/lib/classification/outcome";

const answer = { category: "billing", confidence: 0.93, reason: "  Duplicate charge.  " };

describe("decideOutcome", () => {
  it.each([
    [0.93, "classified", 0.93],
    [0.8, "classified", 0.8],
    [0.799, "low_confidence", 0.799],
    [0.7996, "classified", 0.8],
  ] as const)("confidence %f is %s", (confidence, kind, stored) => {
    expect(decideOutcome({ ...answer, confidence }, 0.8)).toEqual({
      kind,
      category: "billing",
      confidence: stored,
      reason: "Duplicate charge.",
    });
  });
});

describe("describeFailure", () => {
  const secret = "sk-test-secret and the email text";
  const named = (name: string) => Object.assign(new Error(secret), { name });
  const apiError = (statusCode?: number) =>
    new APICallError({ message: secret, url: "https://api.example", requestBodyValues: {}, statusCode });

  it.each([
    [
      "a schema violation",
      new NoObjectGeneratedError({
        message: secret,
        response: { id: "1", timestamp: new Date(0), modelId: "mock" },
        usage: {
          inputTokens: 1,
          inputTokenDetails: { noCacheTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 },
          outputTokens: 1,
          outputTokenDetails: { textTokens: 1, reasoningTokens: 0 },
          totalTokens: 2,
        },
        finishReason: "stop",
      }),
      "The model answer did not match the schema.",
    ],
    ["a timeout", named("TimeoutError"), "The model call timed out."],
    ["an abort", named("AbortError"), "The model call timed out."],
    ["an API error", apiError(529), "The model API returned an error (status 529)."],
    ["an API error without status", apiError(), "The model API returned an error (status unknown)."],
    [
      "an API error after all retries",
      new RetryError({ message: secret, reason: "maxRetriesExceeded", errors: [apiError(500), apiError(429)] }),
      "The model API returned an error (status 429).",
    ],
    ["any other error", new Error(secret), "The model call failed."],
    ["a non-error", secret, "The model call failed."],
  ])("describes %s without the error message", (_label, error, expected) => {
    expect(describeFailure(error)).toBe(expected);
  });
});
