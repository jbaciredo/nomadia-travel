import { describe, expect, it } from "vitest";

import { formatLongDate, formatShortDate } from "@/lib/tickets/format-date";

describe("formatShortDate", () => {
  it.each([
    ["a winter date", "2026-02-06T11:58:00+01:00", "6 Feb, 11:58"],
    ["a summer-time date", "2026-07-01T09:00:00Z", "1 Jul, 11:00"],
    ["just after midnight", "2026-02-06T00:05:00+01:00", "6 Feb, 00:05"],
    ["a UTC time that is the next day in Madrid", "2026-02-05T23:30:00Z", "6 Feb, 00:30"],
  ])("formats %s in Europe/Madrid", (_case, iso, label) => {
    expect(formatShortDate(iso)).toBe(label);
  });
});

describe("formatLongDate", () => {
  it("includes the weekday, full month and year", () => {
    expect(formatLongDate("2026-02-02T10:04:00+01:00")).toBe("Monday 2 February 2026, 10:04");
  });
});
