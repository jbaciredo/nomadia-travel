import { describe, expect, it, vi } from "vitest";

import type { StoredState } from "@/lib/classification/outcome";
import { formatSummary, importExitCode, runImport, type ImportSummary } from "@/lib/import/run-import";

type Db = Parameters<typeof runImport>[0]["db"];
type Row = { id: string; external_id: string; classification_state: "unclassified" | "classified" | "low_confidence" };

const email = (id: string) => ({
  id,
  received_at: "2026-11-02T09:15:00+01:00",
  from_name: "Ana Prueba",
  from_email: "ana@agencia.example",
  subject: `Subject ${id}`,
  body: "Fixture",
});
const emails = (count: number) => Array.from({ length: count }, (_, i) => email(`MAIL-${i + 1}`));

function fakeDb(rows: Row[] = []) {
  const calls = { select: vi.fn(), upsert: vi.fn() };
  const db = {
    from: () => ({
      select: () => ({
        in: async (column: string, ids: string[]) => {
          calls.select(column, ids);
          return { data: rows.filter((row) => ids.includes(row.external_id)), error: null };
        },
      }),
      upsert(values: { external_id: string }[], options: unknown) {
        calls.upsert(values, options);
        const inserted = values.map((value) => ({ id: `t-${value.external_id}`, external_id: value.external_id }));
        return { select: async () => ({ data: inserted, error: null }) };
      },
    }),
  } as unknown as Db; // only the methods runImport calls
  return { db, calls };
}

const classified = async (): Promise<StoredState> => "classified";

describe("runImport", () => {
  it("inserts every email as a ticket and classifies each once", async () => {
    const { db, calls } = fakeDb();
    const classify = vi.fn(classified);

    const summary = await runImport({ db, classify }, emails(2));

    expect(calls.upsert).toHaveBeenCalledWith(
      [1, 2].map((n) => ({
        external_id: `MAIL-${n}`,
        source: "email",
        from_name: "Ana Prueba",
        from_email: "ana@agencia.example",
        subject: `Subject MAIL-${n}`,
        body: "Fixture",
        received_at: "2026-11-02T09:15:00+01:00",
      })),
      { onConflict: "external_id", ignoreDuplicates: true },
    );
    expect(classify.mock.calls).toEqual([["t-MAIL-1"], ["t-MAIL-2"]]);
    expect(summary).toEqual({
      read: 2,
      invalid: [],
      inserted: 2,
      alreadyPresent: 0,
      classified: ["MAIL-1", "MAIL-2"],
      lowConfidence: [],
      failed: [],
    });
  });

  it("on a re-run inserts nothing and only classifies what is still unclassified", async () => {
    const { db, calls } = fakeDb([
      { id: "a", external_id: "MAIL-1", classification_state: "classified" },
      { id: "b", external_id: "MAIL-2", classification_state: "unclassified" },
      { id: "c", external_id: "MAIL-3", classification_state: "low_confidence" },
    ]);
    const classify = vi.fn(classified);

    const summary = await runImport({ db, classify }, emails(3));

    expect(calls.upsert).not.toHaveBeenCalled();
    expect(classify.mock.calls).toEqual([["b"]]);
    expect(summary).toMatchObject({ inserted: 0, alreadyPresent: 3, classified: ["MAIL-2"], failed: [] });
  });

  it("reports low confidence, failures and thrown errors, and ignores tickets handled elsewhere", async () => {
    const { db } = fakeDb();
    const states: Record<string, StoredState> = {
      "t-MAIL-1": "low_confidence",
      "t-MAIL-2": "unclassified",
      "t-MAIL-3": "not_pending",
    };
    const classify = async (id: string): Promise<StoredState> => {
      if (id === "t-MAIL-4") throw new Error("boom");
      return states[id] ?? "classified";
    };

    const summary = await runImport({ db, classify }, emails(5));

    expect(summary).toMatchObject({
      classified: ["MAIL-5"],
      lowConfidence: ["MAIL-1"],
      failed: ["MAIL-2", "MAIL-4"],
    });
  });

  it("never classifies more than the concurrency limit at once", async () => {
    const { db } = fakeDb();
    let running = 0;
    let peak = 0;
    const classify = async (): Promise<StoredState> => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 2));
      running -= 1;
      return "classified";
    };

    const summary = await runImport({ db, classify, concurrency: 3 }, emails(10));

    expect(peak).toBe(3);
    expect(summary.classified).toHaveLength(10);
  });

  it("does not query anything when the file is not an array", async () => {
    const { db, calls } = fakeDb();

    await expect(runImport({ db, classify: classified }, {})).rejects.toThrow("The emails file must be a JSON array");
    expect(calls.select).not.toHaveBeenCalled();
  });

  it("imports the valid records and reports the invalid ones", async () => {
    const { db } = fakeDb();

    const summary = await runImport({ db, classify: classified }, [email("MAIL-1"), { id: "MAIL-999" }]);

    expect(summary).toMatchObject({ read: 2, inserted: 1, classified: ["MAIL-1"] });
    expect(summary.invalid).toMatchObject([{ index: 1, id: "MAIL-999" }]);
  });
});

const summary: ImportSummary = {
  read: 50,
  invalid: [],
  inserted: 50,
  alreadyPresent: 0,
  classified: Array.from({ length: 46 }, (_, i) => `MAIL-${i}`),
  lowConfidence: ["a", "b", "c", "d"],
  failed: [],
};

describe("formatSummary", () => {
  it("prints the counts", () => {
    expect(formatSummary(summary)).toBe(
      "Read 50 emails (0 invalid)\nInserted 50, already present 0\nClassified 46, low confidence 4, failed 0",
    );
  });

  it("lists invalid records and failed ids", () => {
    const text = formatSummary({
      ...summary,
      invalid: [{ index: 3, id: null, reason: "Duplicate id" }],
      failed: ["MAIL-007", "MAIL-009"],
    });

    expect(text).toContain("Invalid: 3/no id: Duplicate id");
    expect(text).toContain("Failed: MAIL-007, MAIL-009");
  });
});

describe("importExitCode", () => {
  it("is 0 without failures and 1 when an email ended unclassified", () => {
    expect(importExitCode(summary)).toBe(0);
    expect(importExitCode({ ...summary, failed: ["MAIL-007"] })).toBe(1);
  });
});
