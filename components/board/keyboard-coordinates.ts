import type { KeyboardCoordinateGetter } from "@dnd-kit/core";

import { TICKET_STATUSES } from "@/lib/tickets/status";

type Rect = { left: number; top: number; width: number; height: number };
type Point = { x: number; y: number };

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
const INSET = { x: 12, y: 48 };

function distanceTo(rect: Rect, point: Point): number {
  const dx = Math.max(rect.left - point.x, 0, point.x - (rect.left + rect.width));
  const dy = Math.max(rect.top - point.y, 0, point.y - (rect.top + rect.height));
  return Math.hypot(dx, dy);
}

/**
 * Where an arrow key takes the dragged card: the top of the next or previous column. `columns` are in status order and
 * `current` is the card's top-left corner. Undefined keeps the card where it is.
 */
export function nextColumnPoint(code: string, columns: Rect[], current: Point): Point | undefined {
  if (!(code in STEPS) || columns.length === 0) return undefined;

  // The card's column is the nearest one to its corner: the card may be slightly outside it.
  const distances = columns.map((column) => distanceTo(column, current));
  const index = distances.indexOf(Math.min(...distances));
  const target = columns[index + STEPS[code]];

  return target && { x: target.left + INSET.x, y: target.top + INSET.y };
}

export const columnKeyboardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  const { collisionRect, droppableRects } = context;
  if (!collisionRect) return;

  const columns = TICKET_STATUSES.flatMap((status) => droppableRects.get(status) ?? []);
  const point = nextColumnPoint(event.code, columns, { x: collisionRect.left, y: collisionRect.top });
  // Arrows would otherwise scroll the page.
  if (event.code in STEPS) event.preventDefault();
  return point;
};
