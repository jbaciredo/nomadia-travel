/**
 * Creates or updates the five demo users, their profiles and the category → owner links.
 * Idempotent: running it again updates the same users and creates nothing new.
 * The decisions are made by planSeed (scripts/seed-plan.ts); this script only performs the network calls.
 *
 * Usage: npm run seed:users   (reads .env.local)
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "../lib/database.types";
import { planSeed, type DemoUsersFile } from "./seed-plan";

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set (expected in .env.local)`);
  }
  return value;
}

async function main(): Promise<void> {
  const supabase = createClient<Database>(
    requiredEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requiredEnv("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );

  const file = JSON.parse(
    readFileSync(join(process.cwd(), "supabase", "seed", "demo-users.json"), "utf8"),
  ) as DemoUsersFile;

  const { data: list, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) throw listError;

  const { data: categories, error: categoriesError } = await supabase.from("categories").select("slug");
  if (categoriesError) throw categoriesError;

  const plan = planSeed({
    file,
    existingUsers: list.users.map((user) => ({ id: user.id, email: user.email })),
    categorySlugs: categories.map((category) => category.slug),
  });

  for (const planned of plan) {
    let userId = planned.userId;

    if (planned.action === "update" && userId) {
      const { error } = await supabase.auth.admin.updateUserById(userId, planned.attributes);
      if (error) throw error;
    } else {
      const { data, error } = await supabase.auth.admin.createUser({ email: planned.email, ...planned.attributes });
      if (error) throw error;
      userId = data.user.id;
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .upsert({ id: userId, ...planned.profile }, { onConflict: "id" });
    if (profileError) throw profileError;

    if (planned.categorySlug) {
      const { error: categoryError } = await supabase
        .from("categories")
        .update({ owner_id: userId })
        .eq("slug", planned.categorySlug);
      if (categoryError) throw categoryError;
    }

    const role = planned.profile.role;
    const label = planned.action === "create" ? "created" : "updated";
    console.log(`${label.padEnd(7)} ${planned.email} (${role}${planned.categorySlug ? `, ${planned.categorySlug}` : ""})`);
  }
}

main().catch((error: unknown) => {
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
