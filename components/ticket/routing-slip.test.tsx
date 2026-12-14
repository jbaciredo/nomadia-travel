// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { RoutingSlip } from "@/components/ticket/routing-slip";
import type { SlipView } from "@/lib/tickets/slip";

const routed: Extract<SlipView, { kind: "routed" }> = {
  kind: "routed",
  categoryName: "Billing and payments",
  categorySlug: "billing",
  ownerName: "Marc Oliver",
  confidencePct: 81,
  reason: "Disputes a fee.",
  suggestedName: "Bookings and changes",
};

afterEach(cleanup);

const text = (view: SlipView) => render(<RoutingSlip view={view} />).container.textContent ?? "";

describe("RoutingSlip", () => {
  it("shows where a classified ticket was routed and why", () => {
    const content = text(routed);

    for (const part of [
      "Routed to",
      "Billing and payments",
      "Marc Oliver",
      "81%",
      "Disputes a fee.",
      "Model suggested",
      "Bookings and changes",
    ]) {
      expect(content).toContain(part);
    }
    const meter = screen.getByRole("img", { name: "81 percent" });
    expect(meter.children).toHaveLength(10);
    expect(meter.querySelectorAll("[data-filled=true]")).toHaveLength(8);
  });

  it("omits the model data and says when there is no owner", () => {
    const content = text({ ...routed, ownerName: null, confidencePct: null, reason: null, suggestedName: null });

    expect(content).toContain("No owner");
    expect(content).not.toContain("Model confidence");
    expect(content).not.toContain("Why");
    expect(content).not.toContain("Model suggested");
  });

  it("marks a low-confidence ticket as pending review", () => {
    const content = text({
      kind: "pending_review",
      suggestedName: "Bookings and changes",
      suggestedSlug: "bookings",
      confidencePct: 60,
      reason: "Unclear request.",
    });

    for (const part of ["Pending review — not assigned", "Bookings and changes", "60%", "Unclear request."]) {
      expect(content).toContain(part);
    }
    expect(content).not.toContain("Routed to");
  });

  it("shows the classification error of an unclassified ticket", () => {
    const content = text({ kind: "unclassified", error: "Provider timeout" });

    expect(content).toContain("Unclassified");
    expect(content).toContain("The classifier could not process this email.");
    expect(content).toContain("Last error: Provider timeout");
  });

  it("omits the error line when none was stored", () => {
    expect(text({ kind: "unclassified", error: null })).not.toContain("Last error");
  });
});
