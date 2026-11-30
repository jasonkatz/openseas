import { DIRECTIONS, stepFrom, type AnyMove, type Cell, type Direction } from "@openseas/puzzle";

const isCell = (v: unknown): v is Cell => typeof v === "object" && v !== null && typeof (v as Cell).x === "number" && typeof (v as Cell).y === "number";
const isDirection = (v: unknown): v is Direction => typeof v === "string" && (DIRECTIONS as readonly string[]).includes(v);

/**
 * Every place a move names, in the order of its fields: what a hint points at on the board. A direction names the
 * place one step that way from the place before it, as an arrow laid on a tile points at its neighbour.
 */
export function cellsOf(move: AnyMove | null): Cell[] {
  const cells: Cell[] = [];
  for (const [k, v] of Object.entries(move ?? {})) {
    if (k === "move") continue;
    if (isCell(v)) cells.push(v);
    else if (Array.isArray(v)) cells.push(...v.filter(isCell));
    else if (isDirection(v) && cells.length > 0) cells.push(stepFrom(cells.at(-1)!, v));
  }
  return cells;
}
