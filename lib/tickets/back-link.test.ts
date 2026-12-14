import { describe, expect, it } from "vitest";

import { backLink } from "@/lib/tickets/back-link";

describe("backLink", () => {
  it("returns an owner to their board", () => {
    expect(backLink("owner")).toEqual({ href: "/board", label: "Your board" });
  });

  it("returns the admin to the ticket list", () => {
    expect(backLink("admin")).toEqual({ href: "/admin", label: "All tickets" });
  });
});
