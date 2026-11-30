import type { AnyMove, Cell } from "@openseas/puzzle";

const isCell = (v: unknown): v is Cell => typeof v === "object" && v !== null && typeof (v as Cell).x === "number" && typeof (v as Cell).y === "number";

/** Every place a move names, in the order of its fields: what a hint points at on the board. */
export const cellsOf = (move: AnyMove | null): Cell[] => (move ? Object.entries(move).flatMap(([k, v]) => (k === "move" ? [] : isCell(v) ? [v] : Array.isArray(v) ? v.filter(isCell) : [])) : []);
