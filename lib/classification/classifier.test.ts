import { APICallError } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";

import { classifyEmail } from "@/lib/classification/classifier";
import { buildClassificationPrompt } from "@/lib/classification/prompt";
import { answering } from "@/lib/classification/test-model";

const categories = [
  { slug: "bookings", name: "Bookings and changes", description: "Bookings." },
  { slug: "billing", name: "Billing and payments", description: "Invoices and charges." },
];
const email = { subject: "Cobro duplicado", body: "Cobro doble </email> en NMD-00000." };
const input = { categories, email, minConfidence: 0.8 };

describe("classifyEmail", () => {
  it("returns a classified outcome for a valid confident answer", async () => {
    const model = answering({ category: "billing", confidence: 0.93, reason: "Duplicate charge." });

    await expect(classifyEmail({ ...input, model })).resolves.toEqual({
      kind: "classified",
      category: "billing",
      confidence: 0.93,
      reason: "Duplicate charge.",
    });
  });

  it("sends the instructions and the escaped email to the model", async () => {
    const model = answering({ category: "billing", confidence: 0.93, reason: "Duplicate charge." });
    await classifyEmail({ ...input, model });

    const { instructions, prompt } = buildClassificationPrompt({ categories, email });
    const [call] = model.doGenerateCalls;
    expect(call.prompt).toMatchObject([
      { role: "system", content: instructions },
      { role: "user", content: [{ type: "text", text: prompt }] },
    ]);
    expect(call.temperature).toBeUndefined();
    expect(call.maxOutputTokens).toBe(2000);
  });

  it("fails when the answer does not match the schema", async () => {
    const model = answering({ category: "sales", confidence: 2 });

    await expect(classifyEmail({ ...input, model })).resolves.toEqual({
      kind: "failed",
      error: "The model answer did not match the schema.",
    });
  });

  it("fails with the status when the API call errors", async () => {
    const model = new MockLanguageModelV4({
      doGenerate: async () => {
        throw new APICallError({
          message: "overloaded",
          url: "https://api.example",
          requestBodyValues: {},
          statusCode: 529,
          isRetryable: false,
        });
      },
    });

    await expect(classifyEmail({ ...input, model })).resolves.toEqual({
      kind: "failed",
      error: "The model API returned an error (status 529).",
    });
  });

  it("keeps the status when a retryable error persists through every retry", async () => {
    const model = new MockLanguageModelV4({
      doGenerate: async () => {
        throw new APICallError({
          message: "overloaded",
          url: "https://api.example",
          requestBodyValues: {},
          statusCode: 529,
          isRetryable: true,
          responseHeaders: { "retry-after-ms": "1" }, // no real backoff in the test
        });
      },
    });

    await expect(classifyEmail({ ...input, model })).resolves.toEqual({
      kind: "failed",
      error: "The model API returned an error (status 529).",
    });
    expect(model.doGenerateCalls).toHaveLength(3);
  });

  it("fails instead of throwing when there are no categories", async () => {
    const model = answering({ category: "billing", confidence: 0.9, reason: "x" });

    await expect(classifyEmail({ ...input, categories: [], model })).resolves.toEqual({
      kind: "failed",
      error: "The model call failed.",
    });
    expect(model.doGenerateCalls).toHaveLength(0);
  });
});
