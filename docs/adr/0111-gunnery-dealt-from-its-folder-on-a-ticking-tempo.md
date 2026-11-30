# 0111. Gunnery is dealt from its folder, the first project on a ticking tempo

Status: Accepted. Builds on ADR 0102, ADR 0106, ADR 0107, ADR 0109 and ADR 0110. Supersedes, for Gunnery,
ADR 0015's waits and ticks (the clock stays), ADR 0019's Gunnery board, and ADR 0042's Gunnery page in the
studio. Extends ADR 0107 decision 1 and its note on terrain with states.

## Context

Gunnery is the second puzzle the game deals from a project folder, chosen first of the solo puzzles
left, one per change. Its rules have been written on the puzzle engine since ADR 0098 and held to the
game's own engine tick for tick, so the rules were ready. What was not ready was everything around
them: a log entry could only be a move or a signal, a host showed a board only what its log made, a
terrain had one look for all its states, and no stock gesture makes a move of a place and a direction.

A Gunnery round runs on its own clock: pieces roll whether the gunner moves or not, and a load in
flight counts only once time reaches it. Its deck is terrain (walls, crates, hatches, the feeder, the
turrets and the arrows the gunner lays), and a turret's load and an arrow's heading are that
terrain's states, which must read apart without colour (CLAUDE.md rule 6).

It ships with its board file in the one change, as ADR 0109's order of work has it.

## Decision

1. **Time passing alone is a log entry.** A project's log takes `{ at }` beside `{ move, at }` and
   `{ signal, at }`: the round run on to `at`, nothing played. `playEntry` in `projects` plays any
   of the three, and `ProjectEntrySchema` carries it. The server holds `at` to its own clock as it
   does a move's. A host on a ticking tempo logs one every few seconds, and once more just before
   the clock runs out, so what happened between moves counts.
2. **A host shows a ticking round as it runs.** `shownAfter` in `projects` keeps what a board is shown
   of a round: the logged round with its new entries played on, and, on a ticking tempo, run on by
   time to now. The client's duty and the studio's workspace both use it, and the workspace shows the
   time left. `ProjectBoard` pushes everything such a round brings to the board SDK as ticks.
3. **The board SDK shows a ticking round as it stands.** Everything one tick set off plays together,
   within that tick, and a tick never holds the board (ADR 0110 decision 6), so a move is never kept
   waiting and what it changes is seen at once. A tick that comes while the one before still glides
   takes over from it, each piece going on from where it is. When several ticks come together, all
   but the last are made at once: a board never plays a backlog. A piece a tick takes off the board
   asks for the `clear` cue only where it earned points: one rolling out of a hatch is silent.
4. **A terrain look may be a drawing, and each state takes its own.** A skin's terrain look is
   `{ tint, edge?, drawing? }`: the SDK's painter draws it on every cell of that terrain, over its wash
   and under the pieces. A terrain without states needs an edge or a drawing. A terrain with states is
   looked up as `<id>-<state>` first, and each state needs a drawing of its own that differs from every
   other state's, so the states read apart without colour. The projects test refuses a skin that breaks
   either.
5. **Gunnery's board file is the stock grid and two parts,** in `puzzles/gunnery/board.ts`.
   - `arrows` lays an arrow by a drag from a tile toward its neighbour, or a tap on the tile and then
     the neighbour, and lifts one by a second tap on a tile that is picked. By the keys: Enter picks
     the tile under the cursor, an arrow key lays the arrow that way, and Enter twice on a tile lifts
     its arrow. The gestures stay the five of ADR 0110: there is no key of its own for lifting.
   - `turrets` rings a turret in amber as it takes a piece it wanted and in red as it jams, and calls
     out a broadside, by the key `callout.broadside`.

   No stock part is added: a move of a place and a direction has one puzzle so far.
6. **A hint points along a direction.** `cellsOf` in `projects` gives every place a move names, and for
   a direction the place one step that way, so a hint for an arrow rings the tile and its neighbour.
7. **Gunnery is dealt from `puzzles/gunnery/`.** Its document's settings hold its numbers and its eight
   decks; content keeps its category and par. It is in `PROJECT_PUZZLE_IDS`, replayed by the server
   from its document, and drawn aboard ship and in the studio by its board file.
8. **The old stack is gone.** Gunnery's engine, content numbers and checks, wire schema, board, pieces
   and cues in `boards`, studio page, mirror, tuning group and presets are deleted. Its design file is
   `puzzles/gunnery/design.md`, and its guide is captured on `/projects/gunnery`. A round stored under
   the old engine is not replayed again.

## Consequences

- Any ticking puzzle can move to a folder: the host side and the SDK's side of a ticking round are
  both in place.
- Gunnery looks plainer aboard ship than it did: it does not yet show the feeder's next pieces, each
  piece's route into a turret, the broadside lamps, or the beat. The first two need what a round's
  events do not carry yet, and the beat waits on the skin's motion for a moment.
- Content no longer refuses a deck without exactly four turrets and one feeder: a deck added to the
  settings is checked by hand until a project can declare such a check.
- The feeder still quickens over the round, as the old engine did, against the puzzles skill's rule
  10. That is the owner's call, apart from this move.
