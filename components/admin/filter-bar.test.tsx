// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Suspense, use, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FilterBar } from "@/components/admin/filter-bar";
import type { AdminFilters } from "@/lib/tickets/admin-filters";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

beforeEach(() => {
  push.mockReset();
});
afterEach(cleanup);

const categories = [{ slug: "billing", name: "Billing and payments", ownerId: "o1", ownerName: "Test Billing" }];
const owners = [{ id: "o1", name: "Test Billing", categorySlug: "billing" }];
const all: AdminFilters = { status: null, category: null, owner: null };

const bar = (filters: Partial<AdminFilters> = {}, shown = 3) => (
  <FilterBar filters={{ ...all, ...filters }} categories={categories} owners={owners} shown={shown} total={50} />
);
const select = (name: string) => screen.getByRole<HTMLSelectElement>("combobox", { name });
const options = (name: string) => Array.from(select(name).options, (option) => [option.value, option.text]);
const choose = (name: string, value: string) =>
  act(async () => void fireEvent.change(select(name), { target: { value } }));

describe("FilterBar", () => {
  it("offers every status, the categories and the owners", () => {
    render(bar());

    expect(options("Status")).toEqual([
      ["", "All statuses"],
      ["new", "New"],
      ["in_progress", "In progress"],
      ["waiting_customer", "Waiting on customer"],
      ["resolved", "Resolved"],
    ]);
    expect(options("Category")).toEqual([
      ["", "All categories"],
      ["billing", "Billing and payments"],
      ["none", "No category"],
    ]);
    expect(options("Owner")).toEqual([
      ["", "All owners"],
      ["o1", "Test Billing"],
      ["none", "Unassigned"],
    ]);
  });

  it("shows the current filters and follows them when they change", () => {
    const { rerender } = render(bar({ status: "resolved", category: "none", owner: "o1" }));
    const values = () => ["Status", "Category", "Owner"].map((name) => select(name).value);

    expect(values()).toEqual(["resolved", "none", "o1"]);
    // Going back, or "Clear filters", changes only the props.
    rerender(bar());
    expect(values()).toEqual(["", "", ""]);
  });

  it.each([
    ["Status", "new", "/admin?status=new&owner=o1"],
    ["Category", "billing", "/admin?category=billing&owner=o1"],
    ["Owner", "none", "/admin?owner=none"],
    ["Owner", "", "/admin"],
  ])("navigates when %s changes to %j", async (name, value, href) => {
    render(bar({ owner: "o1" }));

    await choose(name, value);

    expect(push).toHaveBeenCalledExactlyOnceWith(href, { scroll: false });
  });

  it("keeps an earlier choice while its navigation is still loading", async () => {
    // A page that never arrives: the navigation's transition stays pending, as while the server renders.
    const never = new Promise<never>(() => {});
    let navigate!: (href: string) => void;
    function Page() {
      const [href, setHref] = useState<string | null>(null);
      navigate = setHref;
      if (href) use(never);
      return null;
    }
    push.mockImplementation((href: string) => navigate(href));
    render(
      <Suspense>
        {bar()}
        <Page />
      </Suspense>,
    );

    await choose("Status", "new");
    expect(select("Status").value).toBe("new");
    await choose("Category", "billing");

    expect(push).toHaveBeenLastCalledWith("/admin?status=new&category=billing", { scroll: false });
    expect(["Status", "Category"].map((name) => select(name).value)).toEqual(["new", "billing"]);
  });

  it("says how many tickets are shown", () => {
    render(bar({}, 12));

    expect(screen.getByText("Showing 12 of 50").getAttribute("aria-live")).toBe("polite");
  });
});
