/**
 * Integration check of the ticket triggers and row-level security, run against the linked project.
 * Signs in as each demo user and asserts what they can see and change. Uses fixture tickets marked with the CHECK-
 * prefix (external_id CHECK-A to CHECK-E; subject CHECK-… for admin inserts) and a temporary auth user
 * (check-temp@nomadia.example), all deleted at the end. Sign-outs use local scope so other sessions survive.
 *
 * Usage: npm run check:rls   (after db:push and seed:users; reads .env.local)
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "../lib/database.types";

type Client = SupabaseClient<Database>;
type DemoUsersFile = { password: string; users: { email: string }[] };

const FIXTURE_PREFIX = "CHECK-";
const TEMP_USER_EMAIL = "check-temp@nomadia.example";
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

const EMAILS = {
  admin: "admin@nomadia.example",
  lucia: "lucia.ferrer@nomadia.example",
  marc: "marc.oliver@nomadia.example",
  irene: "irene.salas@nomadia.example",
} as const;

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (expected in .env.local)`);
  return value;
}

const url = requiredEnv("NEXT_PUBLIC_SUPABASE_URL");
const anonKey = requiredEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
const service: Client = createClient<Database>(url, requiredEnv("SUPABASE_SERVICE_ROLE_KEY"), clientOptions);
const demo = JSON.parse(
  readFileSync(join(process.cwd(), "supabase", "seed", "demo-users.json"), "utf8"),
) as DemoUsersFile;

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `  (${detail})` : ""}`);
}

async function signIn(email: string): Promise<Client> {
  const client = createClient<Database>(url, anonKey, clientOptions);
  const { error } = await client.auth.signInWithPassword({ email, password: demo.password });
  if (error) throw new Error(`Sign-in failed for ${email}: ${error.message}`);
  return client;
}

async function profileId(email: string): Promise<string> {
  const { data, error } = await service.from("profiles").select("id").eq("email", email).single();
  if (error) throw new Error(`Profile not found for ${email}; run npm run seed:users first`);
  return data.id;
}

async function serviceTicket(id: string) {
  const { data, error } = await service.from("tickets").select("*").eq("id", id).single();
  if (error) throw error;
  return data;
}

async function visibleIds(client: Client, ids: string[]): Promise<string[]> {
  const { data, error } = await client.from("tickets").select("id").in("id", ids);
  if (error) throw error;
  return data.map((row) => row.id).sort();
}

async function emailTicketCount(client: Client): Promise<number> {
  const { count, error } = await client.from("tickets").select("id", { count: "exact", head: true });
  if (error || count === null) throw error ?? new Error("No ticket count");
  return count;
}

async function unclassifiedFixture(suffix: string): Promise<string> {
  const { data, error } = await service
    .from("tickets")
    .insert({
      source: "email",
      external_id: `${FIXTURE_PREFIX}${suffix}`,
      from_name: "Check Sender",
      from_email: "check@agency.example",
      subject: `Fixture ${suffix}`,
      body: "Fixture",
      received_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

async function cleanup(): Promise<void> {
  const byExternalId = await service.from("tickets").delete().like("external_id", `${FIXTURE_PREFIX}%`);
  const bySubject = await service.from("tickets").delete().like("subject", `${FIXTURE_PREFIX}%`);
  const error = byExternalId.error ?? bySubject.error;
  if (error) console.error("Cleanup failed:", error.message);
  const { data: users } = await service.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const temp = users?.users.find((user) => user.email === TEMP_USER_EMAIL);
  if (temp) await service.auth.admin.deleteUser(temp.id);
}

async function createFixtures(): Promise<{ a: string; b: string; c: string }> {
  const base = { source: "email" as const, from_name: "Check Sender", from_email: "check@agency.example", body: "Fixture" };
  const { data: a, error: aError } = await service
    .from("tickets")
    .insert({ ...base, external_id: `${FIXTURE_PREFIX}A`, subject: "Fixture A", received_at: new Date().toISOString() })
    .select("id")
    .single();
  if (aError) throw aError;
  const { error: classifyError } = await service
    .from("tickets")
    .update({
      category_slug: "billing",
      model_category_slug: "billing",
      model_confidence: 0.9,
      model_reason: "Fixture classified as billing",
      classification_state: "classified",
      classified_at: new Date().toISOString(),
    })
    .eq("id", a.id);
  if (classifyError) throw classifyError;
  const { data: b, error: bError } = await service
    .from("tickets")
    .insert({ ...base, external_id: `${FIXTURE_PREFIX}B`, subject: "Fixture B", received_at: new Date().toISOString() })
    .select("id")
    .single();
  if (bError) throw bError;
  const { data: c, error: cError } = await service
    .from("tickets")
    .insert({ ...base, external_id: `${FIXTURE_PREFIX}C`, subject: "Fixture C", received_at: new Date().toISOString() })
    .select("id")
    .single();
  if (cError) throw cError;
  const { error: recordError } = await service.rpc("record_classification", recording(c.id, "low_confidence"));
  if (recordError) throw recordError;
  return { a: a.id, b: b.id, c: c.id };
}

function recording(ticketId: string, state: "classified" | "low_confidence") {
  return {
    p_ticket_id: ticketId,
    p_state: state,
    p_model_category: "billing",
    p_confidence: 0.4,
    p_reason: "Fixture recorded as billing",
  };
}

async function main(): Promise<void> {
  await cleanup();
  const ids = {
    admin: await profileId(EMAILS.admin),
    lucia: await profileId(EMAILS.lucia),
    marc: await profileId(EMAILS.marc),
    irene: await profileId(EMAILS.irene),
  };
  const [admin, marc, irene] = await Promise.all([signIn(EMAILS.admin), signIn(EMAILS.marc), signIn(EMAILS.irene)]);
  const owners = await Promise.all(
    demo.users.filter((user) => user.email !== EMAILS.admin).map(async (user) => ({
      email: user.email,
      client: await signIn(user.email),
    })),
  );
  const { a, b, c } = await createFixtures();

  try {
    // Owner assignment (AC-4)
    let ticketA = await serviceTicket(a);
    check("classifying A as billing assigns Marc", ticketA.owner_id === ids.marc, `owner ${ticketA.owner_id}`);
    const ticketB = await serviceTicket(b);
    check("unclassified B has no owner", ticketB.owner_id === null);

    // Visibility (scenario 6)
    check("Irene sees neither A nor B", (await visibleIds(irene, [a, b])).length === 0);
    check("Marc sees only A", JSON.stringify(await visibleIds(marc, [a, b])) === JSON.stringify([a]));
    check("admin sees A and B", (await visibleIds(admin, [a, b])).length === 2);

    // Low confidence is never assigned: only the admin sees it
    const ticketC = await serviceTicket(c);
    check(
      "low-confidence C has a model category but no category or owner",
      ticketC.classification_state === "low_confidence" &&
        ticketC.model_category_slug === "billing" &&
        ticketC.category_slug === null &&
        ticketC.owner_id === null,
      `state ${ticketC.classification_state}, owner ${ticketC.owner_id}`,
    );
    check("admin sees C", (await visibleIds(admin, [c])).length === 1);
    for (const owner of owners) {
      check(`${owner.email} does not see C`, (await visibleIds(owner.client, [c])).length === 0);
    }

    // The admin sees every ticket; owners never see an unassigned one
    const [adminCount, serviceCount] = [await emailTicketCount(admin), await emailTicketCount(service)];
    check("admin sees every ticket", adminCount === serviceCount, `${adminCount} of ${serviceCount}`);
    for (const owner of owners) {
      const unassigned = await owner.client.from("tickets").select("id").is("category_slug", null);
      check(`${owner.email} sees no unassigned ticket`, !unassigned.error && unassigned.data.length === 0);
    }

    // What record_classification guarantees, on its own fixtures
    const d = await unclassifiedFixture("D");
    const first = await service.rpc("record_classification", recording(d, "classified"));
    let ticketD = await serviceTicket(d);
    const { data: systemEvents } = await service
      .from("ticket_events")
      .select("to_value, actor_id")
      .eq("ticket_id", d)
      .eq("event_type", "category_changed");
    check(
      "a classified result assigns Marc and logs one system event",
      first.data === "classified" &&
        ticketD.owner_id === ids.marc &&
        systemEvents?.length === 1 &&
        systemEvents[0].actor_id === null,
      `owner ${ticketD.owner_id}, events ${JSON.stringify(systemEvents)}`,
    );
    const again = await service.rpc("record_classification", { ...recording(d, "classified"), p_model_category: "bookings" });
    ticketD = await serviceTicket(d);
    check(
      "recording twice changes nothing",
      again.data === null && ticketD.category_slug === "billing" && ticketD.model_category_slug === "billing",
      `returned ${again.data}, category ${ticketD.category_slug}`,
    );
    const e = await unclassifiedFixture("E");
    await service.from("tickets").update({ category_slug: "bookings" }).eq("id", e);
    await service.rpc("record_classification", recording(e, "classified"));
    const ticketE = await serviceTicket(e);
    check(
      "a category set by the admin is kept",
      ticketE.category_slug === "bookings" && ticketE.model_category_slug === "billing",
      `category ${ticketE.category_slug}`,
    );
    const noModel = await service.from("tickets").update({ classification_state: "low_confidence" }).eq("id", b);
    check("low_confidence requires the model fields", noModel.error?.code === "23514", noModel.error?.message ?? "accepted");

    // Only the service role can record a classification
    for (const [who, client] of [["an owner", marc], ["the admin", admin]] as const) {
      const call = await client.rpc("record_classification", recording(b, "classified"));
      check(`${who} cannot call record_classification`, call.error?.code === "42501", call.error?.message ?? "no error");
    }

    // Owner moves own ticket (scenario 7, AC-5)
    const moved = await marc.from("tickets").update({ status: "in_progress" }).eq("id", a).select("status");
    check("Marc can move A to in_progress", !moved.error && moved.data?.[0]?.status === "in_progress", moved.error?.message);
    const { data: statusEvents } = await service
      .from("ticket_events")
      .select("from_value, to_value, actor_id")
      .eq("ticket_id", a)
      .eq("event_type", "status_changed");
    const statusEvent = statusEvents?.[0];
    check(
      "status change logged new → in_progress by Marc",
      statusEvents?.length === 1 &&
        statusEvent?.from_value === "new" &&
        statusEvent?.to_value === "in_progress" &&
        statusEvent?.actor_id === ids.marc,
      JSON.stringify(statusEvents),
    );
    const marcEvents = await marc.from("ticket_events").select("id").eq("ticket_id", a);
    check("Marc can read the events of his ticket", !marcEvents.error && (marcEvents.data?.length ?? 0) >= 1);
    const ireneEvents = await irene.from("ticket_events").select("id").eq("ticket_id", a);
    check("Irene cannot read the events of Marc's ticket", !ireneEvents.error && ireneEvents.data?.length === 0);

    // Tampering (scenario 8)
    const marcCategory = await marc.from("tickets").update({ category_slug: "bookings" }).eq("id", a).select("id");
    ticketA = await serviceTicket(a);
    check(
      "Marc cannot change the category of A",
      (marcCategory.error !== null || marcCategory.data?.length === 0) && ticketA.category_slug === "billing",
    );
    const ireneStatus = await irene.from("tickets").update({ status: "resolved" }).eq("id", a).select("id");
    ticketA = await serviceTicket(a);
    check(
      "Irene cannot change the status of A",
      (ireneStatus.error !== null || ireneStatus.data?.length === 0) && ticketA.status === "in_progress",
    );
    const marcOwner = await marc.from("tickets").update({ owner_id: ids.irene }).eq("id", a).select("id");
    ticketA = await serviceTicket(a);
    check("Marc cannot write owner_id directly", marcOwner.error !== null && ticketA.owner_id === ids.marc);

    // Admin corrects the category (scenario 9, AC-4, AC-5)
    const corrected = await admin.from("tickets").update({ category_slug: "bookings" }).eq("id", a).select("id");
    ticketA = await serviceTicket(a);
    check("admin can change the category of A", !corrected.error && corrected.data?.length === 1, corrected.error?.message);
    check("owner follows the new category (Lucía)", ticketA.owner_id === ids.lucia, `owner ${ticketA.owner_id}`);
    check("model category is kept (billing)", ticketA.model_category_slug === "billing");
    const { data: categoryEvents } = await service
      .from("ticket_events")
      .select("from_value, to_value, actor_id")
      .eq("ticket_id", a)
      .eq("event_type", "category_changed")
      .eq("actor_id", ids.admin);
    check(
      "category change logged billing → bookings by admin",
      categoryEvents?.length === 1 &&
        categoryEvents[0].from_value === "billing" &&
        categoryEvents[0].to_value === "bookings",
      JSON.stringify(categoryEvents),
    );
    check("Marc no longer sees A", (await visibleIds(marc, [a])).length === 0);
    const adminSubject = await admin.from("tickets").update({ subject: "Changed" }).eq("id", a).select("id");
    check("admin cannot change the original email", adminSubject.error !== null);
    const adminClear = await admin.from("tickets").update({ category_slug: null }).eq("id", a).select("id");
    ticketA = await serviceTicket(a);
    check("admin cannot clear a category", adminClear.error !== null && ticketA.category_slug === "bookings");

    // A direct owner write is overridden by the category's owner (AC-4)
    await service.from("tickets").update({ owner_id: ids.irene }).eq("id", a);
    ticketA = await serviceTicket(a);
    check("a direct owner_id write is overridden by the category's owner", ticketA.owner_id === ids.lucia, `owner ${ticketA.owner_id}`);

    // Clearing the category clears the owner (AC-4)
    await service.from("tickets").update({ category_slug: null }).eq("id", a);
    ticketA = await serviceTicket(a);
    check("clearing the category clears the owner", ticketA.owner_id === null && ticketA.model_category_slug === "billing");

    // Inserts
    // Manual tickets carry no external_id: the fixture is marked in the subject instead.
    const manual = {
      source: "manual" as const,
      from_name: "Check Sender",
      from_email: "check@agency.example",
      subject: `${FIXTURE_PREFIX}C manual`,
      body: "Fixture",
      received_at: new Date().toISOString(),
    };
    const ownerInsert = await marc.from("tickets").insert(manual).select("id");
    check("an owner cannot create tickets", ownerInsert.error !== null);
    const adminInsert = await admin.from("tickets").insert(manual).select("id");
    check("admin can create a manual unclassified ticket", !adminInsert.error && adminInsert.data?.length === 1, adminInsert.error?.message);
    const adminClassified = await admin
      .from("tickets")
      .insert({ ...manual, subject: `${FIXTURE_PREFIX}D`, category_slug: "billing" })
      .select("id");
    check("admin cannot create a ticket with a category", adminClassified.error !== null);
    const adminResolved = await admin
      .from("tickets")
      .insert({ ...manual, subject: `${FIXTURE_PREFIX}E`, status: "resolved" })
      .select("id");
    check("admin cannot create a ticket that is not new", adminResolved.error !== null);
    const adminModel = await admin
      .from("tickets")
      .insert({ ...manual, subject: `${FIXTURE_PREFIX}F`, model_confidence: 0.9 })
      .select("id");
    check("admin cannot create a ticket with model fields", adminModel.error !== null);
    const adminExternal = await admin
      .from("tickets")
      .insert({ ...manual, subject: `${FIXTURE_PREFIX}G`, external_id: `${FIXTURE_PREFIX}G` })
      .select("id");
    check("admin cannot set an external id", adminExternal.error !== null);

    // Read-only tables (AC-6)
    const eventInsert = await marc.from("ticket_events").insert({ ticket_id: b, event_type: "status_changed" });
    check("users cannot insert ticket events", eventInsert.error !== null);
    const eventDelete = await admin.from("ticket_events").delete().eq("ticket_id", a).select("id");
    check("users cannot delete ticket events", eventDelete.error !== null || eventDelete.data?.length === 0);
    const categoryUpdate = await admin.from("categories").update({ owner_id: ids.irene }).eq("slug", "billing").select("slug");
    check("users cannot change categories", categoryUpdate.error !== null || categoryUpdate.data?.length === 0);
    const profileUpdate = await marc.from("profiles").update({ role: "admin" }).eq("id", ids.marc).select("id");
    check("users cannot change profiles (no self-promotion)", profileUpdate.error !== null || profileUpdate.data?.length === 0);
    const ticketDelete = await admin.from("tickets").delete().eq("id", b).select("id");
    check("users cannot delete tickets", ticketDelete.error !== null || ticketDelete.data?.length === 0);
    const eventUpdate = await admin.from("ticket_events").update({ to_value: "tampered" }).eq("ticket_id", a).select("id");
    check("users cannot update ticket events", eventUpdate.error !== null || eventUpdate.data?.length === 0);
    const profileInsert = await admin
      .from("profiles")
      .insert({ id: ids.admin, email: "check-profile@nomadia.example", full_name: "Check", role: "owner" })
      .select("id");
    check("users cannot insert profiles", profileInsert.error !== null);
    const profileDelete = await admin.from("profiles").delete().eq("id", ids.irene).select("id");
    check("users cannot delete profiles", profileDelete.error !== null || profileDelete.data?.length === 0);
    const categoryInsert = await admin
      .from("categories")
      .insert({ slug: "check_category", name: "Check", description: "Check", sort_order: 99 })
      .select("slug");
    check("users cannot insert categories", categoryInsert.error !== null);
    const categoryDelete = await admin.from("categories").delete().eq("slug", "billing").select("slug");
    check("users cannot delete categories", categoryDelete.error !== null || categoryDelete.data?.length === 0);

    // Anonymous requests (anon key, no session) read nothing
    const anon = createClient<Database>(url, anonKey, clientOptions);
    for (const table of ["tickets", "profiles", "categories"] as const) {
      const read = await anon.from(table).select("*").limit(1);
      check(`anonymous requests cannot read ${table}`, read.error !== null || read.data?.length === 0);
    }

    // Auth users need a role set by the service role (AC-6)
    const noRole = await service.auth.admin.createUser({ email: TEMP_USER_EMAIL, password: demo.password, email_confirm: true });
    const noRoleId = noRole.data.user?.id;
    const { data: noRoleProfile } = noRoleId
      ? await service.from("profiles").select("id").eq("id", noRoleId).maybeSingle()
      : { data: null };
    if (noRoleId) await service.auth.admin.deleteUser(noRoleId);
    check("an auth user without a role gets no profile", !noRole.error && noRoleProfile === null, noRole.error?.message);
    const withRole = await service.auth.admin.createUser({
      email: TEMP_USER_EMAIL,
      password: demo.password,
      email_confirm: true,
      app_metadata: { role: "owner" },
      user_metadata: { full_name: "Check Temp" },
    });
    const tempId = withRole.data.user?.id;
    const { data: tempProfile } = tempId
      ? await service.from("profiles").select("role, full_name").eq("id", tempId).maybeSingle()
      : { data: null };
    if (tempId) await service.auth.admin.deleteUser(tempId);
    check(
      "an auth user created with a role gets its profile",
      !withRole.error && tempProfile?.role === "owner" && tempProfile.full_name === "Check Temp",
      withRole.error?.message,
    );
  } finally {
    await cleanup();
    await Promise.all([
      admin.auth.signOut({ scope: "local" }),
      marc.auth.signOut({ scope: "local" }),
      irene.auth.signOut({ scope: "local" }),
      ...owners.map((owner) => owner.client.auth.signOut({ scope: "local" })),
    ]);
  }

  const { data: leftByExternalId } = await service.from("tickets").select("id").like("external_id", `${FIXTURE_PREFIX}%`);
  const { data: leftBySubject } = await service.from("tickets").select("id").like("subject", `${FIXTURE_PREFIX}%`);
  check("fixtures removed", (leftByExternalId?.length ?? 0) + (leftBySubject?.length ?? 0) === 0);

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch(async (error: unknown) => {
  console.error("Check aborted:", error instanceof Error ? error.message : error);
  await cleanup();
  process.exit(1);
});
