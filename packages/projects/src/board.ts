import { DIRECTIONS, stepFrom, type AnyMove, type Cell, type Direction, type Document, type MoveDecl } from "@openseas/puzzle";

/**
 * How the one board takes a move: two cells (a drag from one to the other, or a tap on each), one cell (a
 * tap), or both, when the document has a move of each shape: a drag or a tap on one cell and then another
 * makes the two-cell move, and a second tap on the cell picked makes the one-cell move (ADR 0109).
 */
export type Gesture = "two" | "one" | "both";

/** A move the board makes from two cells: two places, or a place and the direction to the second cell. */
interface TwoCells {
  readonly move: MoveDecl;
  /** Its place fields, in the order the cells are taken. */
  readonly places: readonly string[];
  /** Its direction field, when the second cell says which way from the first. */
  readonly heading: string | null;
}

/** The moves the one board makes from cells, and the gesture they are made by. */
export interface BoardMoves {
  readonly gesture: Gesture;
  readonly two: TwoCells | null;
  readonly one: { readonly move: MoveDecl; readonly at: string } | null;
}

/** A move made from two cells: two places, or one place and one direction. */
function twoOf(move: MoveDecl): TwoCells | null {
  const fields = Object.keys(move.fields);
  const places = fields.filter((f) => move.fields[f] === "place");
  const headings = fields.filter((f) => move.fields[f] === "direction");
  if (places.length === 2 && fields.length === 2) return { move, places, heading: null };
  if (places.length === 1 && headings.length === 1 && fields.length === 2) return { move, places, heading: headings[0]! };
  return null;
}

/**
 * The moves the one board makes from cells: the document's first move made from two cells, and its first made
 * from one, with the gesture they are made by. A move of another shape has no gesture on the board yet (ADR
 * 0102: the board grows for every project), and a document with neither takes no move on it. The workspace and
 * the game's duty board both read it, so a project is played the same way everywhere.
 */
export function boardMove(doc: Document): BoardMoves | null {
  const two = doc.moves.map(twoOf).find((m) => m !== null) ?? null;
  const tap = doc.moves.find((m) => {
    const fields = Object.keys(m.fields);
    return fields.length === 1 && m.fields[fields[0]!] === "place";
  });
  const one = tap ? { move: tap, at: Object.keys(tap.fields)[0]! } : null;
  if (!two && !one) return null;
  return { gesture: two && one ? "both" : two ? "two" : "one", two, one };
}

/** The direction from one cell to its neighbour, or null when they do not touch side by side. */
const directionTo = (a: Cell, b: Cell): Direction | null => DIRECTIONS.find((d) => stepFrom(a, d).x === b.x && stepFrom(a, d).y === b.y) ?? null;

/** The move the board makes with these cells, or null when it makes none. */
export function moveOfCells(doc: Document, cells: readonly Cell[]): AnyMove | null {
  const made = boardMove(doc);
  if (!made) return null;
  if (cells.length === 1) return made.one ? ({ move: made.one.move.id, [made.one.at]: cells[0] } as AnyMove) : null;
  const two = made.two;
  if (!two || cells.length !== 2) return null;
  if (two.heading === null) return Object.fromEntries([["move", two.move.id], ...two.places.map((f, i) => [f, cells[i]])]) as AnyMove;
  const heading = directionTo(cells[0]!, cells[1]!);
  return heading ? ({ move: two.move.id, [two.places[0]!]: cells[0], [two.heading]: heading } as AnyMove) : null;
}

/** The cells of a move the board would make, for a hint to point at. */
export function cellsOf(move: AnyMove | null, made: BoardMoves | null): Cell[] {
  if (!move || !made) return [];
  const isCell = (c: unknown): c is Cell => typeof c === "object" && c !== null && "x" in c;
  if (made.one && move.move === made.one.move.id) return [move[made.one.at]].filter(isCell);
  const two = made.two;
  if (!two || move.move !== two.move.id) return [];
  const cells = two.places.map((f) => move[f]).filter(isCell);
  if (two.heading !== null && cells[0]) cells.push(stepFrom(cells[0], move[two.heading] as Direction));
  return cells;
}
