import { describe, expect, it } from "vitest";

import { LOGIN_PATH, proxyRedirectFor } from "@/lib/proxy-redirect";

describe("proxyRedirectFor", () => {
  it.each([
    ["/login", false, null],
    ["/login", true, "/"],
    ["/", false, "/login"],
    ["/", true, null],
    ["/admin", false, "/login"],
    ["/admin", true, null],
    ["/board", false, "/login"],
    ["/board", true, null],
  ] as const)("%s with signed-in=%s → %s", (pathname, isSignedIn, expected) => {
    expect(proxyRedirectFor(pathname, isSignedIn)).toBe(expected);
  });

  it("uses /login as the login path", () => {
    expect(LOGIN_PATH).toBe("/login");
  });
});
