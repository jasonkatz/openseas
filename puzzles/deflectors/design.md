# Deflectors

Status: a project, valid and not ready. A prototype (ADR 0036) whose rules moved into this folder in ADR 0125,
held tick for tick to the example they moved from. In the studio at `/projects/deflectors`. The prototype's own
page, engine and board are still at `/play/deflectors` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/deflectors.md`, and are the same here. This
file says what is the folder's own.

## Rules in code

`parts.ts`: one part, the range, on the puzzle engine, on a ticking tempo of a tenth of a second. Every number
is a setting in `puzzle.json`. Three things are added to what the example reports, and none changes a round
(ADR 0114).

- An `emitter` event for each emitter as the round is dealt: the cell its beam comes into, and the way it heads.
- A `target` event also says the cell the target stands outside, and the side of the grid it is on.
- A shot reports a `ray` event for every branch of every beam: the cells it went through in order, the way it
  was heading at the end, and whether it lit a target, began at a splitter, or stopped on the grid.

## Input and feedback

Its board file draws it (`board.ts`): one part of its own, the range.

- **Pieces** are painted by the board from the skin's drawings, since a mirror's setting and a lens's kind are
  states. A mirror is a bar on a pivot, and the way it is set is its outline. Each lens is a glass of its own
  outline: a diamond, a hexagon, a cross. A splitter is a fork of three arms.
- **The ring** round the grid holds the emitters down its left side, each under a sign of its own (a disc, a
  square, a triangle), and the targets on the other three, each a bullseye over a small glass for each lens of
  its recipe. The board puts each where its event says.
- **The rays** are the way every beam would go if the emitters fired now: thin and cream, and amber where the
  beam would light a target, whose bullseye is then framed. The way a beam goes is a rule, so the board asks
  the rules for the shot whenever the grid changes, and draws the rays it is told. A shot's own rays stay
  bright a moment.
- **The tray** under the ring holds the bin, the queue with the next piece framed in amber, and the pieces the
  round has left.
- **A piece is put down** by a tap on a cell, or by a drag from the queue to the cell. A tap on the next piece
  turns a mirror, a tap on the bin bins the piece, and a tap on the emitters fires.
- By the keys: arrows move the cursor, and Space or Enter puts the piece down under it. The down arrow past
  the grid's foot turns the piece, Shift with Enter bins it, and the left arrow past the grid's left side fires.
- **A shot that lights two targets or more** is called out, bigger the more it lit (`callout.volley`).

Not here yet, and in the prototype's board: the next piece shown as a ghost under the pointer with the rays
redrawn as if it were down, each beam beaded with its emitter's sign, what the shot would pay, and the hint.
