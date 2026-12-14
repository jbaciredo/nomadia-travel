import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

async function loadSettings() {
  return import("@/lib/classification/settings");
}

describe("classifier settings", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("CLASSIFIER_MODEL", "");
    vi.stubEnv("CLASSIFIER_MIN_CONFIDENCE", undefined);
    vi.stubEnv("ANTHROPIC_API_KEY", "test-api-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("defaults to Haiku and a 0.8 threshold", async () => {
    const { getClassifierSettings } = await loadSettings();
    expect(getClassifierSettings()).toEqual({ modelId: "claude-haiku-5-5", minConfidence: 0.8 });
  });

  it("reads the model and the threshold from the environment", async () => {
    vi.stubEnv("CLASSIFIER_MODEL", "claude-sonnet-5-5");
    vi.stubEnv("CLASSIFIER_MIN_CONFIDENCE", "0.6");
    const { getClassifierSettings } = await loadSettings();
    expect(getClassifierSettings()).toEqual({ modelId: "claude-sonnet-5-5", minConfidence: 0.6 });
  });

  // Number("") is 0, which would silently auto-assign everything.
  it.each(["", " "])("treats the blank threshold %j as unset", async (value) => {
    vi.stubEnv("CLASSIFIER_MIN_CONFIDENCE", value);
    const { getClassifierSettings } = await loadSettings();
    expect(getClassifierSettings().minConfidence).toBe(0.8);
  });

  it.each(["abc", "1.5", "-0.1"])("rejects the threshold %j", async (value) => {
    vi.stubEnv("CLASSIFIER_MIN_CONFIDENCE", value);
    const { getClassifierSettings } = await loadSettings();
    expect(() => getClassifierSettings()).toThrow("CLASSIFIER_MIN_CONFIDENCE must be a number between 0 and 1");
  });

  it("creates the model when the API key is set (no request is made)", async () => {
    const { createClassifierModel } = await loadSettings();
    expect(createClassifierModel("claude-haiku-5-5")).toMatchObject({ modelId: "claude-haiku-5-5" });
  });

  it("fails with an error naming the variable when the API key is missing", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const { createClassifierModel } = await loadSettings();
    expect(() => createClassifierModel("claude-haiku-5-5")).toThrow("ANTHROPIC_API_KEY is not set");
  });
});
