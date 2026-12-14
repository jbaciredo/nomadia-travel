import type { Metadata } from "next";

export const metadata: Metadata = { title: "All tickets · Nomadia support desk" };

export default function AdminPage() {
  return <h1 className="text-[32px] leading-tight font-extrabold tracking-tight">All tickets</h1>;
}
