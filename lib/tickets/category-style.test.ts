import { describe, expect, it } from "vitest";

import { categoryStyle } from "@/lib/tickets/category-style";

describe("categoryStyle", () => {
  it.each([
    ["bookings", "bg-bookings", "text-bookings-ink", "bg-bookings-tint"],
    ["billing", "bg-billing", "text-billing-ink", "bg-billing-tint"],
    ["on_site_incidents", "bg-on-site", "text-on-site-ink", "bg-on-site-tint"],
    ["tech_support", "bg-tech", "text-tech-ink", "bg-tech-tint"],
  ])("returns the classes of %s", (slug, bar, ink, tint) => {
    expect(categoryStyle(slug)).toEqual({ bar, ink, tint });
  });

  it.each(["groups", "toString"])("falls back to neutral classes for %s", (slug) => {
    expect(categoryStyle(slug)).toEqual({ bar: "bg-muted", ink: "text-ink", tint: "bg-rule-soft" });
  });
});
