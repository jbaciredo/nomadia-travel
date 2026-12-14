import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createClient } from "@/lib/supabase/server";

import { GET } from "./route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
}));

function useAuth(signOutError: { message: string } | null) {
  const auth = { signOut: vi.fn().mockResolvedValue({ error: signOutError }) };
  // The fake only implements the auth call the route makes.
  vi.mocked(createClient).mockResolvedValue({ auth } as unknown as Awaited<ReturnType<typeof createClient>>);
  return auth;
}

describe("GET /auth/sign-out", () => {
  beforeEach(() => {
    vi.mocked(createClient).mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("ends the session on this device and redirects to /login", async () => {
    const auth = useAuth(null);

    await expect(GET()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("still redirects to /login when Supabase reports an error", async () => {
    useAuth({ message: "network down" });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(GET()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(log).toHaveBeenCalled();
  });
});
