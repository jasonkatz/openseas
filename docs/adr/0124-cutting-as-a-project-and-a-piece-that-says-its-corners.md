# 0124. Cutting as a project, and a piece that says its corners

Status: Accepted. Builds on ADR 0114 and ADR 0123.

## Context

Cutting is the eleventh prototype to go on the board SDK. A cut names the piece it is made in by a number, and
the pieces on the table, each a rectangle, are the rules' own state: which half of a cut stays, and the number
each is given, are worked out in the rules. The events said a cut and what banked, and never what was left. A
cut is also made along a grid line, between cells, where a gesture names cells.

## Decision

1. **Cutting is a project, beside its prototype,** as the ten before it are: `puzzles/cutting/`, held to its
   example cut for cut, valid and not ready.
2. **A piece says its corners.** The folder reports a `piece` event for each mixed piece that comes onto the
   table, the whole slab as it is dealt and each half of a cut that stays: its number, its top left cell and
   its bottom right. It pays nothing and changes no round (ADR 0114). The board keeps the pieces it is told,
   drops one when it is cut, and drops them all when the slab is graded.
3. **A cut is said by the two cells it runs between.** A swipe from a cell onto its neighbour, or a tap on
   each, in one piece: the line between them, run across the whole piece, is the cut. A gesture stays in
   cells, and the SDK gains nothing.
4. **Cutting's board file is the stock grid and one part.** The tray that takes a slab as it stands is a zone
   of one spot. By the keys it is Shift with Enter, the hold of ADR 0117.

## Consequences

- A line between cells is reached by naming the cells on each side of it. A swipe along a line, which the
  prototype's board takes, is not a gesture the SDK has.
- The folder's rules give no hint, as the example gives none. The prototype's board works one out from the
  engine's table of bests; a hint here is a hook to write.
