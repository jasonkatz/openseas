# 0127. Salvage as a project, and a press that crosses

Status: Accepted. Builds on ADR 0110, ADR 0114, ADR 0120 and ADR 0126.

## Context

Salvage is the fourteenth prototype to go on the board SDK. Its example on the puzzle engine is `paths`: six
parts, each a layer, over a ladder of four stages. Its verb is a line drawn through pieces, as many as the
player likes, and the SDK had no gesture for that. A press told a board where it began, the way it first went
(`swipe`) and where it was let go (`drag`), and nothing of the places between.

## Decision

1. **Salvage is a project, beside its prototype,** as the thirteen before it are: `puzzles/salvage/`, held to
   its example path for path. It is the first folder in layers: its six parts are its document's six layers.
   The parts are listed in the order they are asked in, the timers and the bounty first.
2. **A press that comes onto another place crosses onto it.** The SDK says `cross`, with the place the press
   began on and the place it came onto, each time a press that is still down comes within `MIDDLE` (0.36 of a
   cell, either way) of the middle of a place it is not already over. It is said before `swipe`, and a board
   that reads a press a place at a time claims neither `swipe` nor `hold`, so the press runs on until it is
   let go.
3. **Only the middle of a place counts,** so a line drawn corner to corner crosses onto the place it is going
   to and never onto the two beside its way.
4. **Whether a line may close is asked of the rules,** with `moves.preview` (ADR 0120): the stage may not have
   loops, and a loop has a least length.
5. **By the keys a line is built a place at a time:** Enter adds the place under the cursor, and Shift with
   Enter adds it and makes the move if the rules would take it. The keys test already makes a move of several
   places this way.

## Consequences

- `cross` is a ninth gesture: its row is in the board SDK's reference and its guide (ADR 0116).
- A board that claims `swipe` ends a press at its first step, as before, and hears at most one `cross`.
- The document keeps the puzzle engine's words (path, prize, loop, bounty, timed), and the folder's
  `words.json` the prototype's (line, crate, net, order, volatile).
