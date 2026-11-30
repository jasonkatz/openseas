# 0129. Navigation as a project, and a board of rings unrolled

Status: Accepted. Builds on ADR 0109, ADR 0114 and ADR 0128.

## Context

Navigation is the second of the game's own puzzles to get a folder, beside the game's own (ADR 0128). It is the
only puzzle on a board of rings. The board SDK has laid such a board out as a grid since it was written, a
sector a column and a ring a row, and the studio refused to show one: its page said the board could not draw a
board of rings yet. Nothing had tried.

The rules count rings from the innermost, and stars pack toward it. A grid's rows are counted from the top.

## Decision

1. **Navigation is a project, beside the game's own engine and board,** as Engines is: `puzzles/navigation/`,
   held to its example tick for tick. The game does not deal it from there.
2. **A board of rings is drawn unrolled.** The studio shows it as the SDK lays it. A ring's two ends meet, and
   that is the puzzle's to say in its words.
3. **The board turns the rows over itself.** It paints its own stars and markers, the innermost ring at the
   foot, so stars fall down the screen, and reads a touch's row the same way. The SDK's field is not changed:
   one board needing it is no case for a new option.
4. **The rules say which star falls,** as a `star` event with its kind, the next kind and the ticks it takes
   (ADR 0114). The board counts the frame's time from there, by a length in the skin.
5. **The keys test may walk the cursor to a cell and then press an arrow,** with no Enter, for a move that
   names no place: a ring is picked by up and down and turned by left and right.
6. **The folder deals nine kinds at most,** three shapes in three colours, the nine the game draws.

## Consequences

- A chart drawn round needs a field of rings in the SDK: places on arcs, marks and touches by angle. That is
  for the promotion to weigh, with the fall timer Engines needs.
- A star turned past a ring's end travels the whole row, as the SDK moves a piece from one place to another.
- The studio's message for a board it cannot draw is kept for a shape still to come.
