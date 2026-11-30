# 0125. Deflectors as a project, and a shot that says its rays

Status: Accepted. Builds on ADR 0114, ADR 0118, ADR 0120 and ADR 0122.

## Context

Deflectors is the twelfth prototype to go on the board SDK, and the third on a ticking tempo. Most of what a
player reads on it is off the grid or worked out by the rules. The emitters and the targets stand on its edge,
at ports the rules number. The way a beam goes, turning at mirrors and splitting at splitters, is the puzzle's
whole rule, and the events said only what a shot paid. And the keys test reached a move that names no place
with one press of each arrow, which reaches only the edges a cursor starts on.

## Decision

1. **Deflectors is a project, beside its prototype,** as the eleven before it are: `puzzles/deflectors/`, held
   to its example tick for tick, valid and not ready.
2. **An emitter and a target say where they stand.** An `emitter` event names the cell its beam comes into and
   the way it heads, and a `target` event gains the cell it stands outside and its side. A board never reads
   a port's number.
3. **A shot says its rays.** `fire` is followed by a `ray` event for each branch: its cells in order, the way
   it was heading at the end, and three flags. They pay nothing and change no round (ADR 0114).
4. **The board draws the shot it is told, before it is fired.** It asks the rules for the shot with
   `moves.preview` whenever the grid changes and draws the rays of the answer (ADR 0120). Just after a shot
   the emitters are not ready and the answer is a refusal, so it asks again until it has one.
5. **The board paints its own pieces** (ADR 0118). A piece's state that is a number is a count to the SDK's
   painter, and a mirror's setting and a lens's kind are states that each wear a drawing.
6. **The keys test walks an arrow to the edge.** For a move that names no place it now presses each arrow
   until the cursor is past that edge, so a board may give each edge a move: here the left one fires and the
   foot turns the piece.

## Consequences

- A queue is read from the `piece` events, whose `kind` is a number the event's description spells out. The
  board holds the six drawings those numbers wear. A field that names a piece would say it better.
- The preview is asked for on every frame the emitters are not ready, about a second after a shot.
- The SDK's painter should look a numbered state up as a drawing where the skin has one. Two boards now paint
  their own pieces for want of it.
