import { describe, expect, it } from "vitest";

import { planSeed, type DemoUsersFile } from "./seed-plan";

const CATEGORY_SLUGS = ["bookings", "billing", "on_site_incidents", "tech_support"];

const file: DemoUsersFile = {
  password: "test-demo-password",
  users: [
    { email: "admin@nomadia.example", fullName: "Test Admin", role: "admin", categorySlug: null },
    { email: "ana.owner@nomadia.example", fullName: "Ana Owner", role: "owner", categorySlug: "bookings" },
    { email: "bea.owner@nomadia.example", fullName: "Bea Owner", role: "owner", categorySlug: "billing" },
    { email: "cai.owner@nomadia.example", fullName: "Cai Owner", role: "owner", categorySlug: "on_site_incidents" },
    { email: "dan.owner@nomadia.example", fullName: "Dan Owner", role: "owner", categorySlug: "tech_support" },
  ],
};

describe("planSeed", () => {
  it("updates users that already exist (case-insensitive email) and creates the rest", () => {
    const plan = planSeed({
      file,
      existingUsers: [
        { id: "existing-admin-id", email: "ADMIN@nomadia.example" },
        { id: "someone-else", email: "other@agency.example" },
      ],
      categorySlugs: CATEGORY_SLUGS,
    });

    expect(plan.map((user) => [user.email, user.action, user.userId])).toEqual([
      ["admin@nomadia.example", "update", "existing-admin-id"],
      ["ana.owner@nomadia.example", "create", null],
      ["bea.owner@nomadia.example", "create", null],
      ["cai.owner@nomadia.example", "create", null],
      ["dan.owner@nomadia.example", "create", null],
    ]);
  });

  it("builds the Admin API attributes, the profile row and the category link of each user", () => {
    const [admin, owner] = planSeed({ file, existingUsers: [], categorySlugs: CATEGORY_SLUGS });

    expect(admin.attributes).toEqual({
      password: "test-demo-password",
      email_confirm: true,
      app_metadata: { role: "admin" },
      user_metadata: { full_name: "Test Admin" },
    });
    expect(admin.profile).toEqual({ email: "admin@nomadia.example", full_name: "Test Admin", role: "admin" });
    expect(admin.categorySlug).toBeNull();

    expect(owner.attributes.app_metadata).toEqual({ role: "owner" });
    expect(owner.profile).toEqual({ email: "ana.owner@nomadia.example", full_name: "Ana Owner", role: "owner" });
    expect(owner.categorySlug).toBe("bookings");
  });

  it("gives every user the shared password, a confirmed email, its role and its full name", () => {
    const plan = planSeed({ file, existingUsers: [], categorySlugs: CATEGORY_SLUGS });

    plan.forEach((planned, index) => {
      const source = file.users[index];
      expect(planned.attributes).toEqual({
        password: "test-demo-password",
        email_confirm: true,
        app_metadata: { role: source.role },
        user_metadata: { full_name: source.fullName },
      });
    });
  });

  it("plans only updates when every demo user exists (re-running the seed)", () => {
    const existingUsers = file.users.map((user, index) => ({ id: `id-${index}`, email: user.email }));
    const plan = planSeed({ file, existingUsers, categorySlugs: CATEGORY_SLUGS });

    expect(plan.every((user) => user.action === "update")).toBe(true);
    expect(plan.map((user) => user.userId)).toEqual(["id-0", "id-1", "id-2", "id-3", "id-4"]);
  });

  it("plans only creates on an empty project", () => {
    const plan = planSeed({ file, existingUsers: [], categorySlugs: CATEGORY_SLUGS });

    expect(plan.every((user) => user.action === "create" && user.userId === null)).toBe(true);
  });

  it("fails before planning anything when a category slug is unknown", () => {
    const broken: DemoUsersFile = {
      ...file,
      users: [...file.users, { email: "eve.owner@nomadia.example", fullName: "Eve Owner", role: "owner", categorySlug: "billingz" }],
    };

    expect(() => planSeed({ file: broken, existingUsers: [], categorySlugs: CATEGORY_SLUGS })).toThrow(
      'Unknown category "billingz" for eve.owner@nomadia.example',
    );
  });
});
