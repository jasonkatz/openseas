# 0109. A ticking project on the one board: Gunnery is dealt from its folder

Status: Accepted. Builds on ADR 0102, ADR 0106 and ADR 0107. Supersedes, for Gunnery, ADR 0015's
waits and ticks (the clock stays), ADR 0019's Gunnery board, and ADR 0042's Gunnery page in the
studio. Extends ADR 0107 decision 1 and its note on terrain with states.

## Context

Gunnery is the second puzzle the game deals from a project folder, chosen first of the solo puzzles
left, one per change. Its rules have been written on the puzzle engine since ADR 0098 and held to the
game's own engine tick for tick, so the rules were ready. What was not ready was everything around
them: the one board drew only puzzles that wait for a move, a log entry could only be a move or a
signal, a terrain had one look for all its states, and a move was either a drag between two cells or
a tap on one, never both.

A Gunnery round runs on its own clock: pieces roll whether the gunner moves or not, and a load in
flight counts only once time reaches it. Its deck is terrain (walls, crates, hatches, the feeder, the
turrets and the arrows the gunner lays), and a turret's load and an arrow's heading are that
terrain's states, which must read apart without colour (CLAUDE.md rule 6).

## Decision

1. **Time passing alone is a log entry.** A project's log takes `{ at }` beside `{ move, at }` and
   `{ signal, at }`: the round run on to `at`, nothing played. `playEntry` in `projects` plays any
   of the three, and `ProjectEntrySchema` carries it. The server holds `at` to its own clock as it
   does a move's. A host on a ticking tempo logs one every few seconds, and once more just before
   the clock runs out, so what happened between moves counts.
2. **The one board plays a ticking round as it runs.** `shownAfter` in `projects` keeps what a board
   is shown of a round: the logged round with its new entries played on, and, on a ticking tempo, run
   on by time to now. The client's duty and the studio's workspace both use it. The board is told the
   round is `live`: it never holds a move back while it plays events in, plays each event in at most
   100 ms, and jumps to the present when it falls more than two events behind. The workspace shows the
   time left.
3. **A terrain look may be a drawing, and each state takes its own.** A skin's terrain look is
   `{ tint, edge?, drawing? }`: the drawing is painted on every cell of that terrain, over its wash and
   under the pieces. A terrain without states needs an edge or a drawing. A terrain with states is
   looked up as `<id>-<state>` first, and each state needs a drawing of its own that differs from every
   other state's, so the states read apart without colour. The projects test refuses a skin that breaks
   either.
4. **A board move may be two cells and one.** Where a document has a two-cell move and a one-cell move,
   the board's gesture is `both`: a drag, or a tap and then a neighbour, makes the two-cell move, and a
   second tap on the cell picked makes the one-cell move (Backspace too, from the keyboard). A two-cell
   move may be a place and a direction, the direction read from the neighbour.
5. **Gunnery is dealt from `puzzles/gunnery/`.** Its document's settings hold its numbers and its eight
   decks; content keeps its category and par. It is in `PROJECT_PUZZLE_IDS`, replayed by the server
   from its document, and drawn aboard ship and in the studio on the one board.
6. **The old stack is gone.** Gunnery's engine, content numbers and checks, wire schema, board, pieces
   and cues in `boards`, studio page, mirror, tuning group and presets are deleted. Its design file is
   `puzzles/gunnery/design.md`, and its guide is captured on `/projects/gunnery`. A round stored under
   the old engine is not replayed again.

## Consequences

- Any ticking puzzle can move to a folder with no board code of its own.
- Gunnery looks plainer aboard ship until the one board grows: it does not yet show the feeder's next
  pieces, each piece's route into a turret, the broadside lamps, or the callouts and the beat.
- Content no longer refuses a deck without exactly four turrets and one feeder: a deck added to the
  settings is checked by hand until a project can declare such a check.
- The feeder still quickens over the round, as the old engine did, against the puzzles skill's rule
  10. That is the owner's call, apart from this move.
