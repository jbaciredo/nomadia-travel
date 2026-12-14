import { describe, expect, it } from "vitest";

import { slipView } from "@/lib/tickets/slip";

const categoryNames = { billing: "Billing and payments", bookings: "Bookings and changes" };

const classified = {
  category_slug: "billing",
  classification_state: "classified",
  classification_error: null,
  model_category_slug: "billing",
  model_confidence: 0.81,
  model_reason: "Disputes a cancellation fee.",
} as const;

describe("slipView", () => {
  it("shows a routed ticket with the model's data", () => {
    expect(slipView(classified, categoryNames, "Marc Oliver")).toEqual({
      kind: "routed",
      categoryName: "Billing and payments",
      categorySlug: "billing",
      ownerName: "Marc Oliver",
      confidencePct: 81,
      reason: "Disputes a cancellation fee.",
      suggestedName: "Billing and payments",
    });
  });

  it("keeps the model's suggestion when the category was corrected", () => {
    const view = slipView({ ...classified, category_slug: "bookings" }, categoryNames, "Test Owner");

    expect(view).toMatchObject({
      kind: "routed",
      categoryName: "Bookings and changes",
      suggestedName: "Billing and payments",
    });
  });

  it("leaves the model fields empty for a category set without classification", () => {
    const view = slipView(
      {
        ...classified,
        classification_state: "unclassified",
        model_category_slug: null,
        model_confidence: null,
        model_reason: null,
      },
      categoryNames,
      null,
    );

    expect(view).toMatchObject({
      kind: "routed",
      ownerName: null,
      confidencePct: null,
      reason: null,
      suggestedName: null,
    });
  });

  it("is pending review for low confidence without a category", () => {
    const view = slipView(
      { ...classified, category_slug: null, classification_state: "low_confidence", model_confidence: 0.6 },
      categoryNames,
      null,
    );

    expect(view).toEqual({
      kind: "pending_review",
      suggestedName: "Billing and payments",
      suggestedSlug: "billing",
      confidencePct: 60,
      reason: "Disputes a cancellation fee.",
    });
  });

  it.each([["Provider timeout"], [null]])("is unclassified with error %s", (error) => {
    const view = slipView(
      {
        category_slug: null,
        classification_state: "unclassified",
        classification_error: error,
        model_category_slug: null,
        model_confidence: null,
        model_reason: null,
      },
      categoryNames,
      null,
    );

    expect(view).toEqual({ kind: "unclassified", error });
  });

  it("falls back to the slug for an unknown category", () => {
    const view = slipView({ ...classified, category_slug: "groups", model_category_slug: "groups" }, {}, null);

    expect(view).toMatchObject({ categoryName: "groups", suggestedName: "groups" });
  });
});
