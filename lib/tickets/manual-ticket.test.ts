import { describe, expect, it } from "vitest";

import { parseManualTicket } from "@/lib/tickets/manual-ticket";

const valid = {
  fromName: "Ana Prueba",
  fromEmail: "ana@agencia.example",
  subject: "Factura sin recibir",
  body: "No hemos recibido la factura de la reserva NMD-00001.",
};

describe("parseManualTicket", () => {
  it("trims every field", () => {
    const padded = Object.fromEntries(Object.entries(valid).map(([key, value]) => [key, `  ${value}\n `]));

    expect(parseManualTicket(padded as typeof valid)).toEqual({ ok: true, value: valid });
  });

  it.each([
    ["fromName", "", "Enter the sender's name."],
    ["fromName", "a".repeat(201), "Use 200 characters or fewer."],
    ["fromEmail", "", "Enter a valid email address."],
    ["fromEmail", "not-an-email", "Enter a valid email address."],
    ["subject", "   ", "Enter a subject."],
    ["subject", "a".repeat(301), "Use 300 characters or fewer."],
    ["body", "", "Enter the message."],
    ["body", "a".repeat(10_001), "Use 10,000 characters or fewer."],
  ] as const)("rejects %s %#", (field, value, message) => {
    expect(parseManualTicket({ ...valid, [field]: value })).toEqual({ ok: false, fieldErrors: { [field]: message } });
  });

  it("accepts values exactly at the limits", () => {
    const atLimit = { ...valid, fromName: "a".repeat(200), subject: "b".repeat(300), body: "c".repeat(10_000) };

    expect(parseManualTicket(atLimit)).toMatchObject({ ok: true });
  });

  it("counts and stores a browser line break as one character", () => {
    const body = `${"a\r\n".repeat(4_999)}ab`;

    expect(parseManualTicket({ ...valid, body })).toEqual({
      ok: true,
      value: { ...valid, body: `${"a\n".repeat(4_999)}ab` },
    });
  });

  it("treats non-string values as empty", () => {
    expect(parseManualTicket({ fromName: null, fromEmail: 1, subject: undefined, body: {} })).toEqual({
      ok: false,
      fieldErrors: {
        fromName: "Enter the sender's name.",
        fromEmail: "Enter a valid email address.",
        subject: "Enter a subject.",
        body: "Enter the message.",
      },
    });
  });
});
