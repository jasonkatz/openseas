# Refining

Status: a project. A prototype (ADR 0036, ADR 0080) whose rules moved into this folder in
ADR 0122, held tick for tick to the example they moved from. In the studio at `/projects/refining`. The
prototype's own page, engine and board are still at `/play/refining` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/refining.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the tower, on the puzzle engine, on a ticking tempo of a tenth of a second. Every number
is a setting in `puzzle.json`. A draw reports two events where the example reports one: the grade, with the outlet
leaving and every column moving toward it, and then `refill`, the fresh feed arriving. The feed is luck, and a
preview stops where luck comes in, so with the two apart a board asking what a draw would do is told the grade.
Every round reads the same as the example's.

## Size and clock

The folder's tower is ten columns wide and nine tall, a column is drawn every twelve seconds, and a round is three
minutes, where the prototype's is six by five, eight seconds and two minutes. The owner chose the size and the
draw. Every column has ten draws to be sorted on its way to the outlet, but a clear column needs nine vapour (eight
with a catalyst), which a feed of 45 vapour in a hundred rarely gives: the generic bots score almost nothing (see
Tiers). Eight by five was tried first and played as before.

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
- **A drag carries its piece.** Each time the press comes onto a piece it may trade with, the two swap and the
  drag goes on from there, so one drag takes a piece several steps; the carried piece wears an amber ring while the
  press is down. A step the rules would refuse stops the piece until the press moves on. Each swap waits on the one
  before it to come back, so a fast drag is followed through every place it crossed, and let go, the piece goes on
  to where the press ended. A draw while the press is down lets the piece go: its column has moved.
- **A swap** is also a tap on a piece, which rings it in amber, and then on the other.
- **A draw** by hand is a tap on the lamp.
- By the keys: arrows move the cursor, which is drawn once the keys are used. Space or Enter swaps the piece under it with the one up and to its
  right, and Shift with either the one down and to its right. The up arrow past the tower's top draws the outlet.
- **A column drawn** is washed where it stood: amber for a clear or a smooth one, red for a foul one, dim for
  one that sank. A clear column is called out, bigger the longer the run (`callout.clear`), and so are a foul
  one, a spill and a dump. **Smoke** is ringed in red where it comes back.

Not here yet, and in the prototype's board: the points the outlet would pay written by the lamp (the grade event
carries no points), and the six keys that step round the honeycomb.

## Tiers

At ten by nine the three generic bots (ADR 0144) do not come apart, so `starts` sets none: over 12 seeds they
averaged 2 at random, 9 taking the best move in sight and 2 planning ahead, and the best round any of them played
scored 70. The starts stand where they were set at eight by five, a draw every eight seconds: Steady 30, Sharp 43,
Masterful 88, Legendary 250 (the bots' means then were 18, 43 and 88). Whether a person scores at this size is for
play to say; if not, the feed's vapour or what makes a column clear is the puzzle's to answer, not a number's.
