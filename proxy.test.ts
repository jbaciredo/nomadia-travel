import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { proxy } from "./proxy";
import { updateSession } from "@/lib/supabase/proxy";

vi.mock("@/lib/supabase/proxy", () => ({ updateSession: vi.fn() }));

const REFRESHED_COOKIE = "sb-test-auth-token";
const NO_CACHE = "private, no-cache, no-store, must-revalidate, max-age=0";

/** What updateSession returns after a refresh: new cookies plus the no-cache headers Supabase requires. */
function sessionResult(isSignedIn: boolean) {
  const response = NextResponse.next();
  response.cookies.set(REFRESHED_COOKIE, "refreshed");
  response.headers.set("Cache-Control", NO_CACHE);
  response.headers.set("Expires", "0");
  response.headers.set("Pragma", "no-cache");
  return { response, isSignedIn };
}

function request(path: string, method = "GET") {
  return new NextRequest(new URL(path, "http://localhost:3000"), { method });
}

function expectSessionCarried(response: Response & { cookies?: NextResponse["cookies"] }) {
  expect((response as NextResponse).cookies.get(REFRESHED_COOKIE)?.value).toBe("refreshed");
  expect(response.headers.get("cache-control")).toBe(NO_CACHE);
  expect(response.headers.get("expires")).toBe("0");
  expect(response.headers.get("pragma")).toBe("no-cache");
}

describe("proxy", () => {
  beforeEach(() => {
    vi.mocked(updateSession).mockReset();
  });

  it("redirects an anonymous request for a protected page to /login, keeping the refreshed session", async () => {
    vi.mocked(updateSession).mockResolvedValue(sessionResult(false));

    const response = await proxy(request("/admin"));

    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/login");
    expectSessionCarried(response);
  });

  it("redirects a signed-in user away from /login to /, keeping the refreshed session", async () => {
    vi.mocked(updateSession).mockResolvedValue(sessionResult(true));

    const response = await proxy(request("/login"));

    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/");
    expectSessionCarried(response);
  });

  it("redirects a non-GET request with 303 so the browser does not replay it", async () => {
    vi.mocked(updateSession).mockResolvedValue(sessionResult(false));

    const response = await proxy(request("/board", "POST"));

    expect(response.status).toBe(303);
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/login");
  });

  it("lets a signed-in request through with the session response", async () => {
    const session = sessionResult(true);
    vi.mocked(updateSession).mockResolvedValue(session);

    const response = await proxy(request("/board"));

    expect(response).toBe(session.response);
  });
});
