import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { storeOutcome } from "@/lib/classification/store";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn(() => ({ fake: "db" })) }));
vi.mock("@/lib/classification/store", () => ({ storeOutcome: vi.fn(async () => "unclassified") }));

describe("classifyTicketById without a configured model", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("records a generic failure on the ticket and logs the cause", async () => {
    const { classifyTicketById } = await import("@/lib/classification/service");

    await expect(classifyTicketById("t1")).resolves.toBe("unclassified");
    expect(storeOutcome).toHaveBeenCalledWith({ fake: "db" }, "t1", {
      kind: "failed",
      error: "The classifier is not configured.",
    });
    expect(console.error).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ message: "ANTHROPIC_API_KEY is not set" }),
    );
  });
});
