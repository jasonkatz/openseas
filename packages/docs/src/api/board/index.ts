import boardRaw from "../../../content/api/sdk/board.d.ts?raw";
import { declOf, must, never, only, type CodeExample, type Member, type Param, type SdkRoot, type TypeDef } from "../sdk/index.js";

/**
 * The board SDK as data: a board part's hooks, what each hook is handed, the functions a board file calls and
 * every type they name. The pages are drawn from it as the rules SDK's are, and the tests hold each signature to
 * the declarations in `content/api/sdk/board.d.ts`, which are cut from the SDK's own source, and compile every
 * example against them.
 */

/** The declarations, whole. */
export const BOARD_DTS: string = boardRaw;

export const BOARD_TYPES_PATH = "/reference/board-sdk";
const PART = "/reference/board";
const CTX = "/reference/board-context";
const GUIDE = "/guides/board";

// ---- what the hooks share

const ctx: Param = {
  name: "ctx",
  type: "Ctx<S>",
  description: `The part's [context](${CTX}): the document, the round's settings, the skin, the scene, and the part's own state and marks.`,
};

const CLAIM = {
  type: "boolean | void",
  description: "Whether the part claims it.",
  values: [
    { value: "boolean", description: "`true` claims it: no later part is asked, and what the part asked for is kept. `false` declines it, as returning nothing does." },
    { value: "void", description: "Nothing is returned, and the part declines: the next part in the list is asked, and anything this one asked for is dropped." },
  ],
} as const;

const NO_CLOCK = never("Read a clock, start a timer or ask for a random number. A board runs on the time it is handed, so a board stopped on a frame is drawn again the same.");
const NO_RULES = never("Work out a rule of the puzzle. A board is told events and asks for a preview. What only the rules know reaches it as a field of an event.");

const EASE_VALUES = [
  { value: "linear", description: "The same speed throughout." },
  { value: "in", description: "Starts slowly and gathers speed." },
  { value: "out", description: "Starts fast and settles." },
  { value: "in-out", description: "Slow at both ends." },
] as const;
const ease: Param = { name: "ease", type: "Ease", optional: true, description: "How the step eases.", absent: "`out`.", values: EASE_VALUES };

const file = (title: string, code: string, note?: string): CodeExample => ({ title, puzzle: "swap", wrap: "file", code, ...(note ? { note } : {}) });
const hooks = (title: string, code: string, extra: Partial<CodeExample> = {}): CodeExample => ({ title, puzzle: "swap", wrap: "part", code, ...extra });

// ---- the sheet, the playback and the moves: each defined in the section of the hook that is handed it

const SHEET: readonly Member[] = [
  {
    name: "size",
    kind: "method",
    signature: "size(width: number, height: number): void",
    description: "Sets the sheet's size, in cells.",
    about: ["The host scales the sheet to fit the screen, so a board never works in pixels. A part that needs room round the board, for a rim or a strip, makes the sheet bigger than the field and moves the field inside it."],
    params: [
      { name: "width", type: "number", description: "How many cells wide the sheet is." },
      { name: "height", type: "number", description: "How many cells tall the sheet is." },
    ],
    returns: { type: "void", description: "Nothing." },
  },
  {
    name: "field",
    kind: "method",
    signature: "field(at?: { x?: number; y?: number; terrain?: boolean; pieces?: boolean; drop?: (column: number) => number; shift?: (row: number) => number }): Field",
    description: "Places the puzzle's board on the sheet, and gives it back.",
    about: ["The field is the document's board as a grid of cells. The stock `grid()` places it at the sheet's corner and sizes the sheet to it. A later part may ask for it again to move it, or to read its size."],
    params: [
      {
        name: "at",
        type: "{ x?: number; y?: number; terrain?: boolean; pieces?: boolean; drop?: (column: number) => number; shift?: (row: number) => number }",
        optional: true,
        description: "Where the field stands, and whether the SDK paints its terrain and its pieces.",
        absent: "The field stays where it is, with its terrain and its pieces painted as they were.",
        fields: [
          { name: "x", type: "number", optional: true, description: "The field's left edge on the sheet, in cells.", absent: "It stays where it is." },
          { name: "y", type: "number", optional: true, description: "The field's top edge on the sheet, in cells.", absent: "It stays where it is." },
          { name: "terrain", type: "boolean", optional: true, description: "Whether the SDK paints each cell's terrain by the skin's look.", absent: "It stays as it is, which is painted unless a part turned it off.", values: [{ value: "true", description: "The SDK paints the terrain." }, { value: "false", description: "The board paints its own ground, on a canvas." }] },
          { name: "pieces", type: "boolean", optional: true, description: "Whether the SDK paints the pieces by the skin's drawings.", absent: "It stays as it is, which is painted unless a part turned it off.", values: [{ value: "true", description: "The SDK paints the pieces." }, { value: "false", description: "The board paints its own, on a canvas, with `frame.draw`." }] },
          { name: "drop", type: "(column: number) => number", optional: true, description: "How far down each column stands, in cells: a honeycomb's every other column half a cell low. Pieces, marks and touches all go by it.", absent: "It stays as it is, which is a plain grid unless a part dropped its columns." },
          { name: "shift", type: "(row: number) => number", optional: true, description: "How far right each row stands, in cells: a honeycomb on its side, every other row half a cell over. Pieces, marks and touches all go by it. A field takes drop or shift, not both.", absent: "It stays as it is, which is a plain grid unless a part shifted its rows." },
        ],
      },
    ],
    returns: { type: "Field", description: "The field, as the scene holds it. See [`Field`](/reference/board-sdk#field)." },
  },
  {
    name: "zone",
    kind: "method",
    signature: "zone(id: string, at: { x: number; y: number; spots?: number; across?: boolean }): void",
    description: "Places one of the puzzle's zones on the sheet, as a strip of spots.",
    about: ["The SDK stands every piece the round holds in the zone on its spot, from the events alone. A zone no part places is laid in a row of its own under everything else, so a puzzle that declares a zone is played with it whatever draws its board."],
    params: [
      { name: "id", type: "string", description: "The id of one of the document's [zones](/reference/puzzle#zones)." },
      {
        name: "at",
        type: "{ x: number; y: number; spots?: number; across?: boolean }",
        description: "Where the strip stands and how long it is.",
        fields: [
          { name: "x", type: "number", description: "The strip's left edge, in cells." },
          { name: "y", type: "number", description: "The strip's top edge, in cells." },
          { name: "spots", type: "number", optional: true, description: "How many spots the strip shows.", absent: "As many as the document says the zone holds." },
          { name: "across", type: "boolean", optional: true, description: "Which way the strip runs.", absent: "Across.", values: [{ value: "true", description: "The spots run left to right." }, { value: "false", description: "The spots run top to bottom." }] },
        ],
      },
    ],
    returns: { type: "void", description: "Nothing." },
  },
  {
    name: "control",
    kind: "method",
    signature: "control(id: string, at: { x: number; y: number; width?: number }): void",
    description: "Places one of the puzzle's controls on the sheet, as a button.",
    about: [
      "The SDK draws the button with the skin's text for it, `control.<id>`, and its letter, and takes the press and the key: a button makes its move, and a switch turns over. A control no part places is laid in a row under everything else.",
      "A control the round's stage has not reached is not placed, wherever a part puts it.",
    ],
    params: [
      { name: "id", type: "string", description: "The id of one of the document's [controls](/reference/puzzle#controls)." },
      {
        name: "at",
        type: "{ x: number; y: number; width?: number }",
        description: "Where the button stands. It is one cell tall.",
        fields: [
          { name: "x", type: "number", description: "The button's left edge, in cells." },
          { name: "y", type: "number", description: "The button's top edge, in cells." },
          { name: "width", type: "number", optional: true, description: "How wide it is, in cells.", absent: "As wide as its label asks, and never under two cells." },
        ],
      },
    ],
    returns: { type: "void", description: "Nothing." },
  },
  {
    name: "readout",
    kind: "method",
    signature: 'readout(id: string, at: { x: number; y: number; text?: string; size?: number; tone?: string; face?: "body" | "mono" }): void',
    description: "Puts a number or a text on the sheet, to stay there.",
    about: ["A readout is the part's own: it sets one by an id, and changes its text later through the [scene](/reference/board-context#scene). The `+N` that rises from a scoring event and a callout are the SDK's, and need none."],
    params: [
      { name: "id", type: "string", description: "The readout's name, the part's own to choose." },
      {
        name: "at",
        type: '{ x: number; y: number; text?: string; size?: number; tone?: string; face?: "body" | "mono" }',
        description: "Where it stands and how it is set.",
        fields: [
          { name: "x", type: "number", description: "Its centre, in cells from the sheet's left edge." },
          { name: "y", type: "number", description: "Its centre, in cells from the sheet's top edge." },
          { name: "text", type: "string", optional: true, description: "What it says.", absent: "Nothing, until the part sets it." },
          { name: "size", type: "number", optional: true, description: "Its height, in cells.", absent: "Half a cell." },
          { name: "tone", type: "string", optional: true, description: "One of the theme's colours, by its name.", absent: "The theme's cream." },
          { name: "face", type: '"body" | "mono"', optional: true, description: "Which of the theme's type it is set in.", absent: "`mono`.", values: [{ value: '"body"', description: "The theme's body type, for words." }, { value: '"mono"', description: "The theme's even-width type, for numbers." }] },
        ],
      },
    ],
    returns: { type: "void", description: "Nothing." },
  },
  {
    name: "canvas",
    kind: "method",
    signature: "canvas(id: string, item: { x?: number; y?: number; width?: number; height?: number; under?: boolean; paint(pen: Pen, frame: Frame): void }): void",
    description: "Sets aside a part of the sheet that the board file paints by hand.",
    about: [
      "A canvas is for what the scene has no shape for: a heat line, a wall with ports in it, a hatch. The pen is the plain 2D canvas, set so that one unit is one cell and the origin is the canvas's own corner.",
      "`paint` runs every frame, so what it draws may follow the part's state as a `drift` moves it.",
    ],
    params: [
      { name: "id", type: "string", description: "The canvas's name, the part's own to choose." },
      {
        name: "item",
        type: "{ x?: number; y?: number; width?: number; height?: number; under?: boolean; paint(pen: Pen, frame: Frame): void }",
        description: "Where the canvas is, whether it lies under the pieces, and how it is painted.",
        fields: [
          { name: "x", type: "number", optional: true, description: "Its left edge, in cells.", absent: "The field's left edge." },
          { name: "y", type: "number", optional: true, description: "Its top edge, in cells.", absent: "The field's top edge." },
          { name: "width", type: "number", optional: true, description: "Its width, in cells.", absent: "The field's width." },
          { name: "height", type: "number", optional: true, description: "Its height, in cells.", absent: "The field's height." },
          { name: "under", type: "boolean", optional: true, description: "Whether it is painted below the pieces.", absent: "Over the pieces.", values: [{ value: "true", description: "Painted below the pieces and the marks." }, { value: "false", description: "Painted over them." }] },
          { name: "paint", type: "(pen: Pen, frame: Frame) => void", description: "Paints the canvas. See [`Pen`](/reference/board-sdk#pen) and [`Frame`](/reference/board-sdk#frame).", rules: [must("Take every colour from `frame.tone`, by a name of the theme. A board file types no colour.")] },
        ],
      },
    ],
    returns: { type: "void", description: "Nothing." },
  },
];

const PLAYBACK: readonly Member[] = [
  {
    name: "together",
    kind: "property",
    signature: "readonly together: readonly Event[]",
    description: "Every event that plays with this one, this one among them: the events of one cascade step, or a run of one event in a row, such as a board dealt a cell at a time.",
    about: ["A part reads it to play one event by what came with it: two lines that clear in one step are a double, and a fresh piece after a chain swells in behind it."],
  },
  {
    name: "changes",
    kind: "method",
    signature: "changes(how?: { travel?: number | ((cells: number) => number); arrive?: number | ((cells: number) => number); leave?: number; ease?: Ease; after?: (place: Cell) => number }): number",
    description: "Plays the event's board changes by the skin's motion, with any length or easing put in its place.",
    about: [
      "An event's changes are what it did to the board: pieces that arrived, left, travelled or changed. Played, each piece moves in the scene over the length the skin's [motion](/reference/skin#motion) gives that change.",
      "A part that claims an event and never asks for this has the changes made at once, with no motion.",
      "Left as the skin has them, the places of one event play the skin's stagger apart, in the order the event names them. Give `after` and the order is the part's own. A change of state is made at once unless the skin gives it a length: then the piece swells into what it has become.",
    ],
    params: [
      {
        name: "how",
        type: "{ travel?: number | ((cells: number) => number); arrive?: number | ((cells: number) => number); leave?: number; ease?: Ease; after?: (place: Cell) => number }",
        optional: true,
        description: "A length, in milliseconds, or an easing, in place of the skin's.",
        absent: "Every change plays as the skin's motion has it.",
        fields: [
          { name: "travel", type: "number | ((cells: number) => number)", optional: true, description: "How long a piece takes to travel.", absent: "The skin's length for a travel.", values: [{ value: "number", description: "One length for every piece." }, { value: "((cells: number) => number)", description: "A length worked out from how many cells the piece goes, so one that goes further may take longer." }] },
          { name: "arrive", type: "number | ((cells: number) => number)", optional: true, description: "How long a piece takes to arrive.", absent: "The skin's length for an arrival.", values: [{ value: "number", description: "One length for every piece." }, { value: "((cells: number) => number)", description: "A length worked out from how many cells the piece comes in over." }] },
          { name: "leave", type: "number", optional: true, description: "How long a piece takes to leave.", absent: "The skin's length for a leave." },
          { ...ease, description: "How every change eases.", absent: "As the skin's motion eases each change." },
          { name: "after", type: "(place: Cell) => number", optional: true, description: "How long a change is held back, in milliseconds, by the place it happens at: the cell a piece leaves, arrives on or travels to. A chain goes off one burst at a time this way.", absent: "Every change starts at once." },
        ],
        rules: [must("Take a length from `ctx.length(name)`, where the skin holds it. A board file types no length.")],
      },
    ],
    returns: { type: "number", description: "How long the changes take, in milliseconds." },
  },
  {
    name: "tween",
    kind: "method",
    signature: "tween(ms: number, step: (t: number) => void, ease?: Ease): void",
    description: "Runs a step of the part's own every frame for a while, and holds the board until it ends.",
    params: [
      { name: "ms", type: "number", description: "How long it runs, in milliseconds." },
      { name: "step", type: "(t: number) => void", description: "Called every frame with how far through it is, from 0 to 1, eased. It changes the part's state or the scene." },
      ease,
    ],
    returns: { type: "void", description: "Nothing." },
  },
  {
    name: "drift",
    kind: "method",
    signature: "drift(ms: number, step: (t: number) => void, ease?: Ease): void",
    description: "Runs a step every frame for a while, as `tween` does, and never holds the board.",
    about: ["The next event plays, and touches are taken, while it runs. It is for motion that only follows the round, such as a line easing to its new row."],
    params: [
      { name: "ms", type: "number", description: "How long it runs, in milliseconds." },
      { name: "step", type: "(t: number) => void", description: "Called every frame with how far through it is, from 0 to 1, eased." },
      ease,
    ],
    returns: { type: "void", description: "Nothing." },
  },
  {
    name: "wait",
    kind: "method",
    signature: "wait(ms: number): void",
    description: "Holds the board for at least this long: a cost the puzzle means.",
    about: ["Reduced motion makes every change at once, and still keeps a wait, since the time is part of the puzzle and not of its look. The ceiling of a second for one entry still caps it."],
    params: [{ name: "ms", type: "number", description: "How long the board is held, in milliseconds." }],
    returns: { type: "void", description: "Nothing." },
  },
  {
    name: "mark",
    kind: "method",
    signature: "mark(mark: Mark): void",
    description: "Draws a mark while the event plays, and takes it away when it has played.",
    about: ["A mark that should stay after the event is the part's own: set it with the context's [`mark`](/reference/board-context#mark)."],
    params: [{ name: "mark", type: "Mark", description: "The mark: its shape, its places and its tone. See [`Mark`](/reference/board-sdk#mark)." }],
    returns: { type: "void", description: "Nothing." },
  },
  {
    name: "callout",
    kind: "method",
    signature: "callout(key: string, rank?: number): void",
    description: "Says one of the puzzle's texts over the board.",
    about: ["One entry shows at most one callout: the highest rank asked for, by any part, wins. A higher rank is also set bigger."],
    params: [
      { name: "key", type: "string", description: "The key of a text the document declares under [`texts`](/reference/puzzle#texts), such as `callout.double`. The skin's words give what it says.", rules: [never("Pass the words themselves. Every word a player reads is in the skin.")] },
      { name: "rank", type: "number", optional: true, description: "How much it matters beside another callout of the same entry.", absent: "1." },
    ],
    returns: { type: "void", description: "Nothing." },
  },
];

const MOVES: readonly Member[] = [
  {
    name: "make",
    kind: "method",
    signature: "make(move: AnyMove): void",
    description: "Hands a move to the host, which plays it into the round.",
    about: ["The board never plays a move itself. The host asks the rules, and what the move did comes back as events, to `play`. A move the rules refuse does nothing."],
    params: [{ name: "move", type: "AnyMove", description: "The move: its id under `move`, and a value for each field the document's [`moves`](/reference/puzzle#moves) declares for it." }],
    returns: { type: "void", description: "Nothing." },
  },
  {
    name: "preview",
    kind: "method",
    signature: "preview(move: AnyMove): readonly Event[] | null",
    description: "Asks what a move would do, without making it.",
    about: ["A preview stops where luck comes in: it gives the events up to the first that brings a new piece onto the board. A board never shows a piece the deal has not dealt."],
    params: [{ name: "move", type: "AnyMove", description: "The move to try." }],
    returns: {
      type: "readonly Event[] | null",
      description: "What the move would report.",
      values: [
        { value: "readonly Event[]", description: "The events it would report, in order, before luck comes in." },
        { value: "null", description: "The rules would refuse the move." },
      ],
    },
  },
  {
    name: "cursor",
    kind: "property",
    signature: "readonly cursor: Cell",
    description: "Where the keys' cursor is.",
  },
];

// ---- a part's hooks

const arrange: Member = {
  name: "arrange",
  kind: "hook",
  page: true,
  given: "board",
  signature: "arrange(sheet: Sheet, ctx: Ctx<S>): void",
  description: "Lays out the sheet: where the board stands, and what else is on it.",
  about: [
    "Every part's `arrange` runs, in the order of the list, so a part builds on the ones before it. The stock `grid()` places the field first. A part after it may move the field, make the sheet bigger, and add a zone, a readout or a canvas.",
    "It lays out and nothing else. Pieces reach the scene from events, never from here.",
  ],
  absent: "The part lays nothing out. A part that only plays events or takes touches needs none.",
  asked: "Once, as the board is mounted for a round.",
  before: ["The scene is empty, and its sheet has no size.", "Every part's state is new, from its `state`."],
  after: ["The next part's `arrange` runs.", "After the last, the host scales the sheet to the screen and the round's first events play."],
  params: [{ name: "sheet", type: "Sheet", description: "What the part lays out with. Its members are defined below." }, ctx],
  returns: { type: "void", description: "Nothing." },
  rules: [must("Lay out in cells. The sheet is measured in cells, the unit a piece's drawing fills, and the host does the scaling."), never("Put a piece on the sheet. A piece arrives on an event."), NO_CLOCK],
  members: [{ title: "The sheet", name: "sheet", note: "What `arrange` is handed to lay out with.", members: SHEET }],
  examples: [
    hooks(
      "A wall round the board",
      `arrange(sheet) {
  // A cell of room on every side.
  const field = sheet.field({ x: 1, y: 1 });
  const [width, height] = [field.width + 2, field.height + 2];
  sheet.size(width, height);
  sheet.canvas("wall", {
    x: 0,
    y: 0,
    width,
    height,
    under: true,
    paint(pen, frame) {
      pen.lineWidth = 0.05;
      pen.strokeStyle = frame.tone("line");
      pen.strokeRect(0.9, 0.9, width - 1.8, height - 1.8);
    },
  });
}`,
      { note: "The part stands after `grid()`, which has placed the field. It moves the field in by a cell and paints under the pieces." },
    ),
  ],
};

const play: Member = {
  name: "play",
  kind: "hook",
  page: true,
  given: "board",
  signature: "play(event: Event, playback: Playback, ctx: Ctx<S>): boolean | void",
  description: "Plays one event its own way, or declines it.",
  about: [
    "A board plays from events alone. Each event goes to the parts in order, and the first to give back `true` has claimed it. An event no part claims is played by the SDK: its board changes by the skin's motion, its points rising from where it earned them.",
    "A part may also watch an event and decline it, to keep something of its own in step: its state, or a mark that stays. What it asked of the playback is kept only if it claims the event.",
  ],
  absent: "The part plays no event its own way.",
  asked: "Once for each event of the round, until a part claims it. Events of one cascade step are asked together and play together, and the next step starts when they end.",
  before: ["The round has already changed: an event says what happened. The scene still shows the board as it was before the event."],
  after: ["A claimed event plays as the part asked. A declined one goes to the next part, and after the last to the SDK.", "The scene then holds what the round holds."],
  params: [
    { name: "event", type: "Event", description: "The event: its id, its fields, its board changes, and its points where it scored. See [`Event`](/reference/board-sdk#event)." },
    { name: "playback", type: "Playback", description: "How the part plays it. Its members are defined below." },
    ctx,
  ],
  returns: CLAIM,
  rules: [
    must("Leave the scene holding what the round holds once the event has played. Claim an event and its changes are the part's to play: ask for `playback.changes()`, or they are made at once."),
    only("Hold the board for a cost the puzzle means, with `playback.wait`. Motion that only decorates runs on `drift`, which holds nothing."),
    never("Hold the board in a ticking puzzle. Its round runs on with the clock, and a tick's travel takes one tick."),
    NO_RULES,
    NO_CLOCK,
  ],
  members: [{ title: "The playback", name: "playback", note: "What `play` is handed. Everything asked of it runs on the SDK's clock.", members: PLAYBACK }],
  examples: [
    hooks(
      "Call out lines that clear together",
      `play(event, playback) {
  if (event.event !== "clear") return;
  const lines = playback.together.filter((e) => e.event === "clear").length;
  if (lines < 2) return;
  playback.changes();
  playback.callout("callout.double", lines);
  return true;
}`,
      { note: "One line is left to the SDK. Two or more are claimed: their changes play as the skin has them, and a text of the puzzle is said over the board." },
    ),
    hooks(
      "A rise that gathers speed",
      `play(event, playback, ctx) {
  if (event.event !== "rise") return;
  const one = ctx.length("rise");
  playback.changes({ travel: (cells) => one * Math.sqrt(cells), ease: "in" });
  return true;
}`,
      { note: "The length is the skin's, by its name. A piece that goes further takes longer, though less than twice as long for twice as far." },
    ),
  ],
};

const touch: Member = {
  name: "touch",
  kind: "hook",
  page: true,
  given: "board",
  signature: "touch(gesture: Gesture, moves: Moves, ctx: Ctx<S>): boolean | void",
  description: "Takes a gesture, and makes a move of it or declines it.",
  about: [
    "A gesture is what a pointer, a finger or the keys said, in places and never in points on a screen. There are nine. The keys make the six that name places: arrows move a cursor and point, Enter or Space taps, and Shift with either holds. A pick and a carry start on a zone's spot, and a cross is a press drawn from place to place, which only a pointer or a finger makes, so a board that takes them gives the keys a way of its own. See [`Gesture`](/reference/board-sdk#gesture).",
    "Each gesture goes to the parts in order, and the first to give back `true` has claimed it. An arrow key no part claims as a point is offered again as a swipe that way, so a move that names no place is made by keys.",
  ],
  absent: "The part takes no touch. A board with no part that does plays its round and takes no move.",
  asked: "Once for each gesture, until a part claims it. No gesture is offered while the board is held.",
  before: ["The SDK has turned the pointer, the finger or the key into a gesture, with the places it names."],
  after: ["A move handed to `moves.make` goes to the host, and what it did comes back as events.", "A swipe a part claims ends the press, so one drag makes one move."],
  params: [
    { name: "gesture", type: "Gesture", description: "The gesture, and how it was made: by mouse, touch or keys." },
    { name: "moves", type: "Moves", description: "What the part makes moves with. Its members are defined below." },
    ctx,
  ],
  returns: CLAIM,
  rules: [
    must("Make every move the document declares by the arrow keys and Enter alone, across the board's parts. Every board is held to it."),
    must("Give a finger a way that needs no hover: a tap on each place, or a drag."),
    NO_RULES,
    NO_CLOCK,
  ],
  members: [{ title: "The moves", name: "moves", note: "What `touch` is handed.", members: MOVES }],
  examples: [
    hooks(
      "A swipe that names no place",
      `touch(gesture, moves) {
  if (gesture.gesture !== "swipe") return false;
  moves.make({ move: "slide", way: gesture.direction });
  return true;
}`,
      { note: "The part claims no point, so an arrow key reaches it as a swipe. One hook serves the finger, the mouse and the keys." },
    ),
    hooks(
      "Show what a move would clear",
      `touch(gesture, moves, ctx) {
  if (gesture.gesture === "leave") {
    ctx.mark("preview", null);
    return true;
  }
  if (gesture.gesture !== "point") return;
  const would = moves.preview({ move: "pop", at: gesture.at }) ?? [];
  const cleared = would.flatMap((e) => e.changes.flatMap((c) => (c.change === "leave" ? [c.at] : [])));
  ctx.mark("preview", cleared.length > 0 ? { shape: "ring", places: cleared, tone: "cream", alpha: 0.7 } : null);
  return true;
}`,
    ),
  ],
};

const rest: Member = {
  name: "rest",
  kind: "hook",
  page: true,
  given: "board",
  signature: "rest(time: number, ctx: Ctx<S>, moves: Moves): void",
  description: "Runs each frame while nothing plays: the board at rest.",
  about: ["It is for what a board shows while it waits for the player, such as the host's hint breathing. A mark it sets lasts that frame, so a part that stops setting it has taken it away."],
  absent: "The part shows nothing of its own at rest.",
  asked: "Every frame while no event is playing. Every part's `rest` runs.",
  before: ["Every event has played, and the scene holds what the round holds."],
  after: ["The scene is painted."],
  params: [
    { name: "time", type: "number", description: "The time the host handed the board for this frame, in milliseconds. It is the only clock a board has." },
    ctx,
    { name: "moves", type: "Moves", description: "What a part asks the rules with while the board rests: `moves.preview` says what a move would do, so a board can mark every place a piece in hand may go. See [`moves.preview`](/reference/board#moves-preview)." },
  ],
  returns: { type: "void", description: "Nothing." },
  rules: [never("Change what the round holds, or make a move."), NO_CLOCK],
  examples: [
    hooks(
      "The host's hint, breathing",
      `rest(time, ctx) {
  if (!ctx.hinted) return;
  const alpha = 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006));
  ctx.mark("hint", { shape: "span", places: ctx.hinted, tone: "cream", alpha });
}`,
    ),
  ],
};

const WHOLE_FILE = `import { board, grid, part, tap } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

/** A chain bursts ringed in amber, and is called out. */
const chains = part({
  name: "chains",
  play(event, playback, ctx) {
    if (event.event !== "chain") return;
    const spent = event.changes.flatMap((c) => (c.change === "leave" ? [c.at] : []));
    playback.changes({ leave: ctx.length("burst") });
    playback.mark({ shape: "ring", places: spent, tone: "amber" });
    playback.callout("callout.chain", event.fields.size as number);
    return true;
  },
});

export default board(document, [grid(), chains, tap()]);`;

export const BOARD_PART_ROOT: SdkRoot = {
  root: "board",
  sdk: "board",
  name: "BoardPart",
  generic: "<S>",
  title: "A board part",
  lede: "A board file is a list of parts. A part has a name, a state of its own and four hooks, each optional: it lays out, plays events, takes touches and rests.",
  about: [
    `A project draws itself with a board file, \`board.ts\`, beside its document. The file's one export is \`board(document, [parts])\`, and each part is a stock one or one of the puzzle's own, written with \`part({...})\`. A project that brings no board file is drawn by the stock board. [Drawing the board](${GUIDE}) walks through writing one.`,
    "The parts are asked in the order of the list. Every part's `arrange` and `rest` run. An event or a gesture goes to the first part whose hook gives back `true`, so a puzzle's own part stands ahead of a stock one to play something its own way.",
    "A board is presentation only. It is told events and paints a scene. It computes no score, holds no rule, and reads no clock but the time it is handed.",
  ],
  groups: [
    {
      title: "What a part is",
      members: [
        { name: "name", kind: "property", signature: "readonly name: string", description: "The part's name. No two parts of one board share one." },
        {
          name: "state",
          kind: "property",
          signature: "readonly state?: () => S",
          description: "Makes the part's own state as a round starts. Every hook reads and changes it as `ctx.state`.",
          about: ["The state is the board's, never the round's: it starts again every round and is never logged. It holds what the part shows and the events do not carry on, such as a place the player has picked."],
        },
      ],
    },
    { title: "Hooks", note: "Each is optional. A part with none does nothing.", members: [arrange, play, touch, rest] },
  ],
  holds: {
    title: "What every board file keeps",
    items: [
      "It imports the board SDK and the document beside it, and nothing else.",
      "It reads no clock, starts no timer and asks for no chance. A board stopped on a frame is drawn again the same.",
      "It types no colour, no length and no word. Colours are the theme's by name, lengths are the skin's by name, and every word is a text the document declares.",
      "Every piece type is told from every other by its drawing alone, never by colour.",
      "Every move the document declares is made by the arrow keys and Enter alone.",
      "After every event, the scene holds what the round holds.",
    ],
  },
  example: file("A whole board file", WHOLE_FILE, "The stock grid, a part of the puzzle's own ahead of the stock tap, and one export."),
};

// ---- the context

const prop = (name: string, signature: string, description: string, extra: Partial<Member> = {}): Member => ({ name, kind: "property", signature, description, ...extra });

export const BOARD_CTX_ROOT: SdkRoot = {
  root: "board-context",
  sdk: "board",
  name: "Ctx",
  generic: "<S>",
  title: "A part's context",
  lede: "What every hook of a board part is handed: the document, the round's settings, the skin, the scene, and the part's own state and marks.",
  about: [
    "A board's context is not a rules context. It holds nothing of the round but what a seat may see drawn: the scene. A part reads the round from the events `play` is handed, and asks the rules a question only through a [preview](/reference/board#moves-preview).",
  ],
  groups: [
    {
      title: "The puzzle",
      members: [
        prop("document", "readonly document: Document", "The puzzle document, whole and expanded. A part reads what the puzzle declares from it: its moves, its gauges, its zones. See [the puzzle object](/reference/puzzle)."),
        prop("settings", "readonly settings: Settings", "The round's settings, by id: the document's defaults with what this round changed."),
        prop("seat", "readonly seat: number", "The seat the board is drawn for. In a puzzle for one it is 0."),
        prop("skin", "readonly skin: Skin", "The project's skin: its drawings, its terrain looks and its motion. See [the skin object](/reference/skin)."),
      ],
    },
    {
      title: "The scene",
      members: [
        prop("scene", "readonly scene: Scene", "What is on the board, as data: the sheet, the field, the pieces, the ground, the marks, the readouts and the canvases. The SDK paints it. See [`Scene`](/reference/board-sdk#scene).", { page: true, about: ["A part reads the scene freely, and changes what is its own: a readout's text, a piece's place while it is in flight. The pieces themselves follow the events."] }),
        {
          name: "at",
          kind: "method",
          page: true,
          signature: "at(place: Cell): ScenePiece | null",
          description: "The piece standing on a cell.",
          params: [{ name: "place", type: "Cell", description: "A cell of the field." }],
          returns: { type: "ScenePiece | null", description: "What stands there.", values: [{ value: "ScenePiece", description: "The piece on the cell, as the scene holds it." }, { value: "null", description: "The cell is empty, or off the field." }] },
        },
        {
          name: "terrain",
          kind: "method",
          page: true,
          signature: "terrain(place: Cell): string",
          description: "What a cell is, as opposed to the piece on it.",
          params: [{ name: "place", type: "Cell", description: "A cell, on the field or off it." }],
          returns: { type: "string", description: "The id of the cell's [terrain](/reference/puzzle#terrain). A cell with none is `plain`, and one off the field is `off`." },
        },
        {
          name: "zone",
          kind: "method",
          page: true,
          signature: "zone(id: string): (ScenePiece | null)[]",
          description: "What a zone holds, spot by spot.",
          params: [{ name: "id", type: "string", description: "The id of one of the document's [zones](/reference/puzzle#zones)." }],
          returns: { type: "(ScenePiece | null)[]", description: "The piece in each spot, counted from 0. An empty spot is `null`. A piece the seat may not see is there by its id, as the piece `unseen`." },
        },
        {
          name: "switched",
          kind: "method",
          page: true,
          signature: "switched(control: string): boolean",
          description: "Whether a control that is a switch is on.",
          about: ["A switch makes no move, so the round never hears of it: it is the board's own, it starts every round off, and a part reads it to decide what a tap does."],
          params: [{ name: "control", type: "string", description: "The id of one of the document's [controls](/reference/puzzle#controls)." }],
          returns: { type: "boolean", description: "Whether it is on.", values: [{ value: "true", description: "The switch is on." }, { value: "false", description: "It is off, or it is a button, or the stage has no such control." }] },
        },
        prop("hinted", "readonly hinted: readonly Cell[] | null", "The places the host's hint points at, or `null` while it gives none. A part shows them its own way, most often in `rest`."),
      ],
    },
    {
      title: "The part's own",
      members: [
        prop("state", "state: S", "The part's own state, made by its `state` as the round started. A hook changes it in place."),
        {
          name: "length",
          kind: "method",
          page: true,
          signature: "length(name: string): number",
          description: "A length of the skin's motion, by its name.",
          about: ["A board file types no length. It names one, and the skin's [`motion.lengths`](/reference/skin#motion) holds it, where the studio can tune it."],
          params: [{ name: "name", type: "string", description: "The length's name in the skin." }],
          returns: { type: "number", description: "The length, in milliseconds. 0 when the skin names none." },
        },
        {
          name: "mark",
          kind: "method",
          page: true,
          signature: "mark(id: string, mark: Mark | null): void",
          description: "Sets one of the part's own marks, or takes it away.",
          about: ["A mark set from `play` or `touch` stays until the part changes it. One set from `rest` lasts that frame. A mark that belongs to one event is the playback's [`mark`](/reference/board#playback-mark)."],
          params: [
            { name: "id", type: "string", description: "The mark's name, the part's own to choose." },
            { name: "mark", type: "Mark | null", description: "The mark, or nothing.", values: [{ value: "Mark", description: "The mark is set, in place of any the part had by that name." }, { value: "null", description: "The mark is taken away." }] },
          ],
          returns: { type: "void", description: "Nothing." },
          examples: [
            hooks(
              "Ring where the press may land",
              `play(event, playback, ctx) {
  if (event.event !== "strike") return;
  const reach = event.fields.reach as readonly Cell[];
  ctx.mark("reach", reach.length > 0 ? { shape: "ring", places: reach, tone: "cream" } : null);
  playback.changes();
  return true;
}`,
              { note: "The rules say where with each strike, as a field of the event. The mark stays until the next strike." },
            ),
          ],
        },
      ],
    },
  ],
  example: hooks(
    "Reading the context",
    `play(event, playback, ctx) {
  if (event.event !== "swap") return;
  const a = event.fields.a as Cell;
  if (ctx.terrain(a) !== "hot") return;
  const slow = ctx.length("slow");
  playback.changes({ travel: slow, ease: "in-out" });
  playback.wait(slow);
  return true;
}`,
    { note: "A swap on hot ground goes slowly, by a length the skin holds, and the board is held until it lands." },
  ),
};

export const BOARD_ROOTS: readonly SdkRoot[] = [BOARD_PART_ROOT, BOARD_CTX_ROOT];

// ---- the functions a board file calls

const PARTS_PARAM: Param = { name: "parts", type: "readonly BoardPart[]", description: "The board's parts, in the order they are asked in." };

export const BOARD_FUNCTIONS: readonly Member[] = [
  {
    name: "board",
    kind: "function",
    signature: "board(document: object, parts: readonly BoardPart[]): BoardDef",
    description: "A board: the document it draws, and its parts in order. A board file's default export is what it returns.",
    about: ["It is the twin of a rules file's one line. It checks that it was handed a puzzle document, that every part has a name and that no two share one."],
    params: [{ name: "document", type: "object", description: "The puzzle document, imported from `./puzzle.json` beside the board file." }, PARTS_PARAM],
    returns: { type: "BoardDef", description: "The board, for a host to mount." },
    refused: ["What it is handed is no puzzle document.", "A part has no name, or two parts share one."],
    examples: [file("A board file's one line", `import { board, grid, tap } from "@openseas/board";\nimport document from "./puzzle.json" with { type: "json" };\n\nexport default board(document, [grid(), tap()]);`)],
  },
  {
    name: "part",
    kind: "function",
    signature: "part<S = undefined>(part: BoardPart<S>): BoardPart<S>",
    description: "A board part, written the same way a stock one is.",
    about: ["It gives back what it was handed. What it does is type the hooks: `S` is the part's state, and every hook's `ctx.state` is that type."],
    params: [
      { name: "S", type: "any plain data", description: "The part's own state. Written once, as `part<{ picked: Cell | null }>({...})`. A part with no state leaves it out." },
      { name: "part", type: "BoardPart<S>", description: "The part: its name, its state and its hooks. See [a board part](/reference/board)." },
    ],
    returns: { type: "BoardPart<S>", description: "The same part, typed." },
  },
  {
    name: "grid",
    kind: "function",
    signature: "grid(): BoardPart",
    description: "The stock part that draws the document's board as a grid, filling the sheet.",
    about: ["It places the field and sizes the sheet to it, and claims nothing. Almost every board starts with it, and a part after it moves the field where it needs room."],
    params: [],
    returns: { type: "BoardPart", description: "The part, named `grid`." },
  },
  {
    name: "drag",
    kind: "function",
    signature: "drag(move?: string): BoardPart",
    description: "The stock part for a move of two places: a drag from one to the other, or a tap on each.",
    about: ["By the keys, Enter picks the place under the cursor and an arrow then makes the move that way. The place picked is ringed."],
    params: [{ name: "move", type: "string", optional: true, description: "The id of the move it makes.", absent: "The first move the document declares whose fields are two places." }],
    returns: { type: "BoardPart", description: "The part, named `drag`." },
  },
  {
    name: "tap",
    kind: "function",
    signature: "tap(move?: string): BoardPart",
    description: "The stock part for a move of one place: a tap on it.",
    about: ["By the keys, Enter or Space taps the place under the cursor."],
    params: [{ name: "move", type: "string", optional: true, description: "The id of the move it makes.", absent: "The first move the document declares whose one field is a place." }],
    returns: { type: "BoardPart", description: "The part, named `tap`." },
  },
  {
    name: "carry",
    kind: "function",
    signature: "carry(move: string): BoardPart",
    description: "The stock part for a move that takes a piece from a zone: a carry from its spot to a place, or a pick of the spot and a tap on the place.",
    about: ["The move's first place is the spot and its second the cell. A move of one place is made by the pick alone. By the keys, a digit picks a spot and Enter sets it down at the cursor. It takes only what begins in a zone the player takes from, so it stands before the part that makes the move from cells."],
    params: [{ name: "move", type: "string", description: "The id of the move it makes." }],
    returns: { type: "BoardPart", description: "The part, named `carry:<move>`." },
  },
  {
    name: "gauge",
    kind: "function",
    signature: "gauge(id: string): BoardPart",
    description: "The stock part that shows one of the document's gauges as a row of pips above the board.",
    about: ["A pip for each the gauge could hold, and a filled one for each it does, so it reads without colour. It follows the gauge from what each event sets and claims no event. It stands after the part that places the field, and moves the field down a row."],
    params: [{ name: "id", type: "string", description: "The id of one of the document's [gauges](/reference/puzzle#gauges)." }],
    returns: { type: "BoardPart", description: "The part, named `gauge`." },
  },
  {
    name: "stockBoard",
    kind: "function",
    signature: "stockBoard(document: object): BoardDef",
    description: "The stock board, which draws a project that brings no board file.",
    about: ["It is the grid, and the gesture the document's first move of a place or two takes: a tap or a drag. A move of another shape has no stock gesture, and the stock board then takes no move."],
    params: [{ name: "document", type: "object", description: "The puzzle document." }],
    returns: { type: "BoardDef", description: "The board." },
  },
];

// ---- every type the SDK names

const F = (name: string, type: string, description: string, extra: Partial<Param> = {}): Param => ({ name, type, description, ...extra });
const def = (name: string, description: string, extra: Partial<TypeDef> = {}): TypeDef => ({ name, definition: "", description, ...extra });

export interface BoardTypeGroup {
  readonly title: string;
  readonly note?: string;
  readonly types: readonly TypeDef[];
}

export const BOARD_TYPE_GROUPS: readonly BoardTypeGroup[] = [
  {
    title: "A board",
    types: [
      def("BoardDef", "What a board file exports: the document it draws, and its parts in order.", {
        fields: [F("document", "Document", "The puzzle document the board draws."), F("parts", "readonly BoardPart[]", "The parts, in the order they are asked in. See [a board part](/reference/board).")],
      }),
    ],
  },
  {
    title: "Gestures",
    note: "What a pointer, a finger or the keys said, in places and never in points on a screen.",
    types: [
      def("Gesture", "One thing the player did on the board. A part's `touch` is handed it.", {
        forms: [
          { label: "point", type: '{ gesture: "point"; at: Cell; by: By }', description: "A place is pointed at and nothing is pressed: a mouse over it, a finger held on it, or the keys' cursor moved to it by an arrow." },
          { label: "tap", type: '{ gesture: "tap"; at: Cell; by: By }', description: "A place was pressed and let go. By the keys: Enter or Space at the cursor." },
          { label: "swipe", type: '{ gesture: "swipe"; from: Cell; direction: Direction; by: By }', description: "A press has moved most of a cell one way and is still down. A part that claims it ends the press. An arrow key no part claimed as a point is a swipe from the cursor." },
          { label: "cross", type: '{ gesture: "cross"; from: Cell; at: Cell; by: By }', description: "A press that began on one place has come onto the middle of another and is still down: a line drawn through places, a place at a time. The press goes on, and ends as a drag or a tap." },
          { label: "drag", type: '{ gesture: "drag"; from: Cell; to: Cell; by: By }', description: "A press began on one place and was let go on another." },
          { label: "hold", type: '{ gesture: "hold"; at: Cell; by: By }', description: "A press has stayed on one place a while and is still down. A part that claims it ends the press, and one no part claims is still a tap when it is let go. By the keys: Shift with Enter or Space." },
          { label: "pick", type: '{ gesture: "pick"; zone: string; spot: number; by: By }', description: "A spot of a zone was pressed and let go: a piece in a hand or a tray, by the zone's id and the spot counted from 0." },
          { label: "carry", type: '{ gesture: "carry"; zone: string; spot: number; to: Cell; by: By }', description: "A press began on a zone's spot and was let go on a place: a piece carried from a hand onto the board in one drag." },
          { label: "leave", type: '{ gesture: "leave" }', description: "The pointer left the board." },
          { label: "cancel", type: '{ gesture: "cancel" }', description: "Escape, or a press that was broken off. A part drops what the player had picked." },
        ],
      }),
      def("By", "How a gesture was made. A part may answer each its own way: a mouse can hover, and a finger cannot.", {
        values: [
          { value: '"mouse"', description: "A mouse or a pen." },
          { value: '"touch"', description: "A finger." },
          { value: '"keys"', description: "The arrow keys, Enter, Space or Escape." },
        ],
      }),
    ],
  },
  {
    title: "The scene",
    note: "What is on a board, as data. A part describes it, and the SDK paints it.",
    types: [
      def("Scene", "Everything a board shows, measured in cells.", {
        fields: [
          F("sheet", "{ width: number; height: number }", "The sheet's size, in cells. The host scales it to fit a screen."),
          F("field", "Field | null", "The puzzle's board on the sheet, or `null` before a part has placed it.", { values: [{ value: "Field", description: "The field, where a part placed it." }, { value: "null", description: "No part has placed the field yet." }] }),
          F("zones", "Zone[]", "The zones a part placed, each a strip of spots."),
          F("controls", "ControlItem[]", "The puzzle's controls the round's stage has, each a button."),
          F("pieces", "ScenePiece[]", "Every piece the seat can see, on the board and in the zones."),
          F("ground", "(Ground | null)[][]", "The terrain of each of the field's cells, row by row. A plain cell is `null`."),
          F("marks", "Record<string, Mark>", "Every mark that is set, by its part and id."),
          F("readouts", "Record<string, Readout>", "Every readout on the sheet, by its id."),
          F("canvases", "CanvasItem[]", "The parts of the sheet painted by hand, in the order they were added."),
        ],
      }),
      def("Field", "The puzzle's board on the sheet: its cells, as a grid.", {
        fields: [
          F("shape", '"grid"', "The field's shape. A board of rings has no stock field yet."),
          F("x", "number", "Its left edge on the sheet, in cells."),
          F("y", "number", "Its top edge on the sheet, in cells."),
          F("width", "number", "How many cells wide it is."),
          F("height", "number", "How many cells tall it is."),
          F("terrain", "boolean", "Whether the SDK paints each cell's terrain by the skin's look.", { values: [{ value: "true", description: "The SDK paints the terrain." }, { value: "false", description: "The board paints its own ground." }] }),
          F("pieces", "boolean", "Whether the SDK paints the pieces by the skin's drawings. The scene holds every piece either way.", { values: [{ value: "true", description: "The SDK paints the pieces." }, { value: "false", description: "The board paints its own, on a canvas." }] }),
          F("drop", "((column: number) => number) | null", "How far down each column stands, in cells. A part may change what it gives as it plays an event, before it asks for the event's changes: a piece then travels to where its column now stands.", { values: [{ value: "((column: number) => number)", description: "Each column stands that far down." }, { value: "null", description: "A plain grid." }] }),
          F("shift", "((row: number) => number) | null", "How far right each row stands, in cells: a honeycomb on its side. A part may change what it gives as it plays an event, before it asks for the event's changes: a piece then travels to where its row now stands. A field takes drop or shift, not both.", { values: [{ value: "((row: number) => number)", description: "Each row stands that far right." }, { value: "null", description: "A plain grid." }] }),
        ],
      }),
      def("Zone", "One of the puzzle's zones on the sheet, as a strip of spots.", {
        fields: [F("id", "string", "The zone's id in the document."), F("x", "number", "Its left edge, in cells."), F("y", "number", "Its top edge, in cells."), F("spots", "number", "How many spots it shows."), F("across", "boolean", "Which way it runs.", { values: [{ value: "true", description: "Left to right." }, { value: "false", description: "Top to bottom." }] })],
      }),
      def("ControlItem", "One of the puzzle's controls on the sheet, as a button one cell tall.", {
        fields: [
          F("id", "string", "The control's id in the document."),
          F("x", "number", "Its left edge, in cells."),
          F("y", "number", "Its top edge, in cells."),
          F("width", "number", "How wide it is, in cells."),
          F("label", "string", "What it says: the skin's text `control.<id>`, or its id where the skin has none."),
          F("key", "string", "Its letter."),
          F("switch", "boolean", "Whether it is a switch.", { values: [{ value: "true", description: "It makes no move, and is on or off." }, { value: "false", description: "It is a button that makes a move." }] }),
          F("on", "boolean", "Whether a switch is on.", { values: [{ value: "true", description: "The switch is on." }, { value: "false", description: "It is off. A button is never on." }] }),
        ],
      }),
      def("ScenePiece", "A piece in the scene: the round's piece, and where and how it is drawn.", {
        detail: ["It has every member of a [`Piece`](#piece), and these. `at` is the round's own fact. `x` and `y` are where it is drawn, which is where it stands unless it is in flight."],
        fields: [
          F("at", "Cell | null", "The cell it stands on.", { values: [{ value: "Cell", description: "The cell." }, { value: "null", description: "It stands on no cell: it is in a zone, in hand, or has left." }] }),
          F("spot", "Spot | null", "The spot of a zone it lies in.", { optional: true, absent: "It lies in no zone.", values: [{ value: "Spot", description: "The spot." }, { value: "null", description: "It lies in no zone: it stands on a cell, or has left." }] }),
          F("x", "number", "Where its centre is drawn, in cells from the sheet's left edge."),
          F("y", "number", "Where its centre is drawn, in cells from the sheet's top edge."),
          F("scale", "number", "How big it is drawn. 1 fills a cell."),
          F("alpha", "number", "How solid it is drawn, from 0 to 1."),
          F("leaving", "boolean", "Whether it has left the round and is still playing out.", { values: [{ value: "true", description: "It has left, and is drawn until its leave has played." }, { value: "false", description: "It is in the round." }] }),
        ],
      }),
      def("Mark", "A mark at places: how a board points something out without colour alone.", {
        fields: [
          F("shape", '"ring" | "span" | "line" | "wash"', "What is drawn.", { values: [{ value: '"ring"', description: "A ring round each place." }, { value: '"span"', description: "One ring round them all." }, { value: '"line"', description: "A line through them, in order." }, { value: '"wash"', description: "A wash over each." }] }),
          F("places", "readonly Cell[]", "The places it marks."),
          F("tone", "string", "One of the theme's colours, by its name."),
          F("alpha", "number", "How solid it is drawn, from 0 to 1.", { optional: true, absent: "Solid." }),
          F("dash", "boolean", "Whether its line is dashed.", { optional: true, absent: "A whole line.", values: [{ value: "true", description: "Dashed." }, { value: "false", description: "A whole line." }] }),
        ],
      }),
      def("Readout", "A number or a text on the sheet, centred on a point.", {
        fields: [
          F("x", "number", "Its centre, in cells from the sheet's left edge."),
          F("y", "number", "Its centre, in cells from the sheet's top edge."),
          F("text", "string", "What it says."),
          F("size", "number", "Its height, in cells."),
          F("tone", "string", "One of the theme's colours, by its name."),
          F("alpha", "number", "How solid it is drawn, from 0 to 1."),
          F("face", '"body" | "mono"', "Which of the theme's type it is set in.", { values: [{ value: '"body"', description: "The body type, for words." }, { value: '"mono"', description: "The even-width type, for numbers." }] }),
          F("scale", "number", "How big it is drawn beside its size. 1 is its size."),
        ],
      }),
      def("CanvasItem", "A part of the sheet the board file paints by hand, as the scene holds it.", {
        fields: [
          F("id", "string", "Its name."),
          F("x", "number", "Its left edge, in cells."),
          F("y", "number", "Its top edge, in cells."),
          F("width", "number", "Its width, in cells."),
          F("height", "number", "Its height, in cells."),
          F("under", "boolean", "Whether it is painted below the pieces.", { values: [{ value: "true", description: "Below the pieces." }, { value: "false", description: "Over them." }] }),
          F("paint", "(pen: Pen, frame: Frame) => void", "Paints it, every frame."),
        ],
      }),
      def("Frame", "What a canvas is painted with: the frame's time, its own size, the theme's colours and type, and the skin's drawings.", {
        fields: [
          F("time", "number", "The time the host handed the board for this frame, in milliseconds."),
          F("width", "number", "The canvas's width, in cells."),
          F("height", "number", "The canvas's height, in cells."),
          F("tone", "(token: string) => string", "One of the theme's colours by its name, as a colour the pen takes."),
          F("face", '(face: "body" | "mono") => string', "The theme's type by its face, as a font family the pen's `font` takes. A board file names no typeface."),
          F("draw", "(pen: Pen, drawing: string, at: { x: number; y: number; size?: number; turn?: number; flip?: boolean; count?: number; tone?: string; alpha?: number }) => void", "Paints one of the skin's drawings by its key, a cell in size, centred on `x`, `y` in the canvas's cells. It may be sized, turned by quarter turns, mirrored, and given a count for its counted mark. Left without a tone it wears its own tint."),
        ],
      }),
      def("Pen", "The pen a canvas paints with: as much of the plain 2D canvas as a board uses. A browser's own 2D context is one.", {
        detail: ["It is set so that one unit is one cell and the origin is the canvas's own corner. Its members are the 2D canvas's, with the same names and meanings."],
      }),
    ],
  },
  {
    title: "The skin, as a board reads it",
    note: "A board is handed the project's skin. Each of these is defined in full on [the skin object](/reference/skin).",
    types: [
      def("Skin", "A project's skin, as a board is given it: its theme, its drawings, its terrain looks, what it shows for each event and its motion."),
      def("Drawing", "A piece's drawing: layers on the 24-unit square, painted in one colour, with a mark to repeat where the piece shows a count."),
      def("Layer", "One shape of a drawing: a rect, a disc, a poly, a bar, an arc or a path."),
      def("LayerBase", "What every layer may say: its name, whether it is cut out of the layers under it, and how it is turned or repeated."),
      def("TerrainLook", "A terrain's look: its wash, and the edge or the drawing that tells it from other ground without colour."),
      def("EventDress", "What the skin shows for one event: the marks drawn from the event's own places while it plays, and the place field its points rise from. The SDK plays both, whether or not a part claims the event."),
      def("SkinMark", "A mark the skin draws for an event: a ring at a place field of the event, or a line through its places, in one of the theme's colours. Amber where it names none."),
      def("Motion", "The skin's motion: how each of the four board changes plays, the stagger between the places of one event, the beat's pulse, and the lengths a board file plays its own motion by, each by a name."),
      def("Beat", "The beat's pulse: how long it lasts, the theme's colour it pulses in, and how strong it is from the smallest moment to the biggest. The SDK plays it over the whole board on the puzzle's moment, and as one still flash under reduced motion."),
      def("ChangeMotion", "How one board change plays: how long, how it eases, and for a leave, whether the piece shrinks or fades."),
      def("Ease", "How a step eases.", { values: EASE_VALUES.map((v) => ({ value: `"${v.value}"`, description: v.description })) }),
    ],
  },
  {
    title: "The puzzle's own shapes",
    note: "What a board reads of the round. A board file imports these from the board SDK too, so it imports nothing else.",
    types: [
      def("Event", "What a round reports. A board plays from these alone.", {
        fields: [
          F("event", "string", "The event's id, one the document declares under [`events`](/reference/puzzle#events)."),
          F("fields", "Readonly<Record<string, unknown>>", "A value for each field the document declares for the event. A place is a `Cell`, and places a list of them."),
          F("points", "number", "What it is worth, before any multiplier that holds for the whole move.", { optional: true, absent: "The event carries no points." }),
          F("step", "number", "Which step of the cascade it is part of, counted from 1.", { optional: true, absent: "The event counts as no step." }),
          F("changes", "readonly Change[]", "What it did to the board. See [`Change`](#change)."),
          F("spots", "readonly SpotChange[]", "What it did in the zones alone. See [`SpotChange`](#spotchange).", { optional: true, absent: "It changed nothing in a zone that the board's own changes do not say." }),
          F("signals", "readonly { readonly id: string; readonly value: number | boolean }[]", "The signals out it set, each to its new value.", { optional: true, absent: "It set none." }),
          F("sets", "readonly { readonly id: string; readonly value: number }[]", "The gauges and stats it set, each to its new value.", { optional: true, absent: "It set none." }),
          F("tick", "number", "In a ticking puzzle, the tick it happened on, counted from 1.", { optional: true, absent: "The puzzle's tempo is still." }),
          F("tasks", "readonly ({ readonly task: string; readonly opened: Readonly<Record<string, unknown>> } | { readonly task: string; readonly done: true })[]", "The tasks it opened, each with what the task holds, and the tasks it finished.", { optional: true, absent: "It opened and finished none." }),
        ],
      }),
      def("Change", "One thing an event did to the board.", {
        forms: [
          { label: "arrive", type: '{ change: "arrive"; at: Cell; piece: Piece; from: string | Spot }', description: "A piece came onto a cell, from an edge or in place. From a spot, it is the piece that lay there, taken from its zone with its id." },
          { label: "leave", type: '{ change: "leave"; at: Cell; to?: Spot }', description: "The piece on a cell left the board. With `to`, it was put in that spot of a zone and keeps its id." },
          { label: "travel", type: '{ change: "travel"; from: Cell; to: Cell }', description: "A piece went from one cell to another." },
          { label: "change of a piece", type: '{ change: "change"; at: Cell; piece: Piece }', description: "The piece on a cell changed what it is: its kind or its state." },
          { label: "change of terrain", type: '{ change: "change"; at: Cell; terrain: string; state?: string }', description: "A cell's terrain changed." },
        ],
      }),
      def("SpotChange", "One thing an event did in a zone that never touched the board.", {
        forms: [
          { label: "arrive", type: '{ change: "arrive"; at: Spot; piece: Piece; from: string }', description: "A piece was dealt to a spot." },
          { label: "leave", type: '{ change: "leave"; at: Spot }', description: "The piece in a spot left the round." },
          { label: "travel", type: '{ change: "travel"; from: Spot; to: Spot; piece: Piece }', description: "A piece went from one spot to another. What it is comes with it, so a piece that comes out of a zone nobody sees is known as it lands." },
          { label: "change", type: '{ change: "change"; at: Spot; piece: Piece }', description: "The piece in a spot changed what it is." },
        ],
      }),
      def("Piece", "A piece of the round: its own number, what it is, and its kind and state where it has them.", {
        fields: [
          F("id", "number", "The piece's own number, the same for as long as it is in the round."),
          F("piece", "string", "Which of the document's [pieces](/reference/puzzle#pieces) it is."),
          F("kind", "number", "Its kind, counted from 1, where it is one of a family.", { optional: true, absent: "It belongs to no family." }),
          F("state", "number | string", "Its state.", { optional: true, absent: "It has no state.", values: [{ value: "number", description: "A count it shows." }, { value: "string", description: "One of its named states." }] }),
        ],
      }),
      def("Ground", "What a cell is, as opposed to the piece on it.", { fields: [F("terrain", "string", "The id of its terrain."), F("state", "string", "The terrain's state.", { optional: true, absent: "The terrain has no states." })] }),
      def("Cell", "A cell of a grid: its column and its row, counted from 0 at the top left.", { fields: [F("x", "number", "The column, counted from 0 at the left."), F("y", "number", "The row, counted from 0 at the top.")] }),
      def("Spot", "A numbered spot in a zone.", { fields: [F("zone", "string", "The zone's id in the document."), F("spot", "number", "Which spot, counted from 0.")] }),
      def("Direction", "One of the four ways on a grid.", { values: [{ value: '"right"', description: "Right." }, { value: '"down"', description: "Down." }, { value: '"left"', description: "Left." }, { value: '"up"', description: "Up." }] }),
      def("AnyMove", "A move, as a board hands one to its host: its id under `move`, and a value for each of its fields.", { examples: ['{ move: "swap", a: { x: 2, y: 3 }, b: { x: 3, y: 3 } }'] }),
      def("Settings", "The round's settings, by id."),
      def("Setting", "One setting's value: a whole number, a flag, a list of whole numbers, or a list of maps."),
      def("MapRows", "One hand-drawn map: a row for each row of the board, and in each row one terrain id for each cell."),
      def("Document", "The puzzle document, whole and expanded. Every key of it is on [the puzzle object](/reference/puzzle)."),
    ],
  },
];

export const BOARD_TYPE_DEFS: readonly TypeDef[] = BOARD_TYPE_GROUPS.flatMap((g) => g.types);

/** A board type's definition as it is declared, without the `export`. */
export const boardDefinitionOf = (name: string): string => declOf(name, BOARD_DTS).replace(/^export /, "");

/** Where each name the board SDK's signatures use is defined. */
export const BOARD_NAMED: ReadonlyMap<string, string> = new Map<string, string>([
  ...BOARD_TYPE_DEFS.map((d) => [d.name, `${BOARD_TYPES_PATH}#${d.name.toLowerCase()}`] as const),
  ["BoardPart", PART],
  ["Ctx", CTX],
  ["Sheet", `${PART}#arrange`],
  ["Playback", `${PART}#play`],
  ["Moves", `${PART}#touch`],
]);
