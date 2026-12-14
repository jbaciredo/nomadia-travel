import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { EmailsFileError, parseEmailsFile } from "@/lib/import/emails-file";

const record = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  received_at: "2026-11-02T09:15:00+01:00",
  from_name: "Ana Prueba",
  from_email: "ana@agencia.example",
  subject: "Factura sin recibir",
  body: "  No hemos recibido la factura de NMD-00001.  ",
  ...overrides,
});

describe("parseEmailsFile", () => {
  it("rejects a file that is not an array", () => {
    expect(() => parseEmailsFile({ emails: [] })).toThrow(EmailsFileError);
    expect(() => parseEmailsFile({ emails: [] })).toThrow("The emails file must be a JSON array");
  });

  it("keeps the original fields unchanged", () => {
    expect(parseEmailsFile([record("MAIL-001")])).toEqual({ valid: [record("MAIL-001")], invalid: [] });
  });

  it("reports invalid records with their reason and keeps the valid ones", () => {
    const { valid, invalid } = parseEmailsFile([
      record("MAIL-001"),
      record("MAIL-999", { subject: undefined }),
      record("MAIL-998", { received_at: "yesterday" }),
      record("MAIL-002"),
    ]);

    expect(valid.map((email) => email.id)).toEqual(["MAIL-001", "MAIL-002"]);
    expect(invalid).toEqual([
      { index: 1, id: "MAIL-999", reason: expect.stringMatching(/^subject: /) },
      { index: 2, id: "MAIL-998", reason: expect.stringMatching(/^received_at: /) },
    ]);
  });

  it.each([
    ["a timestamp without offset", { received_at: "2026-11-02T09:15:00" }, /^received_at: /],
    ["a bad email address", { from_email: "not-an-email" }, /^from_email: /],
    ["an empty body", { body: "" }, /^body: /],
    ["a blank id", { id: "  " }, /^id: /],
  ])("rejects %s", (_label, override, reason) => {
    const { valid, invalid } = parseEmailsFile([record("MAIL-001", override)]);

    expect(valid).toEqual([]);
    expect(invalid[0]?.reason).toMatch(reason);
  });

  it("reports a record that is not an object", () => {
    expect(parseEmailsFile([null]).invalid).toEqual([{ index: 0, id: null, reason: expect.any(String) }]);
  });

  it("rejects a repeated id", () => {
    const { valid, invalid } = parseEmailsFile([record("MAIL-001"), record("MAIL-001")]);

    expect(valid).toHaveLength(1);
    expect(invalid).toEqual([{ index: 1, id: "MAIL-001", reason: "Duplicate id" }]);
  });

  it("never reads extra keys such as a category", () => {
    const { valid } = parseEmailsFile([record("MAIL-001", { category: "billing" })]);

    expect(valid[0]).not.toHaveProperty("category");
  });

  it("accepts the 50 emails of docs/emails.json", () => {
    const raw: unknown = JSON.parse(readFileSync(join(process.cwd(), "docs", "emails.json"), "utf8"));
    const { valid, invalid } = parseEmailsFile(raw);

    expect(invalid).toEqual([]);
    expect(valid).toHaveLength(50);
  });
});
