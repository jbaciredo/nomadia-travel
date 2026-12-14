"use client";

import { useDroppable } from "@dnd-kit/core";
import { type RefObject, useId } from "react";

import { BoardCard } from "@/components/board/board-card";
import type { BoardCard as Card } from "@/lib/tickets/board";
import { STATUS_LABELS, type TicketStatus } from "@/lib/tickets/status";

type Props = { status: TicketStatus; cards: Card[]; draggedRef?: RefObject<boolean> };

export function BoardColumn({ status, cards, draggedRef }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const headingId = useId();

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={headingId}
      className={`flex min-h-80 flex-col gap-2.5 rounded-[10px] p-2.5 ${
        isOver ? "bg-[#DCE3F3] outline-2 -outline-offset-2 outline-focus outline-dashed" : "bg-[#E2E5DE]"
      }`}
    >
      <div className="flex items-baseline justify-between px-1.5 pt-1 pb-0.5">
        <h2 id={headingId} className="text-base font-bold">
          {STATUS_LABELS[status]}
        </h2>
        <span className="text-[15px] font-bold text-muted tabular-nums">{cards.length}</span>
      </div>
      {cards.map((card) => (
        <BoardCard key={card.id} card={card} draggedRef={draggedRef} />
      ))}
      {cards.length === 0 && (
        <p className="rounded-lg border border-dashed border-field px-2 py-5 text-center text-sm text-muted">
          No tickets here.
        </p>
      )}
    </section>
  );
}
