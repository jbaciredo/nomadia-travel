import { beforeEach, describe, expect, it, vi } from "vitest";

import { getCurrentProfile, homePathFor, requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// lib/auth uses the request-bound Supabase client and next/navigation; both are replaced per test.
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
}));

type ProfileRow = { id: string; email: string; full_name: string; role: "admin" | "owner" };

const ADMIN_ROW: ProfileRow = { id: "admin-id", email: "admin@nomadia.example", full_name: "Test Admin", role: "admin" };
const OWNER_ROW: ProfileRow = { id: "owner-id", email: "owner@nomadia.example", full_name: "Test Owner", role: "owner" };

/** Minimal fake of the Supabase server client used by lib/auth. */
function fakeClient(options: { sub?: string; row?: ProfileRow | null; queryError?: string }) {
  const maybeSingle = vi.fn().mockResolvedValue(
    options.queryError
      ? { data: null, error: { message: options.queryError } }
      : { data: options.row ?? null, error: null },
  );
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const getClaims = vi.fn().mockResolvedValue({ data: options.sub ? { claims: { sub: options.sub } } : null });
  return { client: { auth: { getClaims }, from }, from, eq };
}

function useClient(options: { sub?: string; row?: ProfileRow | null; queryError?: string }) {
  const fake = fakeClient(options);
  // The fake only implements what lib/auth calls; the real client type is far larger.
  vi.mocked(createClient).mockResolvedValue(fake.client as unknown as Awaited<ReturnType<typeof createClient>>);
  return fake;
}

describe("homePathFor", () => {
  it("sends admins to the admin view", () => {
    expect(homePathFor("admin")).toBe("/admin");
  });

  it("sends owners to their board", () => {
    expect(homePathFor("owner")).toBe("/board");
  });
});

describe("getCurrentProfile", () => {
  beforeEach(() => {
    vi.mocked(createClient).mockReset();
  });

  it("returns null without a valid session and does not query profiles", async () => {
    const fake = useClient({});

    await expect(getCurrentProfile()).resolves.toBeNull();
    expect(fake.from).not.toHaveBeenCalled();
  });

  it("returns null when the session has no profile", async () => {
    useClient({ sub: "orphan-id", row: null });

    await expect(getCurrentProfile()).resolves.toBeNull();
  });

  it("loads the profile of the session's user and maps its fields", async () => {
    const fake = useClient({ sub: "owner-id", row: OWNER_ROW });

    await expect(getCurrentProfile()).resolves.toEqual({
      id: "owner-id",
      email: "owner@nomadia.example",
      fullName: "Test Owner",
      role: "owner",
    });
    expect(fake.from).toHaveBeenCalledWith("profiles");
    expect(fake.eq).toHaveBeenCalledWith("id", "owner-id");
  });

  it("fails instead of reporting no profile when the profile query errors", async () => {
    useClient({ sub: "owner-id", queryError: "connection refused" });

    await expect(getCurrentProfile()).rejects.toThrow("Could not load the profile");
  });
});

describe("requireProfile", () => {
  beforeEach(() => {
    vi.mocked(createClient).mockReset();
  });

  it("redirects to /login without a session", async () => {
    useClient({});

    await expect(requireProfile("admin")).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("signs out a session that has no profile instead of looping back to /login", async () => {
    useClient({ sub: "orphan-id", row: null });

    await expect(requireProfile()).rejects.toThrow("NEXT_REDIRECT:/auth/sign-out");
  });

  it("sends an owner who requires the admin area to their board", async () => {
    useClient({ sub: "owner-id", row: OWNER_ROW });

    await expect(requireProfile("admin")).rejects.toThrow("NEXT_REDIRECT:/board");
  });

  it("sends the admin who requires an owner area to the admin view", async () => {
    useClient({ sub: "admin-id", row: ADMIN_ROW });

    await expect(requireProfile("owner")).rejects.toThrow("NEXT_REDIRECT:/admin");
  });

  it("returns the profile when the role matches", async () => {
    useClient({ sub: "admin-id", row: ADMIN_ROW });

    await expect(requireProfile("admin")).resolves.toMatchObject({ id: "admin-id", role: "admin" });
  });

  it("returns the profile of any role when no role is required", async () => {
    useClient({ sub: "owner-id", row: OWNER_ROW });

    await expect(requireProfile()).resolves.toMatchObject({ id: "owner-id", role: "owner" });
  });
});
