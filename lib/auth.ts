import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import type { Database } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";

export type Role = Database["public"]["Enums"]["app_role"];

export type CurrentProfile = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
};

type SessionState = { userId: string | null; profile: CurrentProfile | null };

/** The session's user id and profile. A failing profile query throws: it is not the same as "no profile". */
const loadSession = cache(async (): Promise<SessionState> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub ?? null;
  if (!userId) return { userId: null, profile: null };

  const { data: row, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error("Could not load the profile");
  if (!row) return { userId, profile: null };

  return { userId, profile: { id: row.id, email: row.email, fullName: row.full_name, role: row.role } };
});

/** The signed-in user's profile, or null when there is no valid session or no profile. Cached per request. */
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  return (await loadSession()).profile;
}

/**
 * Returns the current profile or redirects: to /login without a session, to /auth/sign-out for a session without
 * a profile (ending it avoids a /login ↔ / loop), and to the user's own area when a specific role is required and
 * the user has the other one.
 */
export async function requireProfile(role?: Role): Promise<CurrentProfile> {
  const { userId, profile } = await loadSession();
  if (!userId) redirect("/login");
  if (!profile) redirect("/auth/sign-out");
  if (role && profile.role !== role) redirect(homePathFor(profile.role));
  return profile;
}

export function homePathFor(role: Role): "/admin" | "/board" {
  return role === "admin" ? "/admin" : "/board";
}
