/**
 * Pure planning step of the demo-user seed: decides, for each user in the data file, whether it is created or
 * updated and what is sent to the Admin API, the profiles table and the categories table. No I/O here.
 */

export type Role = "admin" | "owner";

export type DemoUser = {
  email: string;
  fullName: string;
  role: Role;
  categorySlug: string | null;
};

export type DemoUsersFile = {
  password: string;
  users: DemoUser[];
};

export type ExistingUser = {
  id: string;
  email: string | null | undefined;
};

export type PlannedUser = {
  action: "create" | "update";
  /** Existing auth user id for "update", null for "create". */
  userId: string | null;
  email: string;
  attributes: {
    password: string;
    email_confirm: true;
    app_metadata: { role: Role };
    user_metadata: { full_name: string };
  };
  profile: { email: string; full_name: string; role: Role };
  categorySlug: string | null;
};

export function planSeed(input: {
  file: DemoUsersFile;
  existingUsers: ExistingUser[];
  categorySlugs: string[];
}): PlannedUser[] {
  const { file, existingUsers, categorySlugs } = input;

  // Validate everything first so a bad data file causes no writes at all.
  const knownSlugs = new Set(categorySlugs);
  for (const user of file.users) {
    if (user.categorySlug !== null && !knownSlugs.has(user.categorySlug)) {
      throw new Error(`Unknown category "${user.categorySlug}" for ${user.email}`);
    }
  }

  const idByEmail = new Map(
    existingUsers
      .filter((user) => user.email)
      .map((user) => [String(user.email).toLowerCase(), user.id] as const),
  );

  return file.users.map((user) => {
    const userId = idByEmail.get(user.email.toLowerCase()) ?? null;
    return {
      action: userId ? "update" : "create",
      userId,
      email: user.email,
      attributes: {
        password: file.password,
        email_confirm: true,
        app_metadata: { role: user.role },
        user_metadata: { full_name: user.fullName },
      },
      profile: { email: user.email, full_name: user.fullName, role: user.role },
      categorySlug: user.categorySlug,
    };
  });
}
