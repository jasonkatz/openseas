// The shapes a board file is written in (ADR 0109, ADR 0110, docs/puzzles/DOMAIN.md "Drawing the board"):
// the scene a board describes, the four hooks of a board part, and what each hook is handed.
import type { AnyMove, Cell, Direction, Document, Event, Ground, Piece, Settings, Spot } from "@openseas/puzzle";

// ---- a drawing, as a skin holds one. The same shape the wire schema checks (protocol's DrawingSchema).

interface LayerBase { readonly name?: string | undefined; readonly cut?: boolean | undefined; readonly turn?: number | undefined; readonly copies?: number | undefined; readonly spread?: number | undefined }
export type Layer = LayerBase &
  (
    | { readonly kind: "rect"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly r: number }
    | { readonly kind: "disc"; readonly x: number; readonly y: number; readonly r: number }
    | { readonly kind: "poly"; readonly points: readonly number[]; readonly round: number }
    | { readonly kind: "bar"; readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number; readonly width: number }
    | { readonly kind: "arc"; readonly x: number; readonly y: number; readonly r: number; readonly from: number; readonly to: number; readonly width: number; readonly cap?: boolean | undefined }
    | {
        readonly kind: "path";
        readonly steps: readonly ({ readonly x: number; readonly y: number; readonly r: number; readonly from: number; readonly to: number; readonly ccw?: boolean | undefined } | { readonly x: number; readonly y: number })[];
        readonly width: number;
        readonly cap?: boolean | undefined;
        readonly fill?: boolean | undefined;
      }
  );
/** A piece's drawing: layers on the 24-unit square, painted in one colour. `tint` names that colour in the theme. */
export interface Drawing {
  readonly tint?: string | undefined;
  readonly detail?: boolean | undefined;
  readonly layers: readonly Layer[];
  /** How a piece whose state is a count shows it: this mark once for each one counted, `step` apart and centred on where it is drawn. */
  readonly count?: { readonly layer: Layer; readonly step: number } | undefined;
}

/**
 * The pen a board paints with: as much of the plain 2D canvas as a board uses, so the SDK needs no browser to be
 * read or tested. A browser's own 2D context is one.
 */
export interface Pen {
  readonly canvas: { readonly width: number; readonly height: number };
  fillStyle: unknown;
  strokeStyle: unknown;
  globalAlpha: number;
  globalCompositeOperation: string;
  lineWidth: number;
  lineJoin: "round" | "bevel" | "miter";
  lineCap: "butt" | "round" | "square";
  font: string;
  textAlign: string;
  textBaseline: string;
  save(): void;
  restore(): void;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  rotate(angle: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, from: number, to: number, counterclockwise?: boolean): void;
  rect(x: number, y: number, w: number, h: number): void;
  roundRect(x: number, y: number, w: number, h: number, radii?: number): void;
  fill(): void;
  stroke(): void;
  clip(): void;
  setLineDash(segments: number[]): void;
  fillText(text: string, x: number, y: number): void;
  strokeText(text: string, x: number, y: number): void;
}

// ---- the skin and the theme, as far as a board reads them.

export type Ease = "linear" | "in" | "out" | "in-out";
/** How one board change plays: how long, and how it eases. */
export interface ChangeMotion { readonly ms: number; readonly ease?: Ease | undefined; readonly as?: "shrink" | "fade" | undefined }
/** The beat's pulse: how long, the theme's colour it pulses in, and how strong from the smallest moment to the biggest. */
export interface Beat { readonly ms: number; readonly color: string; readonly strength?: { readonly from: number; readonly to: number } | undefined }
/** A mark a skin draws while an event plays: a ring at a place field of the event, or a line through its places, in one of the theme's colours. */
export type SkinMark = { readonly ring: string; readonly color?: string | undefined } | { readonly line: string; readonly color?: string | undefined };
/** What a skin shows for one event: the marks drawn from its own places, and the place field its points rise from. */
export interface EventDress { readonly marks?: readonly SkinMark[] | undefined; readonly points?: string | undefined }
export interface Motion {
  /** How each of the four board changes plays. One left out plays as the theme's does. */
  readonly changes?: { readonly arrive?: ChangeMotion | undefined; readonly leave?: ChangeMotion | undefined; readonly travel?: ChangeMotion | undefined; readonly change?: ChangeMotion | undefined } | undefined;
  /** The gap between the places of one event, in milliseconds, in the order the event names them. Left out, they play together. */
  readonly stagger?: number | undefined;
  /** The beat's pulse over the whole board, on the puzzle's moment. Left out, it pulses as the theme's does. Under reduced motion it is a still flash. */
  readonly beat?: Beat | undefined;
  /** Lengths a board file plays its own motion by, each by a name, in milliseconds. A board file types no length. */
  readonly lengths?: Readonly<Record<string, number>> | undefined;
}
/** A terrain's look: its wash, and the edge or the drawing that tells it from other ground without colour. */
export interface TerrainLook { readonly tint: string; readonly edge?: string | undefined; readonly drawing?: Drawing | undefined }
/** A project's skin, as a board is given it. */
export interface Skin {
  readonly theme: string;
  readonly pieces: Readonly<Record<string, Drawing>>;
  readonly terrain?: Readonly<Record<string, TerrainLook>> | undefined;
  /** What it shows for each event, by the event's id. */
  readonly events?: Readonly<Record<string, EventDress>> | undefined;
  readonly motion?: Motion | undefined;
}
/** The space theme's motion (DOMAIN.md, "The skin's motion"): a skin's motion starts as a copy of it. */
export const THEME_MOTION = {
  arrive: { ms: 120, ease: "out" },
  leave: { ms: 160, ease: "out", as: "shrink" },
  travel: { ms: 120, ease: "out" },
  change: { ms: 0 },
} as const satisfies Required<NonNullable<Motion["changes"]>>;
/** The space theme's beat: a pulse of 420ms in amber, stronger for a bigger moment. */
export const THEME_BEAT = { ms: 420, color: "amber", strength: { from: 0.14, to: 0.3 } } as const satisfies Beat;
/** How long the beat stands under reduced motion, in milliseconds: a still flash, and never a pulse. */
export const STILL_MS = 160;
/** How long a mark a skin draws for an event stays, at least, in milliseconds: an event that moves nothing still shows its rule. */
export const MARK_MS = 360;
/** How small a piece starts as it changes where it stands, when the skin gives the change a length. */
export const CHANGE_FROM = 0.8;

// ---- the scene: what is on a board, as data. The SDK paints it.

/** The puzzle's board on the sheet: its cells, as a grid. `x` and `y` are its top left corner, in cells. */
export interface Field { readonly shape: "grid"; x: number; y: number; readonly width: number; readonly height: number; /** Whether the SDK paints each cell's terrain by the skin's look. A board that paints its own ground turns it off. */ terrain: boolean; /** Whether the SDK paints the pieces by the skin's drawings. A board that paints its own, on a canvas, turns it off. */ pieces: boolean; /** How far down each column stands, in cells: a honeycomb's every other column half a cell low. Pieces, marks and touches all go by it, and a board may change it as it plays an event, before it asks for the changes. Null is a plain grid. */ drop: ((column: number) => number) | null; /** How far right each row stands, in cells: a honeycomb on its side, every other row half a cell over. Pieces, marks and touches all go by it, and a board may change it as it plays an event, before it asks for the changes. Null is a plain grid. A field takes `drop` or `shift`, not both. */ shift: ((row: number) => number) | null }
/** One of the puzzle's zones, as a strip of spots. */
export interface Zone { readonly id: string; x: number; y: number; spots: number; across: boolean }
/**
 * A piece in the scene. `at` is the cell it stands on, which is the round's own fact. `x` and `y` are where its
 * centre is drawn on the sheet, in cells, which is where it stands unless it is in flight.
 */
export interface ScenePiece extends Piece { at: Cell | null; /** The spot of a zone it lies in, where it is in one. A piece on a cell or in flight off the board has none. */ spot?: Spot | null; x: number; y: number; scale: number; alpha: number; /** A piece that has left the round and is still playing out. */ leaving: boolean }
/**
 * One of the puzzle's controls, as a button: `x` and `y` are its top left corner, in cells, and it is one cell tall.
 * `label` is the skin's text for it and `key` its letter. A switch is `on` or off, and a button that makes a move never is.
 */
export interface ControlItem { readonly id: string; x: number; y: number; width: number; label: string; readonly key: string; readonly switch: boolean; on: boolean }
/**
 * A mark at places: a ring round each, one ring round them all (`span`), a line through them, or a wash over each.
 * `tone` is one of the theme's colours.
 */
export interface Mark { readonly shape: "ring" | "span" | "line" | "wash"; readonly places: readonly Cell[]; readonly tone: string; readonly alpha?: number; readonly dash?: boolean }
/** A number or a text on the sheet, centred on `x`, `y`. `size` is its height in cells. */
export interface Readout { x: number; y: number; text: string; size: number; tone: string; alpha: number; face: "body" | "mono"; scale: number }
/** What a canvas is painted with: the frame's time, the theme's colours, and its own size in cells. */
export interface Frame { readonly time: number; readonly width: number; readonly height: number; tone(token: string): string; /** The theme's type by its face, as a font family a pen's `font` takes. */ face(face: "body" | "mono"): string; /** Paints one of the skin's drawings, a cell in size, centred on `x`, `y` in the canvas's cells. `turn` is in quarter turns, clockwise. Left without a tone it wears its own tint. */ draw(pen: Pen, drawing: string, at: { x: number; y: number; size?: number; turn?: number; flip?: boolean; count?: number; tone?: string; alpha?: number }): void }
/**
 * A part of the sheet the board file paints by hand. The pen is the plain 2D canvas, set so that one unit is one
 * cell and the origin is the canvas's own corner. `under` is painted below the pieces.
 */
export interface CanvasItem { readonly id: string; readonly x: number; readonly y: number; readonly width: number; readonly height: number; readonly under: boolean; paint(pen: Pen, frame: Frame): void }

export interface Scene {
  /** The sheet's size, in cells. The host scales it to fit a screen. */
  sheet: { width: number; height: number };
  field: Field | null;
  zones: Zone[];
  /** The puzzle's controls the round's stage has, each a button. */
  controls: ControlItem[];
  /** Every piece the seat can see, on the board and in the zones. */
  pieces: ScenePiece[];
  /** The terrain of each of the field's cells, row by row. Null is a plain cell. */
  ground: (Ground | null)[][];
  marks: Record<string, Mark>;
  readouts: Record<string, Readout>;
  canvases: CanvasItem[];
}

// ---- gestures: what a touch, a pointer or the keys said, in places.

export type By = "mouse" | "touch" | "keys";
/**
 * - `point`: a place is pointed at and nothing is pressed: a mouse over it, a finger held on it, or the keys' cursor moved to it.
 * - `tap`: a place was pressed and let go. By the keys: Enter or Space at the cursor.
 * - `swipe`: a press has moved most of a cell one way and is still down. A part that claims it ends the press.
 * - `cross`: a press that began on one place has come onto the middle of another and is still down. A board that draws a line through places keeps each.
 * - `drag`: a press began on one place and was let go on another.
 * - `hold`: a press has stayed on one place a while and is still down. A part that claims it ends the press. By the keys: Shift with Enter or Space.
 * - `pick`: a spot of a zone was pressed and let go.
 * - `carry`: a press began on a zone's spot and was let go on a place.
 * - `leave`: the pointer left the board.
 * - `cancel`: Escape, or a press that was broken off.
 */
export type Gesture =
  | { readonly gesture: "point"; readonly at: Cell; readonly by: By }
  | { readonly gesture: "tap"; readonly at: Cell; readonly by: By }
  | { readonly gesture: "swipe"; readonly from: Cell; readonly direction: Direction; readonly by: By }
  | { readonly gesture: "cross"; readonly from: Cell; readonly at: Cell; readonly by: By }
  | { readonly gesture: "drag"; readonly from: Cell; readonly to: Cell; readonly by: By }
  | { readonly gesture: "hold"; readonly at: Cell; readonly by: By }
  | { readonly gesture: "pick"; readonly zone: string; readonly spot: number; readonly by: By }
  | { readonly gesture: "carry"; readonly zone: string; readonly spot: number; readonly to: Cell; readonly by: By }
  | { readonly gesture: "leave" }
  | { readonly gesture: "cancel" };

// ---- what a hook is handed.

/** What every hook of a part is handed. `state` is the part's own: it starts again every round and is never logged. */
export interface Ctx<S = unknown> {
  readonly document: Document;
  readonly settings: Settings;
  readonly seat: number;
  readonly skin: Skin;
  readonly scene: Scene;
  state: S;
  /** The piece standing on a cell, or null. */
  at(place: Cell): ScenePiece | null;
  /** What a cell is: the id of its terrain, or `plain`. A cell off the field is `off`. */
  terrain(place: Cell): string;
  /** What a zone holds, spot by spot. Null is an empty spot. */
  zone(id: string): (ScenePiece | null)[];
  /** Whether a control that is a switch is on. A switch starts every round off. */
  switched(control: string): boolean;
  /** A length of the skin's motion by its name, in milliseconds. 0 when the skin names none. */
  length(name: string): number;
  /** Sets one of the part's own marks, or takes it away with null. A mark set while the board rests lasts that frame. */
  mark(id: string, mark: Mark | null): void;
  /** The places the host's hint points at, or null. */
  readonly hinted: readonly Cell[] | null;
}

/** What `arrange` lays out. */
export interface Sheet {
  /** The sheet's size, in cells. */
  size(width: number, height: number): void;
  /** Places the puzzle's board on the sheet. */
  field(at?: { x?: number; y?: number; terrain?: boolean; pieces?: boolean; drop?: (column: number) => number; shift?: (row: number) => number }): Field;
  /** Places one of the puzzle's zones. One no part places is laid under the field, and holds what the document says it holds. */
  zone(id: string, at: { x: number; y: number; spots?: number; across?: boolean }): void;
  /** Places one of the puzzle's controls. One no part places is laid in a row under the field and its zones. */
  control(id: string, at: { x: number; y: number; width?: number }): void;
  readout(id: string, at: { x: number; y: number; text?: string; size?: number; tone?: string; face?: "body" | "mono" }): void;
  /** A part of the sheet painted by hand. Left without a place, it covers the field. */
  canvas(id: string, item: { x?: number; y?: number; width?: number; height?: number; under?: boolean; paint(pen: Pen, frame: Frame): void }): void;
}

/** How a part plays an event it claims. Everything it asks for runs on the SDK's clock. */
export interface Playback {
  /** Every event that plays with this one, this one among them: the events of one cascade step, or a run of one event in a row. */
  readonly together: readonly Event[];
  /**
   * Plays the event's board changes as the skin's motion has them, with any of these in their place. A length may
   * be worked out from how many cells a piece goes, and `after` holds a change back by the place it happens at, in milliseconds. A part that claims an event and never asks for this has its
   * changes made at once. Gives back how long they take.
   */
  changes(how?: { travel?: number | ((cells: number) => number); arrive?: number | ((cells: number) => number); leave?: number; ease?: Ease; after?: (place: Cell) => number }): number;
  /** Runs `step` every frame for `ms`, with how far through it is, from 0 to 1, eased. The board is held meanwhile. */
  tween(ms: number, step: (t: number) => void, ease?: Ease): void;
  /** As `tween`, and never holds the board: the next event plays, and touches are taken, while it runs. */
  drift(ms: number, step: (t: number) => void, ease?: Ease): void;
  /** Holds the board for at least this long, reduced motion or not: a cost the puzzle means. The ceiling still caps it. */
  wait(ms: number): void;
  /** A mark drawn while the event plays. */
  mark(mark: Mark): void;
  /** Says one of the skin's texts over the board. One entry shows at most one: the highest rank asked for. */
  callout(key: string, rank?: number): void;
}

/** What `touch` makes moves with. */
export interface Moves {
  /** Hands a move to the host. */
  make(move: AnyMove): void;
  /** What a move would do: the events it would report before luck comes in, or null when it would be refused. */
  preview(move: AnyMove): readonly Event[] | null;
  /** Where the keys' cursor is. */
  readonly cursor: Cell;
}

/**
 * A board part: four hooks, each optional. Every part's `arrange` runs, in the order of the list. An event or a
 * gesture goes to the first part whose hook gives back true.
 */
export interface BoardPart<S = any> {
  readonly name: string;
  /** The part's own state as a round starts. */
  readonly state?: () => S;
  arrange?(sheet: Sheet, ctx: Ctx<S>): void;
  play?(event: Event, playback: Playback, ctx: Ctx<S>): boolean | void;
  touch?(gesture: Gesture, moves: Moves, ctx: Ctx<S>): boolean | void;
  rest?(time: number, ctx: Ctx<S>, moves: Moves): void;
}

/** What a board file exports: the document it draws, and its parts in order. */
export interface BoardDef { readonly document: Document; readonly parts: readonly BoardPart[] }
