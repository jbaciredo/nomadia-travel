// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { EmailLetter } from "@/components/ticket/email-letter";
import type { DetailTicket } from "@/lib/tickets/queries";

const ticket: DetailTicket = {
  id: "t1",
  externalId: "MAIL-002",
  source: "email",
  fromName: "Test Sender",
  fromEmail: "sender@customer.example",
  subject: "Cancellation fee",
  body: "Hello,\nplease <b>check</b> this.",
  status: "new",
  receivedLabelLong: "Monday 2 February 2026, 10:04",
  receivedAt: "2026-02-02T09:04:00+00:00",
  createdAt: "2026-02-10T08:00:00+00:00",
  classifiedAt: null,
};

afterEach(cleanup);

describe("EmailLetter", () => {
  it("shows the subject, sender and date of the original email", () => {
    const { container } = render(<EmailLetter ticket={ticket} />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Cancellation fee");
    for (const text of ["Test Sender", "sender@customer.example", "Monday 2 February 2026, 10:04"]) {
      expect(container.textContent).toContain(text);
    }
  });

  it("shows the body as text, keeping its line breaks", () => {
    const { container } = render(<EmailLetter ticket={ticket} />);

    const body = screen.getByTestId("email-body");
    expect(body.textContent).toBe("Hello,\nplease <b>check</b> this.");
    expect(body.className).toContain("whitespace-pre-line");
    expect(container.querySelector("b")).toBeNull();
  });

  it.each([
    ["an imported email", { source: "email", externalId: "MAIL-002" }, "Support inbox, MAIL-002"],
    ["an email without external id", { source: "email", externalId: null }, "Support inbox"],
    ["a manual ticket", { source: "manual", externalId: null }, "Manual ticket"],
  ] as const)("names the source of %s", (_case, over, label) => {
    render(<EmailLetter ticket={{ ...ticket, ...over }} />);

    expect(screen.getByText(label)).toBeTruthy();
  });
});
