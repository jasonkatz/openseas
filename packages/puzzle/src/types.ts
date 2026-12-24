// The shapes the loop runs on: a round's events, the puzzle document and the rules (ADR 0092).
// They follow docs/puzzles/DOMAIN.md and the docs site's rules SDK, as far as rungs 0 to 3 reach:
// one seat on a grid. Each later rung widens these and narrows nothing.

import type * as shape from "./shape.js";
import type { Infer } from "./shape.js";

export type Cell = { readonly x: number; readonly y: number };
/** A numbered spot in a zone, counted from 0. */
export type Spot = { readonly zone: string; readonly spot: number };
/** A cell on the board, or a spot in a zone. */
export type Place = Cell | Spot;
export const isSpot = (place: unknown): place is Spot => typeof place === "object" && place !== null && typeof (place as Spot).zone === "string";
/** What a piece a seat may not see reaches it as: its id, and this in place of what it is. No puzzle has a piece of this id. */
export const UNSEEN = "unseen";
/** A piece's state is one of its named forms, or a number it shows, such as the moves a fuse has left. */
export interface Piece { readonly id: number; readonly piece: string; readonly kind?: number; readonly state?: number | string }
export type NewPiece = { readonly piece: string; readonly kind?: number; readonly state?: number | string };
/** One hand-drawn map: a row for each row of the board, and in each row one terrain id for each cell. A plain cell is `plain`. */
export type MapRows = readonly (readonly string[])[];
export type Setting = number | boolean | readonly number[] | readonly MapRows[];
export type Settings = Readonly<Record<string, Setting>>;

export type ChangeKind = (typeof shape.CHANGE_KINDS)[number];
/** What happens on the board. A piece that arrives from a spot was taken from its zone, and one that leaves to a spot was put in it: either way it keeps its id. */
export type Change =
  | { readonly change: "arrive"; readonly at: Cell; readonly piece: Piece; readonly from: string | Spot }
  | { readonly change: "leave"; readonly at: Cell; readonly to?: Spot }
  | { readonly change: "travel"; readonly from: Cell; readonly to: Cell }
  | { readonly change: "change"; readonly at: Cell; readonly piece: Piece }
  | { readonly change: "change"; readonly at: Cell; readonly terrain: string; readonly state?: string };
/** What happens in a zone and never touches the board: a piece is dealt to a spot, leaves the round from one, goes from one spot to another, or changes where it lies. */
export type SpotChange =
  | { readonly change: "arrive"; readonly at: Spot; readonly piece: Piece; readonly from: string }
  | { readonly change: "leave"; readonly at: Spot }
  | { readonly change: "travel"; readonly from: Spot; readonly to: Spot; readonly piece: Piece }
  | { readonly change: "change"; readonly at: Spot; readonly piece: Piece };
/** What a cell is, as opposed to the piece on it. A cell with no terrain of its own is plain. */
export interface Ground { readonly terrain: string; readonly state?: string }
export const DIRECTIONS = ["right", "down", "left", "up"] as const;
export type Direction = (typeof DIRECTIONS)[number];

/** What a round reports. A board plays from these alone. */
export interface Event {
  readonly event: string;
  readonly fields: Readonly<Record<string, unknown>>;
  /** What it is worth, rounded down, before any multiplier that holds for the whole move, such as the streak. Only on an event that carries points. */
  readonly points?: number;
  /** Which step of the cascade it is part of, counted from 1. Only on an event that counts as a step. */
  readonly step?: number;
  readonly changes: readonly Change[];
  /** What it did in the zones alone. A piece in a zone the seat may not see is `unseen` here. */
  readonly spots?: readonly SpotChange[];
  /** The signals out it set, each to its new value. */
  readonly signals?: readonly { readonly id: string; readonly value: number | boolean }[];
  /** Gauges and stats it set, each to its new value. */
  readonly sets?: readonly { readonly id: string; readonly value: number }[];
  /** In a ticking puzzle: the tick it happened on, counted from 1. An event of a move carries the tick the move followed. */
  readonly tick?: number;
  /** Tasks it opened, each with what the task holds, and tasks it finished. */
  readonly tasks?: readonly ({ readonly task: string; readonly opened: Readonly<Record<string, unknown>>; readonly par?: number } | { readonly task: string; readonly done: true } | { readonly task: string; readonly ended: "done" | "given-up" | "out-of-time"; readonly grade?: string; readonly holds: Readonly<Record<string, unknown>> })[];
}
/** How a task ended. */
export type TaskEnd = (typeof shape.TASK_ENDS)[number];
/** A task the loop has ended and graded, on the event that reports it: how it ended, and its grade where it is graded. */
export interface TaskEnded { readonly task: string; readonly ended: TaskEnd; readonly grade?: string; readonly holds: Readonly<Record<string, unknown>> }
/** What a task is measured against, said by the rules as they open it: the fewest moves that can finish it, or the most any play could score from it. */
export interface TaskTarget { readonly par?: number; readonly best?: number }
/** A task that is open: its id and what it holds, such as the kind a bounty names. Its par is shown to the player. Its best never is, so a board is not given it. */
export interface OpenTask { readonly task: string; readonly holds: Readonly<Record<string, unknown>>; readonly par?: number; readonly best?: number; readonly since?: { readonly moves: number; readonly paid: number; readonly ms: number } }
export type AnyMove = { readonly move: string } & Readonly<Record<string, unknown>>;
/** A signal in, as a host hands it on: which, and what it carries. A number or a flag is its `value`. */
export type AnySignal = { readonly signal: string } & Readonly<Record<string, unknown>>;

// ---- the puzzle document, as the guide writes it. Every key is present in an expanded puzzle.
// Its shape is written once, in shape.ts, and every type here is read from it (ADR 0145).

/** `label` is the setting's name in a tuning panel, a few words. Left out, a panel shows its id. */
export type SettingDecl = Infer<typeof shape.SETTING>;
export type MoveDecl = Infer<typeof shape.MOVE>;
export type EventDecl = Infer<typeof shape.EVENT>;
export type DrawDecl = Infer<typeof shape.DRAW>;
/** `needs: "settled"` asks only that nothing is left to happen by itself. Left out, a check also asks for a move worth making. */
export type CheckDecl = Infer<typeof shape.CHECK>;
/** A number, or the id of the setting that holds it. */
export type Amount = number | string;
export type PayoutDecl = Infer<typeof shape.PAYOUT>;
/** `on` names the events it applies on: `every`, or ids joined by `or`, with an optional `when <condition>` after them. */
export type MultiplierDecl = Infer<typeof shape.MULTIPLIER>;
/**
 * `builds.event` names one event, or several joined by `or`. `counts: "events"` is for a puzzle whose successes
 * are not moves: every event that builds it counts, nothing is a miss, and each is paid at the streak it leaves.
 */
export type StreakDecl = Infer<typeof shape.STREAK>;
export type TerrainDecl = Infer<typeof shape.TERRAIN>;
/** `of` names the piece it is based on. `states` is the number it shows, up to a count, or its named forms. */
export type PieceDecl = Infer<typeof shape.PIECE>;
export type GaugeDecl = Infer<typeof shape.GAUGE>;
export type StatDecl = Infer<typeof shape.STAT>;
export type TaskDecl = Infer<typeof shape.TASK>;
export type LayerDecl = Infer<typeof shape.LAYER>;
export type StageDecl = Infer<typeof shape.STAGE>;
/**
 * A text key: a text a skin must give. `description` says what the text is and where a player reads it, for
 * whoever writes it. `form` is `line`, a name, a label or a callout, which never breaks over lines, or `prose`,
 * running text that may. `placeholders` are the values the text may show, each written in it in braces.
 */
export type TextDecl = Infer<typeof shape.TEXT>;
export { GESTURES, TEXT_FORMS, TIERS } from "./shape.js";
export type Tier = (typeof shape.TIERS)[number];
export type Evaluation = Infer<typeof shape.EVALUATION>;
/** The puzzle's biggest event: which one, and the field that says how big each is. `most` is the size that counts as biggest. */
export type Moment = Infer<typeof shape.MOMENT>;
/** A value from outside the puzzle that steers it. It is never a move, and the log keeps it. `number` and `flag` carry a `value`. */
export type SignalDecl = Infer<typeof shape.SIGNAL>;
export type EndDecl = Infer<typeof shape.END>;
export type ZoneDecl = Infer<typeof shape.ZONE>;
export type ControlDecl = Infer<typeof shape.CONTROL>;
export type BoundDecl = Infer<typeof shape.BOUND>;

/**
 * The puzzle document. A ring board's cells are written with `x` the sector, counted clockwise from the top, and
 * `y` the ring, counted from the innermost. Without `evaluation` a round is scored and never judged, and without
 * `moment` no skin plays a beat.
 */
export type Document = Infer<typeof shape.DOCUMENT>;

// ---- the rules: the top rung. The loop knows these and nothing about parts.

export interface Board {
  /** On rings, the sectors around a ring and the rings: a cell's `x` and `y` run over them. */
  readonly width: number;
  readonly height: number;
  /** On rings, how many rings and sectors it has. 0 on a grid. */
  readonly rings: number;
  readonly sectors: number;
  places(): Cell[];
  has(place: Cell): boolean;
  at(place: Cell): Piece | null;
  /** What a cell is: the id of its terrain, or `plain`. A cell off the board is `off`. */
  terrain(place: Cell): string;
  /** The state a cell's terrain is in, or null where it has none. */
  terrainState(place: Cell): string | null;
  /** The cells on the board that touch a cell: four of them, or eight where the board counts corners. On rings: the two around its ring, which wraps, and the ones in and out along its sector. */
  touching(place: Cell): Cell[];
}
export interface Draw {
  even(n: number): number;
  chance(permille: number): boolean;
  /** One entry of a list, each alike. */
  pick<T>(list: readonly T[]): T;
  /** A draw from a bag only: the next item out of it, by its place in the list of counts the draw reads. The bag is shuffled again when it is empty. */
  next(): number;
}
export interface Changes {
  /**
   * A piece comes to a place. Onto a cell from a spot, it is the piece that lay in the spot, taken from its zone:
   * it keeps its id and lands as the piece named. To a spot, it is dealt into the zone.
   */
  arrive(at: Place, piece: NewPiece, from?: string | Spot): this;
  /** A piece goes from a place. From a cell to a spot, it is put in the zone and keeps its id. From a spot, it leaves the round. */
  leave(at: Place, to?: Spot): this;
  /** From a cell to a cell, or from a spot to a spot. Between the board and a zone a piece arrives or leaves. */
  travel(from: Place, to: Place): this;
  /**
   * The piece on a cell changes, in place, and keeps its id. Naming a piece makes it that piece. Naming only a kind
   * or a state changes that alone. A piece that travels on the same event is changed where it lands.
   * Naming a terrain changes the cell itself: to that terrain, in the state named or else its first.
   */
  change(at: Place, to: Partial<NewPiece> | Ground): this;
  /** Sets a gauge or a stat the puzzle declares. */
  set(id: string, value: number): this;
  /** Sets a signal out the puzzle declares. The loop refuses a number outside its least and most, and hands it on when the signal says it flows. */
  signal(id: string, value: number | boolean): this;
  /** Opens a task the puzzle declares, with what it holds. A task graded by par is opened with its par, and one graded by best with its best. */
  open(task: string, holds?: Record<string, unknown>, target?: TaskTarget): this;
  /** Finishes the open task of that id: the one opened first, where several are open. */
  done(task: string): this;
}
/** What a question is asked with. Answering changes nothing. */
export interface View<S = unknown> {
  readonly settings: Settings;
  readonly board: Board;
  /** What the rules remember that the loop does not keep. */
  readonly state: S;
  /** The points banked so far. */
  readonly score: number;
  /** Moves in a row that built the streak. */
  readonly streak: number;
  /** Whether a layer is on at the round's stage. */
  on(layer: string): boolean;
  /** What a gauge or a stat stands at. One nothing has set stands at 0. */
  value(id: string): number;
  /** The open task of that id, the one opened first, or null. */
  task(id: string): OpenTask | null;
  /** What a zone holds, spot by spot. Null is an empty spot. A question sees a piece in a zone nobody sees as `unseen`. */
  zone(id: string): readonly (Piece | null)[];
}
/** What a hook that starts with "on" is given. It changes the round only by reporting events. */
export interface Ctx<S = unknown> extends View<S> {
  /** The step of the cascade the round is on: 0 before anything has counted as one. */
  readonly step: number;
  /** What this move would bank if it closed now: everything reported so far, with the streak, rounded down once. */
  readonly pending: number;
  /** A draw the puzzle declares. Where a bound caps it, no number it gives by `even` is more than the bound's setting. */
  draw(id: string): Draw;
  emit(event: string, fields: Record<string, unknown>, changes?: (e: Changes) => void): void;
}

/** One tick of a ticking puzzle: which it is, counted from 1, and its time in milliseconds from the round's start. */
export interface Tick { readonly n: number; readonly ms: number }

/** A hook that starts with "on" gives back the rules' next state, or nothing to keep it as it is. */
export interface Rules<M extends AnyMove = AnyMove, S = unknown> {
  onStart(ctx: Ctx<S>): S | void;
  /** Every try of a check has failed: deal a board that passes. Without it such a round refuses to start. */
  onFallback?(ctx: Ctx<S>): S | void;
  canMove(view: View<S>, move: M): string | null;
  onMove(ctx: Ctx<S>, seat: 0, move: M): S | void;
  onCascade?(ctx: Ctx<S>): S | void;
  onMoveEnd?(ctx: Ctx<S>): S | void;
  /** A ticking puzzle only: once for every tick, in order. */
  onTick?(ctx: Ctx<S>, tick: Tick): S | void;
  /** A signal in arrived. It is no move: it counts toward no budget, and is no miss of the streak. */
  onSignal?(ctx: Ctx<S>, signal: AnySignal): S | void;
  /** Fewer tasks are open than the puzzle declares: open one on an event, or report nothing when there is no room yet. */
  onTaskNeeded?(ctx: Ctx<S>): S | void;
  /** The loop ended a task itself: it was given up by its control, or ran out of time. Asked after the task's event is reported, to put right what the rules keep of it. */
  onTaskEnd?(ctx: Ctx<S>, ended: TaskEnded): S | void;
  listMoves?(view: View<S>): M[];
  hint?(view: View<S>): M | null;
  pointsFor?(event: Event, paid: number): number;
}

/** A puzzle the loop can run: a whole document and a flat rules object. This is the top rung. */
export interface Puzzle<M extends AnyMove = AnyMove> { readonly document: Document; readonly rules: Rules<M, any> }
