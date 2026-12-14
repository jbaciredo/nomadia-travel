import { describe, expect, it } from "vitest";

import { classificationSchema, REASON_MAX_LENGTH } from "@/lib/classification/schema";

const schema = classificationSchema(["bookings", "billing"]);
const valid = { category: "billing", confidence: 0.93, reason: "Duplicate card charge on a booking." };

describe("classificationSchema", () => {
  it("accepts a valid answer", () => {
    expect(schema.parse(valid)).toEqual(valid);
  });

  it.each([
    ["an unknown category", { category: "sales" }],
    ["a confidence below 0", { confidence: -0.1 }],
    ["a confidence above 1", { confidence: 1.01 }],
    ["an empty reason", { reason: "" }],
    ["a blank reason", { reason: "   " }],
    ["a reason over the limit", { reason: "a".repeat(REASON_MAX_LENGTH + 1) }],
  ])("rejects %s", (_label, override) => {
    expect(schema.safeParse({ ...valid, ...override }).success).toBe(false);
  });

  it("limits the reason to 300 characters", () => {
    expect(REASON_MAX_LENGTH).toBe(300);
    expect(schema.safeParse({ ...valid, reason: "a".repeat(300) }).success).toBe(true);
  });

  it("refuses to build without categories", () => {
    expect(() => classificationSchema([])).toThrow("No categories to classify into");
  });
});
