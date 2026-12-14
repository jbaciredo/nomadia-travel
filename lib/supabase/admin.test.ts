import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("createAdminClient", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.example");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-anon-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fails with an error naming the variable when the service-role key is missing", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const { createAdminClient } = await import("@/lib/supabase/admin");
    expect(() => createAdminClient()).toThrow("SUPABASE_SERVICE_ROLE_KEY is not set");
  });

  it("creates a client when the service-role key is set (no request is made)", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key");
    const { createAdminClient } = await import("@/lib/supabase/admin");
    expect(createAdminClient().from).toBeTypeOf("function");
  });
});
