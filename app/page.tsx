import { redirect } from "next/navigation";

import { homePathFor, requireProfile } from "@/lib/auth";

// Auth gating needs the request's cookies before anything renders, so there is no static shell to prerender.
export const instant = false;

/** Entry point: sends each user to the area of their role. */
export default async function Home() {
  const profile = await requireProfile();
  redirect(homePathFor(profile.role));
}
