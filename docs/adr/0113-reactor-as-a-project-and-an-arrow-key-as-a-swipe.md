# 0113. Reactor as a project, and an arrow key as a swipe

Status: Accepted. Builds on ADR 0110 and ADR 0112. Adds to ADR 0110 decision 4, which has an arrow key
move the cursor and point.

## Context

Reactor is the second prototype to go on the board SDK. Its one move names no place: a swipe slides
every rod up, right, down or left. The SDK's keys moved a cursor from place to place, so a board whose
move has no place could not be played by keys, and the one test of every board had no way to try it.
Reactor also draws outside its board: the ports are on the rim.

## Decision

1. **An arrow key no part takes as a point is a swipe that way.** The arrow is first offered as a
   point at the next place, as before. When no part claims that, the cursor stays where it was and the
   arrow is offered as a `swipe` from there, made by keys. A board whose parts claim the point is
   played as it was.
2. **The one test tries a move with no place by the arrows.** Each arrow and then Enter is pressed
   until the move is made.
3. **Reactor is a project, beside its prototype,** as Overload is (ADR 0112): `puzzles/reactor/`, held
   to its example swipe for swipe, valid and not ready.
4. **Reactor's board file is the stock grid and one part of its own.** `core` sets the grid a cell
   inside the sheet and paints the wall and each open port by hand on a canvas under the pieces. It
   follows the ports from the `port` and `discharge` events, rings a hot rod in red, makes the swipe,
   and calls out a salvo and a scram. A rod's drawing is by its grade, a pip for each.

## Consequences

- A rim's contents are still painted by hand. The stock part for a rim comes with the first puzzle
  whose rim holds pieces.
- The rod to come, the run's window and a blocked port are the core's own state, so the board does
  not show them. Each needs an event of its own, for when the prototype's stack is removed.
