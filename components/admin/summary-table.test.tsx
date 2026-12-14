// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SummaryTable } from "@/components/admin/summary-table";
import type { Summary } from "@/lib/tickets/admin-rows";

afterEach(cleanup);

const counts = (values: [number, number, number, number]) => ({
  new: values[0],
  in_progress: values[1],
  waiting_customer: values[2],
  resolved: values[3],
});

const summary: Summary = {
  rows: [
    { key: "o1", name: "Test Billing", categorySlug: "billing", counts: counts([2, 1, 0, 3]), total: 6 },
    { key: "o2", name: "Test Idle", categorySlug: null, counts: counts([0, 0, 0, 0]), total: 0 },
    { key: "unassigned", name: "Unassigned", categorySlug: null, counts: counts([1, 0, 0, 0]), total: 1 },
  ],
  totals: counts([3, 1, 0, 3]),
  total: 7,
};

const cells = (row: HTMLElement) => Array.from(row.querySelectorAll("th, td"), (cell) => cell.textContent);

describe("SummaryTable", () => {
  it("shows the columns, one row per owner and the footer", () => {
    render(<SummaryTable summary={summary} />);

    expect(screen.getByRole("heading", { name: "Tickets by owner and status" })).toBeTruthy();
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Owner",
      "New",
      "In progress",
      "Waiting on customer",
      "Resolved",
      "Total",
    ]);
    expect(screen.getAllByRole("row").slice(1).map(cells)).toEqual([
      ["Test Billing", "2", "1", "0", "3", "6"],
      ["Test Idle", "0", "0", "0", "0", "0"],
      ["Unassigned", "1", "0", "0", "0", "1"],
      ["All owners", "3", "1", "0", "3", "7"],
    ]);
  });

  it("marks an owner with the category colour and the rest with a dashed outline", () => {
    render(<SummaryTable summary={summary} />);
    const marker = (name: string) =>
      within(screen.getByRole("rowheader", { name })).getByTestId("marker").className;

    expect(marker("Test Billing")).toContain("bg-billing");
    expect(marker("Unassigned")).toContain("border-dashed");
    expect(marker("Test Idle")).toContain("border-dashed");
  });
});
