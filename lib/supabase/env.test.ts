import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const URL_VAR = "NEXT_PUBLIC_SUPABASE_URL";
const KEY_VAR = "NEXT_PUBLIC_SUPABASE_ANON_KEY";

describe("lib/supabase/env", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv(URL_VAR, "https://project.supabase.example");
    vi.stubEnv(KEY_VAR, "test-anon-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("exports the public settings when both variables are set", async () => {
    const env = await import("@/lib/supabase/env");
    expect(env.supabaseUrl).toBe("https://project.supabase.example");
    expect(env.supabaseAnonKey).toBe("test-anon-key");
  });

  it.each([URL_VAR, KEY_VAR])("fails with an error naming %s when it is missing", async (name) => {
    vi.stubEnv(name, "");
    await expect(import("@/lib/supabase/env")).rejects.toThrow(`${name} is not set`);
  });
});
