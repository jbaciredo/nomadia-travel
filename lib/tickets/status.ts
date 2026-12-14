import type { Database } from "@/lib/database.types";

/** Ticket statuses in board column order. */
export const TICKET_STATUSES = [
  "new",
  "in_progress",
  "waiting_customer",
  "resolved",
] as const satisfies readonly Database["public"]["Enums"]["ticket_status"][];

export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const STATUS_LABELS: Record<TicketStatus, string> = {
  new: "New",
  in_progress: "In progress",
  waiting_customer: "Waiting on customer",
  resolved: "Resolved",
};

export function isTicketStatus(value: unknown): value is TicketStatus {
  return TICKET_STATUSES.some((status) => status === value);
}
