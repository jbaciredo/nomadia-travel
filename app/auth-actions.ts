"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export type SignInState = { error: string | null };

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) {
    return { error: "Enter your email and password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Never echo the provider's message: it can reveal whether the account exists.
    return { error: "Invalid email or password." };
  }

  redirect("/");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  // Local scope: the demo accounts are shared, so signing out must not end other devices' sessions.
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    // Local scope clears the session cookies even when the API call fails, so /login is still the right place.
    console.error("Sign-out failed:", error.message);
  }
  redirect("/login");
}
