import { describe, expect, it } from "vitest";

import { adminHref, filterRows, hasFilters, parseFilters, type AdminFilters } from "@/lib/tickets/admin-filters";
import type { AdminRow } from "@/lib/tickets/admin-rows";

const OWNER = "3f1c2a9e-6d4b-4a57-9c1e-2b8f0d5a7c31";
const valid = { categorySlugs: ["bookings", "billing"], ownerIds: [OWNER] };
const all: AdminFilters = { status: null, category: null, owner: null };

describe("parseFilters", () => {
  it("is all when there are no parameters", () => {
    expect(parseFilters({}, valid)).toEqual(all);
  });

  it("keeps valid values", () => {
    expect(parseFilters({ status: "in_progress", category: "billing", owner: OWNER }, valid)).toEqual({
      status: "in_progress",
      category: "billing",
      owner: OWNER,
    });
  });

  it('accepts "none" for category and owner, not for status', () => {
    expect(parseFilters({ status: "none", category: "none", owner: "none" }, valid)).toEqual({
      status: null,
      category: "none",
      owner: "none",
    });
  });

  it.each([
    ["unknown values", { status: "closed", category: "legal", owner: "not-a-uuid" }],
    ["empty values", { status: "", category: "", owner: "" }],
    ["injection attempts", { status: "new' or 1=1", category: "billing,bookings", owner: "eq.null" }],
  ])("ignores %s", (_label, params) => {
    expect(parseFilters(params, valid)).toEqual(all);
  });

  it("takes the first value of a repeated parameter", () => {
    expect(parseFilters({ status: ["resolved", "new"], category: ["legal", "billing"], owner: [] }, valid)).toEqual({
      status: "resolved",
      category: null,
      owner: null,
    });
  });
});

// Only the filtered fields matter here.
const row = (id: string, status: AdminRow["status"], categorySlug: string | null, ownerId: string | null) =>
  ({ id, status, categorySlug, ownerId }) as AdminRow;

const rows = [
  row("a", "new", "billing", OWNER),
  row("b", "resolved", "billing", OWNER),
  row("c", "new", "bookings", "other-owner"),
  row("d", "new", null, null),
];
const ids = (filters: Partial<AdminFilters>) => filterRows(rows, { ...all, ...filters }).map((r) => r.id);

describe("filterRows", () => {
  it("returns every row in order without filters", () => {
    expect(ids({})).toEqual(["a", "b", "c", "d"]);
  });

  it("combines filters with AND", () => {
    expect(ids({ status: "new", owner: OWNER })).toEqual(["a"]);
    expect(ids({ status: "resolved", category: "bookings" })).toEqual([]);
  });

  it('matches rows without category or owner with "none"', () => {
    expect(ids({ category: "none" })).toEqual(["d"]);
    expect(ids({ owner: "none" })).toEqual(["d"]);
  });
});

describe("adminHref", () => {
  it("is the plain page without filters", () => {
    expect(adminHref(all)).toBe("/admin");
  });

  it("writes the set filters in a fixed order", () => {
    expect(adminHref({ owner: "none", category: "billing", status: "new" })).toBe(
      "/admin?status=new&category=billing&owner=none",
    );
    expect(adminHref({ ...all, owner: OWNER })).toBe(`/admin?owner=${OWNER}`);
  });
});

describe("hasFilters", () => {
  it("is true when any filter is set", () => {
    expect(hasFilters(all)).toBe(false);
    expect(hasFilters({ ...all, category: "none" })).toBe(true);
  });
});
