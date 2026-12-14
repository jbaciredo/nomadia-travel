import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { updateSession } from "@/lib/supabase/proxy";

vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));
vi.mock("@/lib/supabase/env", () => ({
  supabaseUrl: "https://project.supabase.example",
  supabaseAnonKey: "test-anon-key",
}));

const NO_CACHE_HEADERS = {
  "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
  Expires: "0",
  Pragma: "no-cache",
};

/** Fakes the Supabase client: getClaims optionally refreshes the session through the cookie adapter, as the SDK does. */
function useClaims(sub: string | null, refresh: boolean) {
  vi.mocked(createServerClient).mockImplementation((_url, _key, options) => {
    const cookies = options.cookies as CookieMethodsServer;
    const getClaims = async () => {
      if (refresh) {
        await cookies.setAll?.(
          [{ name: "sb-test-auth-token", value: "refreshed", options: { path: "/" } }],
          NO_CACHE_HEADERS,
        );
      }
      return { data: sub ? { claims: { sub } } : null, error: null };
    };
    // The fake only implements what updateSession calls.
    return { auth: { getClaims } } as unknown as ReturnType<typeof createServerClient>;
  });
}

function request() {
  return new NextRequest(new URL("/board", "http://localhost:3000"));
}

describe("updateSession", () => {
  beforeEach(() => {
    vi.mocked(createServerClient).mockReset();
  });

  it("writes refreshed cookies to the request and the response, and the no-cache headers to the response", async () => {
    useClaims("user-id", true);
    const req = request();

    const { response, isSignedIn } = await updateSession(req);

    expect(isSignedIn).toBe(true);
    expect(req.cookies.get("sb-test-auth-token")?.value).toBe("refreshed");
    expect(response.cookies.get("sb-test-auth-token")?.value).toBe("refreshed");
    expect(response.headers.get("cache-control")).toBe(NO_CACHE_HEADERS["Cache-Control"]);
    expect(response.headers.get("expires")).toBe("0");
    expect(response.headers.get("pragma")).toBe("no-cache");
  });

  it("reports an anonymous request when there are no claims and adds no session headers", async () => {
    useClaims(null, false);

    const { response, isSignedIn } = await updateSession(request());

    expect(isSignedIn).toBe(false);
    expect(response.headers.get("cache-control")).toBeNull();
  });
});
