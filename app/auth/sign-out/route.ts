import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/**
 * Ends the session on this device and sends the user to /login. Reached by redirect from requireProfile when a
 * session has no profile, so it is a GET; signing out is its only effect.
 */
export async function GET(): Promise<never> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    // Local scope clears the session cookies even when the API call fails, so the redirect still lands signed out.
    console.error("Sign-out failed:", error.message);
  }
  redirect("/login");
}
