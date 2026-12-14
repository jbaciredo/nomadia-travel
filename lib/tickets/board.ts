import { isTicketStatus, type TicketStatus } from "@/lib/tickets/status";

export type BoardCard = {
  id: string;
  externalId: string | null;
  subject: string;
  fromName: string;
  fromEmail: string;
  /** ISO timestamp, used for ordering. */
  receivedAt: string;
  receivedLabel: string;
  status: TicketStatus;
};

export type BoardColumns = Record<TicketStatus, BoardCard[]>;

function newestFirst(a: BoardCard, b: BoardCard): number {
  return Date.parse(b.receivedAt) - Date.parse(a.receivedAt) || a.id.localeCompare(b.id);
}

export function groupByStatus(cards: BoardCard[]): BoardColumns {
  const columns: BoardColumns = { new: [], in_progress: [], waiting_customer: [], resolved: [] };
  for (const card of [...cards].sort(newestFirst)) columns[card.status].push(card);
  return columns;
}

export function moveCard<Card extends { id: string; status: TicketStatus }>(
  cards: Card[],
  move: { id: string; status: TicketStatus },
): Card[] {
  return cards.map((card) => (card.id === move.id ? { ...card, status: move.status } : card));
}

/** The status a drop should save, or null when the drop changes nothing. */
export function statusForDrop(current: TicketStatus, overId: string | number | null): TicketStatus | null {
  return isTicketStatus(overId) && overId !== current ? overId : null;
}
