# Refining

Status: a project. A prototype (ADR 0036, ADR 0080) whose rules moved into this folder in
ADR 0122, and held tick for tick to the example they moved from until 1.0, when the tower was turned on end
(below). In the studio at `/projects/refining`. The
prototype's own page, engine and board are still at `/play/refining` until this folder replaces them.

Its role, scoring, luck and skill are in `docs/prototypes/refining.md`, and its rules are those with the tower
turned on end. This file says what is the folder's own.

## Rules in code

`parts.ts`: one part, the tower, on the puzzle engine, on a ticking tempo of a tenth of a second. Every number
is a setting in `puzzle.json`. The tower drains downward: the outlet is the bottom row, a draw grades it, moves every row
down a place and feeds a fresh row in at the top. The rows are flat and every other one stands half a piece to
the right, so a piece touches two in the row above and two in the row below; a swap is with one of the two below,
and what the example asks of the upper piece of a pair is asked of the left one: vapour left of tar, tar left of
oil and oil left of vapour may trade, so each fraction moves left past one partner and right past another. A row keeps where it stands as it moves down, so which
rows stand to the right turns over with every draw: the tower is the example's turned a quarter. A row is graded as the example grades a column, and smoke comes back on the first
vapour in the row nearest the outlet that holds any. A draw reports two events: the grade, with the outlet leaving
and every row moving down, and then `refill`, the fresh feed arriving. The feed is luck, and a preview stops where
luck comes in, so with the two apart a board asking what a draw would do is told the grade. The example still
drains sideways into a column, so the folder is no longer held to it (`moved.test.ts`).

## Size and clock

The owner chose the shape: a tower that stands tall, nine columns by ten rows, so it fits a phone held upright,
with fresh feed coming in at the top. A row is drawn every twelve seconds and a round is three minutes, where the
prototype's tower is six by five, drawn every eight seconds over two minutes. Every row has ten draws to be sorted
on its way down, but a clear row needs nine vapour (eight with a catalyst), which a feed of 45 vapour in a hundred
rarely gives (see Tiers). On the way, eight by five sideways was tried and played as before, and ten by nine
sideways left the bots scoring almost nothing.

## Input and feedback

Its board file draws it (`board.ts`): one part of its own, the tower.

- **The tower** is a honeycomb on its side. The field's rows are shifted, every other one half a cell to the
  right, and the SDK draws the fractions, the marks and the touches by that (ADR 0150). Which rows stand to the
  right turns over with every draw, so a piece keeps where it stands as its row moves down: the board counts the
  draws it plays. The outlet's row, the bottom one, is framed.
- **Fractions** are drawn by the SDK from the skin, each a silhouette of its own: vapour a drop, oil a disc,
  tar a block, smoke a cloud and a catalyst a hex nut.
- **A line** joins every pair that may swap. Which may is a rule, so the board asks the rules for each pair
  whenever the tower changes, and never works one out.
- **The strip** under the tower holds a pip for each clear row the run pays for, filled for each in the run,
  and the lamp under the outlet. A ring round the lamp fills as the clock comes round to the next draw. In it
  is how the outlet's row would go if drawn now, asked of the rules: an arrow up for a row that rises,
  filled when it is clear and struck when it is foul, and an arrow down for one that sinks.
- **A drag carries its piece.** Each time the press comes onto a piece it may trade with, the two swap and the
  drag goes on from there, so one drag takes a piece several steps; the carried piece wears an amber ring while the
  press is down. A step the rules would refuse stops the piece until the press moves on. Each swap waits on the one
  before it to come back, so a fast drag is followed through every place it crossed, and let go, the piece goes on
  to where the press ended. A draw while the press is down lets the piece go: its row has moved.
- **A swap** is also a tap on a piece, which rings it in amber, and then on the other.
- **A draw** by hand is a tap on the lamp.
- By the keys: arrows move the cursor, which is drawn once the keys are used. Space or Enter swaps the piece under it with the one down and to its
  left, and Shift with either the one down and to its right. The down arrow past the tower's bottom draws the outlet.
- **A row drawn** is washed where it stood: amber for a clear or a smooth one, red for a foul one, dim for
  one that sank. A clear row is called out, bigger the longer the run (`callout.clear`), and so are a foul
  one, a spill and a dump. **Smoke** is ringed in red where it comes back.

Not here yet, and in the prototype's board: the points the outlet would pay written by the lamp (the grade event
carries no points), and the six keys that step round the honeycomb.

## Tiers

At nine by ten, drained downward, the three generic bots (ADR 0144) do not come apart, so `starts` sets none: over
12 seeds they averaged 2 at random, 19 taking the best move in sight and 4 planning ahead, and the best round any of
them played scored 70. Careless play lands below plain play, as rule 17 of the `puzzles` skill asks, but planning
ahead does worse than taking the best move in sight. The starts stand where they were set at eight by five
sideways, a draw every eight seconds: Steady 30, Sharp 43, Masterful 88, Legendary 250 (the bots' means then were
18, 43 and 88). Open for play: whether a person sorts a nine-wide row clear, and whether the feed's vapour or what
makes a row clear should move.
