# Refining

Status: a project. A prototype (ADR 0036, ADR 0080) whose rules moved into this folder in
ADR 0122, held tick for tick to the example they moved from. In the studio at `/projects/refining`. The
prototype's own page, engine and board are still at `/play/refining` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/refining.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the tower, on the puzzle engine, on a ticking tempo of a tenth of a second. Every number
is a setting in `puzzle.json`. Nothing is added to what the example reports.

## Input and feedback

Its board file draws it (`board.ts`): one part of its own, the tower.

- **The tower** is a honeycomb. The field's columns are dropped, every other one half a cell low, and the SDK
  draws the fractions, the marks and the touches by that (ADR 0122). Which columns sit low turns over with
  every draw, so a piece keeps its height as its column moves: the board counts the draws it plays.
- **Fractions** are drawn by the SDK from the skin, each a silhouette of its own: vapour a drop, oil a disc,
  tar a block, smoke a cloud and a catalyst a hex nut.
- **A line** joins every pair that may swap. Which may is a rule, so the board asks the rules for each pair
  whenever the tower changes, and never works one out.
- **The strip** over the tower holds a pip for each clear column the run pays for, filled for each in the run,
  and the lamp over the outlet. A ring round the lamp fills as the clock comes round to the next draw. In it
  is how the outlet's column would go if drawn now, asked of the rules: an arrow up for a column that rises,
  filled when it is clear and struck when it is foul, and an arrow down for one that sinks.
- **A swap** is a drag from a piece toward one touching it, read when it is let go, or a tap on a piece, which
  rings it in amber, and then on the other.
- **A draw** by hand is a tap on the lamp.
- By the keys: arrows move the cursor. Space or Enter swaps the piece under it with the one up and to its
  right, and Shift with either the one down and to its right. The up arrow past the tower's top draws the outlet.
- **A column drawn** is washed where it stood: amber for a clear or a smooth one, red for a foul one, dim for
  one that sank. A clear column is called out, bigger the longer the run (`callout.clear`), and so are a foul
  one, a spill and a dump. **Smoke** is ringed in red where it comes back.

Not here yet, and in the prototype's board: a piece that goes on swapping along a drag's path, the points the
outlet would pay written by the lamp, and the six keys that step round the honeycomb.

## Tiers

Set between the three generic bots (ADR 0144), over 6 seeds at the defaults: Steady 24, Sharp 32,
Masterful 92, Legendary 187. The bots' mean scores were 17 at random, 32 taking the best move in
sight and 92 planning ahead, and the best round any of them played scored 170. The bots see every move
at once, so these may sit above what a person reaches. `pnpm --filter @openseas/bots starts refining` plays
them again.
