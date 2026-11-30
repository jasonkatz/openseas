# 0118. Freefall as a project, and a board that paints its own pieces

Status: Accepted. Builds on ADR 0109, ADR 0110, ADR 0114 and ADR 0117.

## Context

Freefall is the sixth prototype to go on the board SDK. Two things in it did not fit.

Its rockers are not pieces a cell at a time. A rocker is a cradle and an arm on two cells, drawn as one seesaw
whose beam runs unbroken across them, and it faces either way. The SDK paints each piece alone, a little
inside its cell, and never mirrored. And what moves in Freefall is on no cell at all: a pod in flight, a
cluster, a berth under the shaft.

Its fall is also something only the rules know. A drop reported the rockers that changed and what landed,
and nothing of the way down.

## Decision

1. **Freefall is a project, beside its prototype,** as the five before it are: `puzzles/freefall/`, held to
   its example drop for drop, valid and not ready.
2. **A board may paint its own pieces.** A field placed with `pieces: false` is not painted by the SDK, as one
   placed with `terrain: false` has its ground left to the board. The scene still holds every piece, laid from
   the events before any board code runs: only the painting is the board's.
3. **A canvas paints the skin's drawings.** `frame.draw(pen, drawing, at)` paints one of the skin's drawings
   by its key, a cell in size, centred where the board puts it, and may size it, turn it by quarter turns,
   mirror it and count its mark. So what a board paints by hand is still the skin's: it is edited in the
   studio, it holds to the brand book, and each kind keeps a silhouette of its own. A skin may hold drawings
   no piece wears, such as Freefall's pod and berth, for a board to paint this way.
4. **The fall is said by the drop.** The folder's `drop` event gains `path`, every cell something in motion
   came into, row by row, and its `land` event gains `at`, the cell over the berth. They pay nothing and change
   no round (ADR 0114).
5. **Freefall's board file is one part.** It keeps its own picture of the rockers and brings each row up to
   the round as the fall reaches it, so a rocker turns when the pod strikes it and not when the move is made.
6. **A move's play fits the second a move may hold the board.** The player's fall and the rival's are played
   one after the other inside it, so a row takes 58 milliseconds, less than half the prototype's 130.

## Consequences

- A board that turns the painting of pieces off answers for rule 6 itself: every kind it paints must still
  read without colour. Painting only by `frame.draw` keeps that in the skin, where the project's test holds it.
- The rival's fall cannot be slowed without holding the board past its ceiling. If it should be, a move's
  events need a way to play on after the board is free, which a drift is for one event and not for a run.
- The board SDK's reference gains the field's `pieces` and the frame's `draw`, and its declarations are cut
  again (ADR 0116).
