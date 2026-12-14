import "server-only";

import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

import type { Database } from "@/lib/database.types";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

/**
 * Supabase client bound to the signed-in user's session. Every query runs under RLS as that user.
 * Use it in server components, server actions and route handlers.
 */
export async function createClient() {
  const cookieStore = await cookies();
  // The auth client reads the clock (Date.now) to validate tokens: declare request-time IO for Cache Components.
  await io();

  return createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        // The no-cache headers @supabase/ssr also passes cannot be set from server components or actions: proxy.ts
        // is the refresh point and applies them (lib/supabase/proxy.ts).
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server components cannot set cookies; proxy.ts refreshes the session on every request.
        }
      },
    },
  });
}
