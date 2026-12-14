"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";

import { updateTicketStatus } from "@/app/tickets/actions";
import { moveCard } from "@/lib/tickets/board";
import type { TicketStatus } from "@/lib/tickets/status";

type Options = {
  action?: typeof updateTicketStatus;
  /** Called when the ticket turns out to belong to someone else now: the action does not refresh the page then. */
  onUnassigned?: () => void;
};

/**
 * Status changes shown before they are saved. The optimistic state falls back to `cards` when the action ends: the
 * page is refreshed with the server's data, so a saved move stays and a failed one returns to its column.
 */
export function useStatusMoves<Card extends { id: string; status: TicketStatus }>(
  cards: Card[],
  { action = updateTicketStatus, onUnassigned }: Options = {},
) {
  const router = useRouter();
  const [optimisticCards, applyMove] = useOptimistic(cards, moveCard<Card>);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [unassigned, setUnassigned] = useState(false);

  function move(id: string, status: TicketStatus) {
    const card = optimisticCards.find((candidate) => candidate.id === id);
    if (!card || card.status === status) return;

    // Outside the transition, so the old message goes away now and not when the save ends.
    setError(null);
    setUnassigned(false);
    startTransition(async () => {
      applyMove({ id, status });
      try {
        const result = await action(id, status);
        if (result.ok) return;
        setError(result.error);
        if (result.unassigned) {
          setUnassigned(true);
          onUnassigned?.();
        }
      } catch {
        // The request itself failed (offline, server error): there is no result to read.
        setError("The status could not be saved.");
        // The change may have been saved, or the session may have ended: ask the server. Not while offline, where
        // a refresh would replace the page with the browser's error.
        if (navigator.onLine) router.refresh();
      }
    });
  }

  return { cards: optimisticCards, move, error, unassigned, pending };
}
