// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TicketTable } from "@/components/admin/ticket-table";
import type { AdminRow } from "@/lib/tickets/admin-rows";

afterEach(cleanup);

const row = (patch: Partial<AdminRow> = {}): AdminRow => ({
  id: "t1",
  externalId: "MAIL-002",
  subject: "Cancellation fee",
  fromName: "Test Sender",
  receivedAt: "2026-02-06T10:58:00+00:00",
  receivedLabel: "6 Feb, 11:58",
  status: "waiting_customer",
  category: { kind: "routed", slug: "billing", name: "Billing and payments", correctedFrom: null },
  categorySlug: "billing",
  ownerId: "o1",
  ownerName: "Test Billing",
  confidencePct: 82,
  classificationState: "classified",
  classificationError: null,
  ...patch,
});

const bodyCells = () =>
  Array.from(screen.getAllByRole("row")[1].querySelectorAll("th, td"), (cell) => cell.textContent);
const marker = () => screen.getByTestId("marker").className;

describe("TicketTable", () => {
  it("shows a routed ticket with a link to it", () => {
    render(<TicketTable rows={[row()]} />);

    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Ticket",
      "Received",
      "Category",
      "Owner",
      "Status",
      "Confidence",
    ]);
    expect(bodyCells()).toEqual([
      "Cancellation feeTest Sender",
      "6 Feb, 11:58",
      "Billing and payments",
      "Test Billing",
      "Waiting on customer",
      "82%",
    ]);
    expect(screen.getByRole("link", { name: "Cancellation fee" }).getAttribute("href")).toBe("/tickets/t1");
    expect(marker()).toContain("bg-billing");
  });

  it("keeps the order of the rows", () => {
    render(<TicketTable rows={[row({ id: "a", subject: "First" }), row({ id: "b", subject: "Second" })]} />);

    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["First", "Second"]);
  });

  it("says what the model proposed when the category was corrected", () => {
    const category = { kind: "routed", slug: "billing", name: "Billing", correctedFrom: "Bookings" } as const;
    render(<TicketTable rows={[row({ category })]} />);

    expect(screen.getByText("Corrected, model said Bookings")).toBeTruthy();
  });

  it.each([
    ["pending_review", "Pending review"],
    ["unclassified", "Unclassified"],
  ] as const)("marks a %s ticket, unassigned and without confidence", (kind, label) => {
    render(
      <TicketTable
        rows={[row({ category: { kind }, categorySlug: null, ownerId: null, ownerName: null, confidencePct: null })]}
      />,
    );

    expect(bodyCells().slice(2)).toEqual([label, "Unassigned", "Waiting on customer", ""]);
    expect(marker()).toContain("border-dashed");
  });

  it("offers to clear the filters when nothing matches", () => {
    render(<TicketTable rows={[]} />);

    expect(screen.queryByRole("table")).toBeNull();
    const message = screen.getByText("No tickets match these filters.", { exact: false });
    expect(within(message).getByRole("link", { name: "Clear filters" }).getAttribute("href")).toBe("/admin");
  });
});
