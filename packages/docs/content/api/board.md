A puzzle that brings no board of its own is already drawn: the stock board lays its cells out as a grid, paints every piece from the skin, plays every event by the skin's motion and takes a tap or a drag. A board file is for what the stock board cannot know: a line that eases to where the heat stands, a rim with ports in it, a swap made a pair at a time. This page writes one, a step at a time.

## What a board is

A board is the fifth file of a puzzle, `board.ts`, and the second that holds code. It is presentation only.

| It does | It never does |
|---|---|
| Lays out a **sheet**, measured in cells | Work in pixels, or scale anything to a screen |
| Describes a **scene**: the field, pieces, marks, readouts, and canvases it paints by hand | Compute a score, or work out a rule |
| Plays each **event** the round reports | Change the round. It hands a move to its host, and is told what happened |
| Turns a **gesture** into a move | Read a clock, start a timer or ask for chance |

The scene is data, and the SDK paints it. A board plays on the time it is handed, so a board stopped on a frame is drawn again the same, and a test runs one with no screen.

## The one line

```ts title=board.ts
import { board, grid, tap } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

export default board(document, [grid(), tap()]);
```

A board file imports the board SDK and the document beside it, and nothing else. Its one export is [`board(document, [parts])`](/reference/board-sdk#board), the twin of a rules file's one line.

A **part** is a piece of a board with everything it needs: the stock ones here, or one of the puzzle's own. The parts are asked in the order of the list, which matters twice.

- Every part lays out in turn, so a later part builds on an earlier one. [`grid()`](/reference/board-sdk#grid) comes first and places the field.
- An event or a gesture goes to the **first part that claims it**. A puzzle's own part stands ahead of a stock one to play something its own way, and what it leaves alone falls through.

## The stock parts

| Part | Gives |
|---|---|
| [`grid()`](/reference/board-sdk#grid) | The document's board as a grid, filling the sheet |
| [`tap(move?)`](/reference/board-sdk#tap) | A move of one place: a tap on it, or Enter at the cursor |
| [`drag(move?)`](/reference/board-sdk#drag) | A move of two places: a drag, a tap on each, or Enter and an arrow |
| [`gauge(id)`](/reference/board-sdk#gauge) | One of the puzzle's gauges as a row of pips above the board |

Start from these. Many boards are the stock grid, one part of their own, and a stock gesture.

## A part of your own

A part is written with [`part({...})`](/reference/board-sdk#part): a name, and up to four hooks. Each hook is optional.

| Hook | Asked | It |
|---|---|---|
| [`arrange`](/reference/board#arrange) | Once, as the board is mounted | Lays out the sheet |
| [`play`](/reference/board#play) | For each event, until a part claims it | Plays the event its own way |
| [`touch`](/reference/board#touch) | For each gesture, until a part claims it | Makes a move |
| [`rest`](/reference/board#rest) | Every frame while nothing plays | Shows the board at rest |

Every hook is handed the part's [context](/reference/board-context) last: the document, the settings, the skin, the scene, and the part's own state and marks.

## Play an event

A round reports events, and a board plays from those alone. An event no part claims is played for you: its pieces arrive, leave, travel and change by the skin's motion, and its points rise from where it earned them. Claim one to play it your own way.

```ts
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
```

Returning `true` claims the event. The [playback](/reference/board#play) is how a part plays it.

- [`changes`](/reference/board#playback-changes) plays the event's board changes, with a length or an easing of your own in place of the skin's. Claim an event and never ask for it, and the changes are made at once.
- [`mark`](/reference/board#playback-mark) draws a ring, a span, a line or a wash at places while the event plays.
- [`callout`](/reference/board#playback-callout) says one of the puzzle's texts over the board.
- [`tween`](/reference/board#playback-tween) and [`drift`](/reference/board#playback-drift) run a step of your own every frame. A tween holds the board until it ends, and a drift does not.
- [`wait`](/reference/board#playback-wait) holds the board for a cost the puzzle means, such as a slow swap.

Three things in that example are not typed in the board file, and never are.

| What | Where it lives | The board names it by |
|---|---|---|
| A length of motion | The skin's [`motion.lengths`](/reference/skin#motion) | `ctx.length("burst")` |
| A colour | The theme's palette | A tone, such as `"amber"` |
| A word | The skin's words, for a text the document declares | A key, such as `"callout.chain"` |

So the look of a board can be tuned and reworded without touching its code.

## Show what only the rules know

A board holds no rule. When it must show something only the rules can work out, such as where a piece may go next, the rules say it on an event, as a field, and the board draws what it was told.

```ts
const press = part({
  name: "press",
  play(event, playback, ctx) {
    if (event.event !== "strike") return;
    const reach = event.fields.reach as readonly Cell[];
    ctx.mark("reach", reach.length > 0 ? { shape: "ring", places: reach, tone: "cream" } : null);
    playback.changes();
    return true;
  },
});
```

The context's [`mark`](/reference/board-context#mark) sets a mark that stays until the part changes it. The playback's mark lasts one event.

To ask what a move would do before it is made, a part asks for a [preview](/reference/board#moves-preview). It gives the events the move would report, and stops where luck comes in: a board never shows a piece the deal has not dealt.

## Take a touch

A gesture is what the player did, in places. There are nine. A finger, a mouse and the keys all make the first five, a cross is a press drawn across the board, and a pick and a carry start on a zone's spot: those three only a pointer or a finger makes.

| Gesture | Is |
|---|---|
| `point` | A place is pointed at and nothing is pressed: a mouse over it, a finger held on it, or an arrow key moving the cursor to it |
| `tap` | A place was pressed and let go. Enter or Space at the cursor |
| `swipe` | A press has moved most of a cell one way. An arrow key no part claimed as a point |
| `drag` | A press began on one place and was let go on another |
| `hold` | A press has stayed on one place a while. Shift with Enter or Space |
| `cross` | A press has come onto the middle of another place and is still down: a line drawn through places |
| `pick` | A spot of a zone was pressed and let go |
| `carry` | A press began on a zone's spot and was let go on a place |
| `leave`, `cancel` | The pointer left the board. Escape |

```ts
const core = part({
  name: "core",
  touch(gesture, moves) {
    if (gesture.gesture !== "swipe") return false;
    moves.make({ move: "slide", way: gesture.direction });
    return true;
  },
});
```

[`moves.make`](/reference/board#moves-make) hands the move to the host. The rules play it, and what it did comes back as events. The board never changes the round itself.

Every board is held to two things here. Every move the document declares is made by the arrow keys and Enter alone. And a finger has a way that needs no hover.

## Lay out more than the grid

`arrange` is for a board that is more than its cells. It makes the sheet bigger, moves the field inside it, and adds what stands round it.

```ts
const wall = part({
  name: "wall",
  arrange(sheet) {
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
  },
});
```

A [canvas](/reference/board#sheet-canvas) is a part of the sheet painted by hand, for what the scene has no shape for. Its pen is the plain 2D canvas, set so that one unit is one cell. Reach for it last: a mark, a readout or a stock part is tuned and tested for you, and a canvas is not.

A canvas takes its colours, its type and its drawings from the frame it is handed: `frame.tone` for a colour of the theme, `frame.face` for its type, and `frame.draw` to paint one of the skin's drawings where you put it, sized, turned or mirrored. A board whose pieces cannot be drawn a cell at a time, such as a seesaw that spans two cells and faces either way, places its field with `pieces: false` and paints them itself with `frame.draw`. The scene still holds every piece: only the painting is the board's.

A board packed as a honeycomb, every other column half a cell low, places its field with `drop`, a function from a column to how far down it stands. The SDK then draws the pieces and the marks there, and reads a touch by it, so the board goes on speaking in cells. A honeycomb on its side, its rows flat and every other one half a cell to the right, places its field with `shift`, a function from a row to how far right it stands, and is drawn and touched the same way. A field takes one or the other.

## A part's own state

What a part remembers between hooks is its state: a place the player has picked, where a line stands. It is made new every round and is never logged.

```ts
const pairs = part<{ picked: Cell | null }>({
  name: "pairs",
  state: () => ({ picked: null }),
  touch(gesture, moves, ctx) {
    if (gesture.gesture !== "tap") return false;
    if (ctx.state.picked) {
      moves.make({ move: "swap", a: ctx.state.picked, b: gesture.at });
      ctx.state.picked = null;
    } else ctx.state.picked = gesture.at;
    ctx.mark("picked", ctx.state.picked ? { shape: "ring", places: [ctx.state.picked], tone: "amber" } : null);
    return true;
  },
});
```

The state is the board's, never the round's. Anything the round must remember belongs to the rules.

## What every board keeps

One test holds every board to the same rules, whoever wrote it.

- It imports the board SDK and its document, and nothing else. It reads no clock and asks for no chance.
- Replaying a round an event at a time, the scene holds what the round holds after every event.
- Every piece wears a drawing from the skin, and every kind is told from every other without colour.
- Every move the document declares is made by the arrow keys and Enter alone.

A board file that cannot be built does not stop the puzzle: it is drawn by the stock board, and the reason is listed among what it lacks.

## Where to look next

- [A board part](/reference/board) has every hook, with the sheet, the playback and the moves defined in the section of the hook that is handed them.
- [A part's context](/reference/board-context) has what every hook can read.
- [Board types and functions](/reference/board-sdk) has the functions, every type, and the declarations whole.
- [Drawing the board](/domain/drawing-the-board) says why a board is shaped this way.
