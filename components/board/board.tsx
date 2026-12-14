"use client";

import {
  type Active,
  type Announcements,
  type CollisionDetection,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  type Over,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useRouter } from "next/navigation";
import { useRef } from "react";

import { BoardColumn } from "@/components/board/board-column";
import { columnKeyboardCoordinates } from "@/components/board/keyboard-coordinates";
import { useStatusMoves } from "@/components/tickets/use-status-moves";
import { type BoardCard, groupByStatus, statusForDrop } from "@/lib/tickets/board";
import { categoryStyle } from "@/lib/tickets/category-style";
import { isTicketStatus, STATUS_LABELS, TICKET_STATUSES } from "@/lib/tickets/status";

type Props = { categories: { slug: string; name: string }[]; cards: BoardCard[] };

// The pointer decides while there is one; keyboard drags have none and use the card's rectangle.
const collisionDetection: CollisionDetection = (args) => {
  const underPointer = pointerWithin(args);
  return underPointer.length > 0 ? underPointer : rectIntersection(args);
};

const subjectOf = (active: Active) => `"${active.data.current?.subject ?? "Ticket"}"`;
const columnOf = (over: Over | null) => (over && isTicketStatus(over.id) ? STATUS_LABELS[over.id] : null);

const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${subjectOf(active)}.`,
  onDragOver: ({ active, over }) => {
    const column = columnOf(over);
    return column ? `${subjectOf(active)} is over ${column}.` : `${subjectOf(active)} is not over a column.`;
  },
  onDragEnd: ({ active, over }) => {
    const column = over?.id === active.data.current?.status ? null : columnOf(over);
    return column ? `${subjectOf(active)} moved to ${column}.` : `${subjectOf(active)} was not moved.`;
  },
  onDragCancel: () => "Move cancelled.",
};

const screenReaderInstructions = {
  draggable:
    "Press Space to pick up a ticket, use the arrow keys to move it between columns, Space or Enter to drop it and " +
    "Escape to cancel. Press Enter on a ticket you are not moving to open it.",
};

export function Board({ categories, cards }: Props) {
  const router = useRouter();
  // A ticket reassigned meanwhile has to leave the board.
  const { cards: shown, move, error } = useStatusMoves(cards, { onUnassigned: () => router.refresh() });
  const columns = groupByStatus(shown);
  const draggedRef = useRef(false);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    // Enter opens a card, so it does not start a drag; during one it drops, instead of following the link.
    useSensor(KeyboardSensor, {
      coordinateGetter: columnKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape", "Tab"], end: ["Space", "Enter"] },
    }),
  );

  const count = shown.length;
  const title = categories.map((category) => category.name).join(" · ") || "Your board";
  const summary =
    count === 0
      ? "No tickets assigned to you yet."
      : `${count} ${count === 1 ? "ticket" : "tickets"} assigned to you. Drag a card to change its status.`;

  return (
    <>
      <div className="flex items-center gap-3.5">
        {categories[0] && (
          <span aria-hidden="true" className={`h-11 w-3 rounded-[3px] ${categoryStyle(categories[0].slug).bar}`} />
        )}
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] leading-tight font-extrabold tracking-tight">{title}</h1>
          <p className="text-base text-muted">{summary}</p>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-danger bg-on-site-tint px-4 py-3 font-semibold text-danger">
          {error}
        </p>
      )}

      <DndContext
        // A fixed id keeps the generated aria ids equal on the server and the client.
        id="board"
        sensors={sensors}
        collisionDetection={collisionDetection}
        accessibility={{ announcements, screenReaderInstructions }}
        onDragStart={() => {
          draggedRef.current = true;
        }}
        onDragEnd={({ active, over }) => {
          const card = shown.find((candidate) => candidate.id === active.id);
          const status = card && statusForDrop(card.status, over?.id ?? null);
          if (card && status) move(card.id, status);
        }}
      >
        <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] items-start gap-4">
          {TICKET_STATUSES.map((status) => (
            <BoardColumn key={status} status={status} cards={columns[status]} draggedRef={draggedRef} />
          ))}
        </div>
      </DndContext>
    </>
  );
}
