import type { Database } from "@/lib/database.types";
import { formatShortDate } from "@/lib/tickets/format-date";
import { isTicketStatus, STATUS_LABELS } from "@/lib/tickets/status";

export type TimelineEntry = { key: string; text: string; meta: string; at: string };

type TimelineInput = {
  ticket: {
    source: Database["public"]["Enums"]["ticket_source"];
    receivedAt: string;
    createdAt: string;
    classifiedAt: string | null;
  };
  events: {
    id: number;
    eventType: Database["public"]["Enums"]["ticket_event_type"];
    fromValue: string | null;
    toValue: string | null;
    actorId: string | null;
    createdAt: string;
  }[];
  actorNames: Record<string, string>;
  categoryNames: Record<string, string>;
};

const statusLabel = (value: string | null) => (isTicketStatus(value) ? STATUS_LABELS[value] : (value ?? "none"));

/** The ticket's history, newest first: stored events plus the lines derived from the ticket's own dates. */
export function buildTimeline({ ticket, events, actorNames, categoryNames }: TimelineInput): TimelineEntry[] {
  const categoryName = (slug: string | null) => (slug === null ? "none" : (categoryNames[slug] ?? slug));
  const entry = (key: string, text: string, actor: string, at: string): TimelineEntry => ({
    key,
    text,
    meta: `${actor}, ${formatShortDate(at)}`,
    at,
  });

  const stored = events.map((event) => {
    let text: string;
    if (event.eventType === "status_changed") {
      text = `Status changed from ${statusLabel(event.fromValue)} to ${statusLabel(event.toValue)}`;
    } else if (event.fromValue === null) {
      text = `Category set to ${categoryName(event.toValue)}`;
    } else {
      text = `Category changed from ${categoryName(event.fromValue)} to ${categoryName(event.toValue)}`;
    }
    const actor = event.actorId === null ? "System" : (actorNames[event.actorId] ?? "Unknown user");
    return entry(`event-${event.id}`, text, actor, event.createdAt);
  });

  const derived: TimelineEntry[] = [];
  if (ticket.classifiedAt) derived.push(entry("classified", "Classified", "Classifier", ticket.classifiedAt));
  derived.push(
    ticket.source === "manual"
      ? entry("created", "Created manually", "System", ticket.createdAt)
      : entry("received", "Received", "System", ticket.receivedAt),
  );

  // The sort is stable, so on equal times stored events stay before derived lines.
  return [...stored, ...derived].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
