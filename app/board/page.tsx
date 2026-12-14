import type { Metadata } from "next";

import { Board } from "@/components/board/board";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadBoard } from "@/lib/tickets/queries";

export const metadata: Metadata = { title: "Your board · Nomadia support desk" };

// A layout's opt-out does not cover its pages: this one loads the owner's tickets on every request.
export const instant = false;

export default async function BoardPage() {
  const profile = await requireProfile("owner");
  const { categories, cards } = await loadBoard(await createClient(), profile.id);

  return <Board categories={categories} cards={cards} />;
}
