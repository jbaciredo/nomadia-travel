// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { createManualTicket, type ManualTicketState } from "@/app/admin/actions";
import { NewTicketDialog } from "@/components/admin/new-ticket-dialog";

vi.mock("@/app/admin/actions", () => ({ createManualTicket: vi.fn() }));

// jsdom 31 has no modal dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
beforeEach(() => {
  vi.mocked(createManualTicket).mockReset();
});
afterEach(cleanup);

const categories = [{ slug: "billing", name: "Billing and payments", ownerId: "o1", ownerName: "Test Billing" }];
const typed = {
  "Sender name": "Ana Prueba",
  "Sender email": "ana@",
  Subject: "",
  Message: "No hemos recibido la factura.",
};

const dialog = () => document.querySelector("dialog")!;
const field = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const press = (name: string) => act(async () => void fireEvent.click(button(name)));
const fill = () => {
  for (const [name, value] of Object.entries(typed)) fireEvent.change(field(name), { target: { value } });
};
async function openAndSubmit(result: ManualTicketState) {
  vi.mocked(createManualTicket).mockResolvedValue(result);
  render(<NewTicketDialog categories={categories} />);
  await press("New ticket");
  fill();
  await press("Create ticket");
}

describe("NewTicketDialog", () => {
  it("opens a labelled modal with the four fields and their limits", async () => {
    render(<NewTicketDialog categories={categories} />);
    expect(dialog().open).toBe(false);

    await press("New ticket");

    expect(dialog().open).toBe(true);
    expect(screen.getByRole("dialog", { name: "New ticket" })).toBeTruthy();
    expect(["Sender name", "Sender email", "Subject", "Message"].map((name) => field(name).maxLength)).toEqual([
      200, -1, 300, 10_000,
    ]);
  });

  it("closes with Cancel and gives the focus back to the button", async () => {
    render(<NewTicketDialog categories={categories} />);
    await press("New ticket");
    fill();

    await press("Cancel");

    expect(dialog().open).toBe(false);
    expect(document.activeElement).toBe(button("New ticket"));
    await press("New ticket");
    expect(field("Sender name").value).toBe("");
    expect(createManualTicket).not.toHaveBeenCalled();
  });

  it("shows each field's error and keeps the typed values", async () => {
    const values = { fromName: "Ana Prueba", fromEmail: "ana@", subject: "", body: typed.Message };

    await openAndSubmit({
      status: "invalid",
      fieldErrors: { subject: "Enter a subject.", fromEmail: "Enter a valid email address." },
      values,
    });

    const [, data] = vi.mocked(createManualTicket).mock.calls[0];
    expect(Object.fromEntries(data)).toEqual(values);
    for (const [name, value] of Object.entries(typed)) expect(field(name).value).toBe(value);
    expect(field("Subject").getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(field("Subject").getAttribute("aria-describedby")!)?.textContent).toBe(
      "Enter a subject.",
    );
    expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
    expect(field("Sender name").getAttribute("aria-invalid")).toBe("false");
  });

  it("submits once while creating", async () => {
    let finish!: (state: ManualTicketState) => void;
    vi.mocked(createManualTicket).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<NewTicketDialog categories={categories} />);
    await press("New ticket");
    fill();

    await press("Create ticket");

    expect(button("Creating…").ariaDisabled).toBe("true");
    await press("Creating…");
    await act(async () => finish({ status: "error", error: "The ticket could not be created." }));
    expect(createManualTicket).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toBe("The ticket could not be created.");
  });

  it("keeps the typed values when the ticket could not be created", async () => {
    const values = { fromName: "Ana Prueba", fromEmail: "ana@", subject: "", body: typed.Message };

    await openAndSubmit({ status: "error", error: "The ticket could not be created.", values });

    for (const [name, value] of Object.entries(typed)) expect(field(name).value).toBe(value);
    expect(screen.getByRole("alert").textContent).toBe("The ticket could not be created.");
  });

  it.each([
    ["classified", "billing", "Routed to Billing and payments — Test Billing"],
    ["classified", null, "Routed to its owner"],
    ["low_confidence", null, "Pending review — not assigned"],
    ["unclassified", null, "Created, but not classified yet. You can retry it from the Unclassified panel."],
  ] as const)("says the outcome of a %s ticket (%s) with a link to it", async (classification, categorySlug, text) => {
    await openAndSubmit({ status: "created", ticketId: "t9", classification, categorySlug });

    expect(screen.getByRole("status").textContent).toBe(text);
    expect(screen.getByRole("link", { name: "Open ticket" }).getAttribute("href")).toBe("/tickets/t9");
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it.each(["Close", "Open ticket"])("starts empty again after %s", async (control) => {
    await openAndSubmit({ status: "created", ticketId: "t9", classification: "unclassified", categorySlug: null });

    await act(async () => void fireEvent.click(screen.getByText(control)));

    // Also when leaving for the ticket: the page can be kept in memory, with the dialog still open.
    expect(dialog().open).toBe(false);
    await press("New ticket");
    expect(field("Sender name").value).toBe("");
    expect(screen.queryByRole("status")).toBeNull();
  });
});
