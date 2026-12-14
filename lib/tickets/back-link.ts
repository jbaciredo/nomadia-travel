import type { Database } from "@/lib/database.types";

/** Where the ticket page sends each role back to. */
export function backLink(role: Database["public"]["Enums"]["app_role"]): { href: "/board" | "/admin"; label: string } {
  return role === "admin" ? { href: "/admin", label: "All tickets" } : { href: "/board", label: "Your board" };
}
