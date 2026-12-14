import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { Database } from "@/lib/database.types";
import type { BoardCard } from "@/lib/tickets/board";
import { formatLongDate, formatShortDate } from "@/lib/tickets/format-date";
import { type SlipView, slipView } from "@/lib/tickets/slip";
import type { TicketStatus } from "@/lib/tickets/status";
import { buildTimeline, type TimelineEntry } from "@/lib/tickets/timeline";

type Client = SupabaseClient<Database>;

export type BoardData = { categories: { slug: string; name: string }[]; cards: BoardCard[] };

export type DetailTicket = {
  id: string;
  externalId: string | null;
  source: Database["public"]["Enums"]["ticket_source"];
  fromName: string;
  fromEmail: string;
  subject: string;
  body: string;
  status: TicketStatus;
  receivedLabelLong: string;
  receivedAt: string;
  createdAt: string;
  classifiedAt: string | null;
};

export type TicketDetail = { ticket: DetailTicket; slip: SlipView; timeline: TimelineEntry[] };

/** The owner's categories and tickets. RLS already limits the rows; the owner filter is defence in depth. */
export async function loadBoard(supabase: Client, ownerId: string): Promise<BoardData> {
  const [categories, tickets] = await Promise.all([
    supabase.from("categories").select("slug, name").eq("owner_id", ownerId).order("sort_order"),
    supabase
      .from("tickets")
      .select("id, external_id, subject, from_name, from_email, received_at, status")
      .eq("owner_id", ownerId)
      .order("received_at", { ascending: false }),
  ]);
  if (categories.error || tickets.error) throw new Error("Could not load the board");

  return {
    categories: categories.data,
    cards: tickets.data.map((row) => ({
      id: row.id,
      externalId: row.external_id,
      subject: row.subject,
      fromName: row.from_name,
      fromEmail: row.from_email,
      receivedAt: row.received_at,
      receivedLabel: formatShortDate(row.received_at),
      status: row.status,
    })),
  };
}

/** A ticket with its routing slip and history, or null when it does not exist or the user cannot read it. */
export async function loadTicketDetail(supabase: Client, ticketId: string): Promise<TicketDetail | null> {
  if (!z.uuid().safeParse(ticketId).success) return null;

  const { data: row, error } = await supabase.from("tickets").select("*").eq("id", ticketId).maybeSingle();
  if (error) throw new Error("Could not load the ticket");
  if (!row) return null;

  const [events, categories, profiles] = await Promise.all([
    supabase
      .from("ticket_events")
      .select("id, event_type, from_value, to_value, actor_id, created_at")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: false }),
    supabase.from("categories").select("slug, name"),
    supabase.from("profiles").select("id, full_name"),
  ]);
  if (events.error || categories.error || profiles.error) throw new Error("Could not load the ticket");

  const categoryNames = Object.fromEntries(categories.data.map((category) => [category.slug, category.name]));
  const profileNames = Object.fromEntries(profiles.data.map((profile) => [profile.id, profile.full_name]));

  const ticket: DetailTicket = {
    id: row.id,
    externalId: row.external_id,
    source: row.source,
    fromName: row.from_name,
    fromEmail: row.from_email,
    subject: row.subject,
    body: row.body,
    status: row.status,
    receivedLabelLong: formatLongDate(row.received_at),
    receivedAt: row.received_at,
    createdAt: row.created_at,
    classifiedAt: row.classified_at,
  };

  return {
    ticket,
    slip: slipView(row, categoryNames, row.owner_id ? (profileNames[row.owner_id] ?? null) : null),
    timeline: buildTimeline({
      ticket,
      events: events.data.map((event) => ({
        id: event.id,
        eventType: event.event_type,
        fromValue: event.from_value,
        toValue: event.to_value,
        actorId: event.actor_id,
        createdAt: event.created_at,
      })),
      actorNames: profileNames,
      categoryNames,
    }),
  };
}
