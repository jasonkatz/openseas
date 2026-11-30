// A board file's one line (ADR 0109 decision 3): `export default board(document, [parts])`, the twin of a rules
// file's `rules(document, [parts])`.
import type { Document } from "@openseas/puzzle";
import type { BoardDef, BoardPart } from "./types.js";

/** A board part, written the same way a stock one is. */
export const part = <S = undefined>(p: BoardPart<S>): BoardPart<S> => p;

/**
 * A board: the document it draws, and its parts in the order they are asked in. Every part's `arrange` runs in
 * that order, and an event or a gesture goes to the first part that claims it, so a puzzle's own part stands
 * ahead of a stock one to play something its own way.
 */
export function board(read: object, parts: readonly BoardPart[]): BoardDef {
  const document = read as Document;
  if (typeof document.id !== "string" || !document.board || !Array.isArray(document.moves)) throw new Error("board: this is no puzzle document");
  if (!Array.isArray(parts)) throw new Error(`${document.id}: a board is given its parts as a list`);
  for (const p of parts) if (!p || typeof p.name !== "string" || p.name === "") throw new Error(`${document.id}: every board part has a name`);
  const names = parts.map((p) => p.name);
  const twice = names.find((n, i) => names.indexOf(n) !== i);
  if (twice) throw new Error(`${document.id}: the board part ${twice} is listed twice`);
  return { document, parts };
}
