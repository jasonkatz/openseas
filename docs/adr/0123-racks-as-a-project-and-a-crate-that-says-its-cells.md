# 0123. Racks as a project, and a crate that says its cells

Status: Accepted. Builds on ADR 0114, ADR 0120 and ADR 0121.

## Context

Racks is the tenth prototype to go on the board SDK. Two things about it were new. The crate that hangs over a
rack holds cells whose kinds are in the rules' own state, drawn from a bag, and its `crate` event said only how
many. And its moves name racks by number, a move from rack to rack, where every move so far named places or
nothing: the test that every move can be made by keys alone goes to a move's places and presses Enter.

## Decision

1. **Racks is a project, beside its prototype,** as the nine before it are: `puzzles/racks/`, held to its
   example move for move, valid and not ready.
2. **A crate says its cells.** After the `crate` event the folder reports a `packed` event for each cell, the
   lowest first, with its place in the crate and its kind. They pay nothing and change no round (ADR 0114). A
   run of one event is the shape Pouring's hand and Overload's deal already have, and an event's fields hold no
   list of numbers.
3. **The folder lists its moves and hints at one,** which the example never did, so its witness round is
   played and the studio has moves to offer.
4. **Racks' board file is the stock grid and one part.** The crate is a zone of one spot that the part moves
   over the crate's rack as each is hung, taken by `pick`. Where the crate's cells will sit, and whether there
   is room, the board reads from the cells that stand on the rack.
5. **A move that names no place is tried from the top row.** The keys test already tried an arrow or Enter
   alone. It now also tries Enter on each cell of the top row, and on each and then another, with Shift and
   without: how a move from one column to another is made.

## Consequences

- A zone a part moves is still one zone, and a touch finds it where it stands.
- A hint that names no place rings nothing: the host hands a board the places of a hint. A board that should
  mark a hint of numbers needs the move itself.
- The moved test plays Racks with shifts between racks picked at random, some refused, since it is held to an
  example that lists no moves.
