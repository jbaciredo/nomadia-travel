import type { Metadata } from "next";

export const metadata: Metadata = { title: "Your board · Nomadia support desk" };

export default function BoardPage() {
  return <h1 className="text-[32px] leading-tight font-extrabold tracking-tight">Your board</h1>;
}
