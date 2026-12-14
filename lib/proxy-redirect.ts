/** Login gate rules applied by proxy.ts. Pure: no Next.js or Supabase imports. Roles are checked in layouts. */

export const LOGIN_PATH = "/login";

/** Where the proxy should redirect this request, or null to let it through. */
export function proxyRedirectFor(pathname: string, isSignedIn: boolean): "/" | "/login" | null {
  if (pathname === LOGIN_PATH) {
    return isSignedIn ? "/" : null;
  }
  return isSignedIn ? null : LOGIN_PATH;
}
