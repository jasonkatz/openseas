# 0110. The board SDK, as built: its names, the stock board, and Cooling's board as the pilot

Status: Accepted. Builds on ADR 0109, which settled the design and left the SDK's names open ("they settle when
the SDK is pulled out of `GridBoard` and Cooling's board is written on it"). Does what ADR 0106 decision 5 put
off: Cooling's heat line, its slow swaps, its preview and its callout are back.

## Context

ADR 0109 decided that a project may bring a board file written on a board SDK, and set the order of the work:
the SDK pulled out of `GridBoard` with Swap on the stock board, then Cooling's board rebuilt on it as the pilot.
This record is that step. Writing a real board on the SDK settled what its hooks are handed, and showed three
things the design had not placed: where a board file's own lengths of motion live, what a preview may show, and
how a part plays an event partly its own way.

## Decision

1. **The package is `board`, and a board file is `board.ts`.** `export default board(document, [parts])`, beside
   `rules(document, [parts])`. The SDK has no runtime dependency and takes only types from `puzzle`. Its own
   lint (`pnpm --filter @openseas/board lint`, run by its test too) fails on a timer, a clock, chance, a host or
   any other package. A board file is held the same way where it is built: `boardProblems` in `projects`
   refuses a clock, a timer, and any import but `@openseas/board` and `./puzzle.json`.
2. **A part is written with `part({ name, state, arrange, play, touch, rest })`.** Each hook is handed the
   part's `ctx`: the document, the round's settings, the skin, the scene, the part's own `state`, the piece on a
   cell, a cell's terrain, a named length of the skin's motion, its own marks, and the host's hint.
   - `arrange(sheet, ctx)` lays out: `sheet.size`, `sheet.field`, `sheet.zone`, `sheet.readout`,
     `sheet.canvas`.
   - `play(event, playback, ctx)` claims an event by giving back true. `playback.changes()` plays the event's
     board changes by the skin's motion, with any length or easing put in its place. `playback.tween` runs a
     step of the part's own and holds the board, `playback.drift` runs one and does not, `playback.wait` holds
     the board for a cost the puzzle means, `playback.mark` draws a mark while the event plays, and
     `playback.callout` says one of the skin's texts. What a part asked for is kept only if it claims the
     event: a part that declines, or throws, leaves nothing behind.
   - `touch(gesture, moves, ctx)` claims a gesture by giving back true. `moves.make` hands a move to the host
     and `moves.preview` asks what one would do.
   - `rest(time, ctx)` runs each frame while nothing plays. A mark it sets lasts that frame.
3. **Words the domain already uses are not reused.** What `play` is handed is the playback, never a "stage",
   which is a ladder's. What `touch` makes moves with is `moves`, never a "hand", which is a piece in hand and a
   member of a crew. What `mount` gives back is a mounted board, never a "player".
4. **Gestures are five, and the keys make the same ones.** `point` (a mouse over a place, a finger resting on
   it, or the keys' cursor moved to it), `tap`, `swipe` (a press that has moved most of a cell and is still
   down; claiming it ends the press), `drag` (a press let go on another place) and `leave`, with `cancel` for
   Escape. Arrows move the cursor and point, and Enter or Space taps. Each carries how it was made, by mouse,
   touch or keys, and places, never points on a screen.
5. **The stock parts today are three,** as decision 9 of ADR 0109 has each built when a puzzle needs it:
   `grid()`, the document's board filling the sheet, and the two ways a move of places is made, `drag()` for two
   places and `tap()` for one. `stockBoard(document)` is the grid and the gesture the document's first such move
   takes. It draws every project with no board file, Swap and the starter among them, as `GridBoard` did.
6. **The SDK plays on a clock it is handed.** `mount(board, given)` gives a board that is fed events
   (`push`), the time (`frame`), pointers and keys, and hands back moves. Events of one cascade step play
   together and the next step starts when they end, at the moment they end whenever the frames fall, so a board
   stopped on a frame is drawn again the same. The ceiling is a second for one entry, and past it the rest is
   made at once. Reduced motion makes every change at once, and keeps a `wait`. Ticks are pushed as ticks: they
   never hold the board, and a tick's travel takes one tick at one speed.
7. **Feedback every board gets.** Points rise from where an event earned them, as `+N`. Pieces that come in
   along one line come in together as a column, fading up over the board's edge. The host is asked for a cue as
   the board shows what the cue is for: `move` when an entry's pieces travel, and `clear` for each cascade step
   that clears. Aboard ship those are the shared cues for a swap and a clear, now in step with the picture.
8. **A board file's own lengths are the skin's.** A project's skin gains `motion`: `changes`, how each of the
   four board changes plays where it differs from the theme's, and `lengths`, the lengths a board file plays its
   own motion by, each by a name. A board file types no length and reads one with `ctx.length(name)`. The rest
   of the skin's motion in the domain guide (stagger, the beat, marks and cues by event) waits for the puzzles
   that need it.
9. **A preview stops where luck comes in.** `preview(round, move)` in `puzzle` gives the events a move would
   report, up to the first that brings a piece onto the board, or null when the move would be refused. A board
   never shows a piece the deal has not dealt.
10. **`boards` keeps the React wrapper and the look.** `ProjectBoard` gives the SDK a canvas, the time on every
    frame, pointers and keys as points of the sheet, and the player's wish for reduced motion, and writes what
    the scene holds on the canvas for the smokes (`data-view`, `data-ground`, `data-busy`). `lookOf(skin)`
    tells the painter the theme's colours and type and what each piece wears. `GridBoard` and its painter are
    gone, and the one painter of a drawing (ADR 0065) is the SDK's, which `boards` hands on.
11. **A project's board is always there.** `openProject` gives every project a board: its board file's, or the
    stock board, and the stock board too when a board file cannot be built, with the reason among what the
    project lacks. A board file is built in the page as a parts file is (ADR 0105), `board.ts` is one of a
    project's files on the wire, and the game takes a dealt project's board from `puzzles/dealt.ts`.
12. **The one test holds every board** (ADR 0109 decision 8), in `projects`: each project's board, built both
    ways, keeps the rules a board file keeps; replaying each witness round and a round played by hint, an event
    at a time, the scene holds what the round holds and every piece wears a drawing from the skin; and every
    move the document declares is made by the arrow keys and Enter alone.
13. **Cooling's board is the pilot,** in `puzzles/cooling/board.ts`: the stock grid and three parts.
    - `heat` draws the heat as a tint under a line, in the terrain's own colours, in place of a wash on each
      hot cell. The line eases to its new row and never holds the board.
    - `motion` plays a swap under the line slowly and holds the board until it lands, plays the rise gathering
      speed, and calls out two, three or four lines that clear in one step.
    - `pairs` makes a swap a pair at a time, as the old board did: a mouse over a piece shows the pair and what
      swapping it would clear, and a click swaps; a finger taps a piece and its neighbour, or drags sideways;
      Enter swaps the piece under the cursor with the one to its right.

    Its lengths are in its skin and its callouts in its words, as the keys `callout.double`, `callout.triple`
    and `callout.quad`, which its document declares.

## What the pilot does not bring back

The old board also nudged a piece under a dragging finger, flashed a swap refused while a slow one settled,
pulsed the beat on a long chain and showed a streak's milestones. The first two need a gesture and a refusal the
SDK does not give yet. The last two wait on Cooling naming its moment, which its document does not.

## Consequences

- Cooling aboard ship plays as it did before ADR 0106, and its guide's pictures are taken again.
- The studio's home draws each project's picture on its own board.
- The studio's Board section (ADR 0109 decision 10) is next, then Gunnery with its board.
- A puzzle that needs a rim, a watched zone, rings, or a piece in hand brings the stock part for it, and the
  scene's zones, which are laid out and drawn but hold no piece yet, get their first use.
