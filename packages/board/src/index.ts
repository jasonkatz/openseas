// The board SDK (ADR 0109, ADR 0110): what a project's board file is written on. A board file imports this and the
// document beside it, and nothing else.
export * from "./types.js";
export * from "./board.js";
export * from "./stock.js";
export * from "./mount.js";
export * from "./paint.js";
// The puzzle's own shapes a board file reads: an event, a move, a place.
export type { AnyMove, Cell, Change, Direction, Document, Event, Ground, Piece, Place, Settings, Spot, SpotChange } from "@openseas/puzzle";
