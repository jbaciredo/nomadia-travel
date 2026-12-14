import { describe, expect, it } from "vitest";

import { nextColumnPoint } from "@/components/board/keyboard-coordinates";

// Four columns side by side, as the droppable rects in status order.
const columns = [0, 300, 600, 900].map((left) => ({ left, top: 100, width: 280, height: 400 }));
const inSecond = { x: 320, y: 200 };

describe("nextColumnPoint", () => {
  it.each(["ArrowRight", "ArrowDown"])("moves to the next column on %s", (code) => {
    expect(nextColumnPoint(code, columns, inSecond)).toEqual({ x: 612, y: 148 });
  });

  it.each(["ArrowLeft", "ArrowUp"])("moves to the previous column on %s", (code) => {
    expect(nextColumnPoint(code, columns, inSecond)).toEqual({ x: 12, y: 148 });
  });

  it("starts from the nearest column when the point is between columns", () => {
    expect(nextColumnPoint("ArrowRight", columns, { x: 292, y: 148 })).toEqual({ x: 612, y: 148 });
  });

  it("works when the columns are stacked", () => {
    const stacked = [0, 500].map((top) => ({ left: 0, top, width: 300, height: 400 }));

    expect(nextColumnPoint("ArrowDown", stacked, { x: 12, y: 48 })).toEqual({ x: 12, y: 548 });
  });

  it.each([
    ["past the last column", "ArrowRight", { x: 912, y: 148 }],
    ["before the first column", "ArrowLeft", { x: 12, y: 148 }],
    ["on another key", "KeyA", inSecond],
  ])("keeps the position %s", (_case, code, current) => {
    expect(nextColumnPoint(code, columns, current)).toBeUndefined();
  });

  it("keeps the position when there are no columns", () => {
    expect(nextColumnPoint("ArrowRight", [], inSecond)).toBeUndefined();
  });
});
