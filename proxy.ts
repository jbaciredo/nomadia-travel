import { NextResponse, type NextRequest } from "next/server";

import { proxyRedirectFor } from "@/lib/proxy-redirect";
import { updateSession } from "@/lib/supabase/proxy";

/** Headers set by @supabase/ssr on a session refresh; a redirect must keep them so it is never cached. */
const SESSION_HEADERS = ["cache-control", "expires", "pragma"] as const;

/** Refreshes the session on every request and sends anonymous visitors to /login. Roles are checked in layouts. */
export async function proxy(request: NextRequest) {
  const { response, isSignedIn } = await updateSession(request);
  const target = proxyRedirectFor(request.nextUrl.pathname, isSignedIn);
  if (!target) {
    return response;
  }

  // 303 for non-GET (e.g. a server action) so the browser follows with a GET instead of replaying the request.
  const status = request.method === "GET" || request.method === "HEAD" ? 307 : 303;
  const redirect = NextResponse.redirect(new URL(target, request.url), status);

  // Keep the refreshed session cookies and their no-cache headers on the redirect.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  SESSION_HEADERS.forEach((name) => {
    const value = response.headers.get(name);
    if (value !== null) redirect.headers.set(name, value);
  });
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
