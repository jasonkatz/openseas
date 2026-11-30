# Navigation

Status: a project, valid and not ready. One of the game's own puzzles, whose rules were written again on the
puzzle engine as an example and moved into this folder in ADR 0129, held tick for tick to that example. In the
studio at `/projects/navigation`. The game still deals Navigation from its own engine and board
(`packages/engine/src/navigation/`, `boards/src/navigation/`): dealing it from this folder is a promotion,
with an ADR of its own (ADR 0128).

Its role, rules, scoring, luck and skill are in `docs/puzzles/navigation.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: three parts on the puzzle engine, on a ticking tempo and a board of rings: the sky, the turning
and the chart. Every number is a setting in `puzzle.json`. One thing is added to what the example reports:

- `star` (`kind`, `next`, `ticks`): a star set off down the sky. Its kind, the kind of the star after it and
  the ticks it takes to come down are the rules' to know, and the board shows them (ADR 0114).

The folder deals three shapes in three colours at most, the nine stars the game has a drawing for, where the
example allowed six shapes in eight colours.

## Input and feedback

Its board file draws it (`board.ts`): one part of its own, the chart, which paints the stars and the markers
itself, since a star's drawing is by its shape and its colour and the rows are turned over.

- **The chart is drawn unrolled** (ADR 0129): a ring is a row and a sector a column, the outermost ring at the
  top and the innermost at the foot. A ring's two ends meet, so a star turned off one end comes in at the
  other. The sector stars fall down is the first column, a shade lighter.
- **The stars** are the game's: a spark, a star and a comet, each colour with a cut-out of its own (a hole, a
  band across, a cut down), so any two are told apart in one flat colour. **A marker** is the same star
  hollow, its colour's cut-out solid inside it. Every other empty slot has a dot.
- **The sky** is the row over the chart: the falling star over the first column, in a ring that fills as it
  comes down, and the star after it at the right end. The board has no clock of its own: it counts the frame's
  time from when it was told of the star, by the skin's `tick` length.
- **Where the star will rest** is ringed in amber: over the outermost star of the first column, read from the
  board as a player reads it. A column with no room is ringed in red, dashed.
- **A turn** is a swipe along a ring, or a tap on it: the right half turns it right, the left half left.
  **A drop** is a tap on the falling star, or a swipe down.
- By the keys: up and down pick a ring, which is framed. Left and right turn it. Space or Enter brings the
  star down.
- **A constellation charted** is called out, bigger the more stars it had and the longer the run
  (`callout.charted`), and **a lost heading** is called out in full (`callout.lost`).

Not here yet, and in the game's board: the chart drawn round, the hairlines that join a constellation's
markers, the dotted path of the falling star, the turn buttons on a phone, the toggle that hides the markers,
and the hint's chevrons. A star turned past a ring's end slides the whole row across, where on a round chart
it would go a sector on.
