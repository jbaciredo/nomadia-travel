import { beforeEach, describe, expect, it, vi } from "vitest";

import { signIn, signOut } from "@/app/auth-actions";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
}));

const initialState = { error: null };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => data.set(name, value));
  return data;
}

function useAuth(signInResult: { error: { message: string } | null }, signOutError: { message: string } | null = null) {
  const auth = {
    signInWithPassword: vi.fn().mockResolvedValue({ data: {}, error: signInResult.error }),
    signOut: vi.fn().mockResolvedValue({ error: signOutError }),
  };
  // The fake only implements the auth calls the actions make.
  vi.mocked(createClient).mockResolvedValue({ auth } as unknown as Awaited<ReturnType<typeof createClient>>);
  return auth;
}

describe("signIn", () => {
  beforeEach(() => {
    vi.mocked(createClient).mockReset();
  });

  it.each([
    ["an empty email", { email: "  ", password: "secret-test" }],
    ["an empty password", { email: "owner@nomadia.example", password: "" }],
  ])("asks for both fields on %s without calling Supabase", async (_case, fields) => {
    const auth = useAuth({ error: null });

    await expect(signIn(initialState, form(fields))).resolves.toEqual({ error: "Enter your email and password." });
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("hides the provider's message behind a generic error and does not redirect", async () => {
    useAuth({ error: { message: "Invalid login credentials" } });

    await expect(
      signIn(initialState, form({ email: "owner@nomadia.example", password: "wrong-test" })),
    ).resolves.toEqual({ error: "Invalid email or password." });
  });

  it("signs in with the trimmed email and redirects to /", async () => {
    const auth = useAuth({ error: null });

    await expect(
      signIn(initialState, form({ email: "  owner@nomadia.example ", password: "secret-test" })),
    ).rejects.toThrow("NEXT_REDIRECT:/");
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "owner@nomadia.example", password: "secret-test" });
  });
});

describe("signOut", () => {
  it("ends the session and redirects to /login", async () => {
    const auth = useAuth({ error: null });

    await expect(signOut()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(auth.signOut).toHaveBeenCalledTimes(1);
  });

  it("only ends the session on this device, so other sessions of a shared demo account survive", async () => {
    const auth = useAuth({ error: null });

    await expect(signOut()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("still lands on /login when Supabase reports an error", async () => {
    useAuth({ error: null }, { message: "network down" });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(signOut()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
