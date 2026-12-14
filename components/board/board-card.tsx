"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import Link from "next/link";
import type { RefObject } from "react";

import type { BoardCard as Card } from "@/lib/tickets/board";

/** A draggable card that is also the link to its ticket. `draggedRef` is set when a drag starts and cleared by the next press. */
export function BoardCard({ card, draggedRef }: { card: Card; draggedRef?: RefObject<boolean> }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: card.id,
    data: { status: card.status, subject: card.subject },
    // It stays a link for assistive technology; the default role would announce a button.
    attributes: { role: "link" },
  });

  return (
    <Link
      href={`/tickets/${card.id}`}
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      // The browser's own link dragging would compete with the drag sensors.
      draggable={false}
      onPointerDownCapture={() => {
        if (draggedRef) draggedRef.current = false;
      }}
      // The click that ends a drag, however late, comes without a new press. Keyboard clicks (detail 0) still open.
      onClickCapture={(event) => {
        if (draggedRef?.current && event.detail > 0) event.preventDefault();
      }}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={`flex touch-manipulation select-none flex-col gap-2.5 rounded-lg border border-rule px-3.5 pt-3.5 pb-3 [-webkit-touch-callout:none] ${
        card.status === "resolved" ? "bg-[#F6F7F3]" : "bg-white"
      } ${isDragging ? "relative z-10 cursor-grabbing shadow-lg" : "cursor-grab hover:border-[#8C948A]"}`}
    >
      <span className="text-base leading-snug font-bold [overflow-wrap:anywhere]">{card.subject}</span>
      <span className="flex flex-col gap-px">
        <span className="text-sm font-semibold text-ink-soft">{card.fromName}</span>
        <span className="text-[13px] text-muted [overflow-wrap:anywhere]">{card.fromEmail}</span>
      </span>
      <span className="flex items-center justify-between border-t border-rule-soft pt-2 text-[13px] text-muted tabular-nums">
        <span>{card.receivedLabel}</span>
        <span>{card.externalId}</span>
      </span>
    </Link>
  );
}
