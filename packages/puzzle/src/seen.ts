// A board drawn from events alone. A screen never reads a round's state: it starts from an empty
// board and applies each event's changes, and what it holds is what the round holds. A host draws
// with this, and the tests hold it to the loop for every event of every round.
import type { Cell, Event, Ground, Piece } from "./types.js";
import { UNSEEN } from "./types.js";

/** What a screen holds: the piece on each cell, row by row. */
export type Seen = readonly (readonly (Piece | null)[])[];

export const seenEmpty = (width: number, height: number): Seen => Array.from({ length: height }, () => Array.from({ length: width }, () => null));

/** The board after one event. The changes of one event happen together: whatever leaves or travels is lifted first. */
export function seenAfter(board: Seen, event: Event): Seen {
  const next = board.map((row) => [...row]);
  const at = (p: Cell): Piece | null => board[p.y]![p.x]!;
  for (const c of event.changes) {
    if (c.change === "leave") next[c.at.y]![c.at.x] = null;
    else if (c.change === "travel") next[c.from.y]![c.from.x] = null;
  }
  for (const c of event.changes) if (c.change === "travel") next[c.to.y]![c.to.x] = at(c.from);
  for (const c of event.changes) if ((c.change === "arrive" || c.change === "change") && "piece" in c) next[c.at.y]![c.at.x] = c.piece;
  return next;
}

/** What a screen holds of the cells themselves: the terrain of each, row by row. Null is a plain cell. */
export type SeenGround = readonly (readonly (Ground | null)[])[];
/** The terrain after one event. */
export function groundAfter(ground: SeenGround, event: Event): SeenGround {
  const next = ground.map((row) => [...row]);
  for (const c of event.changes) if (c.change === "change" && "terrain" in c) next[c.at.y]![c.at.x] = c.terrain === "plain" ? null : { terrain: c.terrain, ...(c.state === undefined ? {} : { state: c.state }) };
  return next;
}

/** What a screen holds of the zones: the piece in each spot, by the zone's id. Null is an empty spot. */
export type SeenZones = Readonly<Record<string, readonly (Piece | null)[]>>;
/**
 * The zones after one event, on the board as it stood before it. A piece taken onto the board leaves its spot, one
 * put in a zone from the board is the piece that stood on the cell, and whatever leaves a spot is lifted before
 * anything is set down in one. `hidden` names the zones the seat may not see: a piece put in one is kept by its id alone.
 */
export function zonesAfter(zones: SeenZones, event: Event, board: Seen, hidden: readonly string[] = []): SeenZones {
  const next: Record<string, (Piece | null)[]> = Object.fromEntries(Object.entries(zones).map(([id, spots]) => [id, [...spots]]));
  const cut = (zone: string, piece: Piece): Piece => (hidden.includes(zone) ? { id: piece.id, piece: UNSEEN } : piece);
  for (const c of event.spots ?? []) {
    if (c.change === "leave") next[c.at.zone]![c.at.spot] = null;
    else if (c.change === "travel") next[c.from.zone]![c.from.spot] = null;
  }
  for (const c of event.changes) if (c.change === "arrive" && typeof c.from !== "string") next[c.from.zone]![c.from.spot] = null;
  for (const c of event.changes) {
    const piece = c.change === "leave" && c.to ? board[c.at.y]![c.at.x] : null;
    if (c.change === "leave" && c.to && piece) next[c.to.zone]![c.to.spot] = cut(c.to.zone, piece);
  }
  // A piece set down in a spot may be changed there on the same event, so what changes comes last.
  for (const c of event.spots ?? []) {
    if (c.change === "travel") next[c.to.zone]![c.to.spot] = c.piece;
    else if (c.change !== "leave") next[c.at.zone]![c.at.spot] = c.piece;
  }
  return next;
}
