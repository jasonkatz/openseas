import type { AnyMove, Cell, Document, MoveDecl } from "@openseas/puzzle";

/**
 * The move the one board makes from cells: the document's first move whose fields are all places, one or two
 * of them, with the gesture it is made by (two cells, or one). A move of another shape has no gesture on the
 * board yet (ADR 0102: the board grows for every project), and the board then takes no move. The workspace and
 * the game's duty board both read it, so a project is played the same way everywhere.
 */
export function boardMove(doc: Document): { move: MoveDecl; gesture: "two" | "one"; fields: string[] } | null {
  for (const move of doc.moves) {
    const fields = Object.keys(move.fields);
    if (fields.length === 0 || fields.length > 2 || fields.some((f) => move.fields[f] !== "place")) continue;
    return { move, gesture: fields.length === 2 ? "two" : "one", fields };
  }
  return null;
}

/** The move the board makes with these cells, or null when the board takes none. */
export function moveOfCells(doc: Document, cells: readonly Cell[]): AnyMove | null {
  const made = boardMove(doc);
  if (!made) return null;
  return Object.fromEntries([["move", made.move.id], ...made.fields.map((f, i) => [f, cells[i]])]) as AnyMove;
}

/** The cells of a move the board would make, for a hint to point at. */
export const cellsOf = (move: AnyMove | null, fields: readonly string[]): Cell[] => (move ? fields.map((f) => move[f]).filter((c): c is Cell => typeof c === "object" && c !== null && "x" in c) : []);
