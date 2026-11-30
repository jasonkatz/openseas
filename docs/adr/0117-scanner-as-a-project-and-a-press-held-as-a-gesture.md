# 0117. Scanner as a project, and a press held as a gesture

Status: Accepted. Builds on ADR 0109, ADR 0110 and ADR 0113.

## Context

Scanner is the fifth prototype to go on the board SDK, and the first with two moves on one place: a ping and a
lock. The SDK's gestures gave a place one move, a tap. The prototype told the two apart by a long press and by
a switch under the sector. A switch is a control, and a board file has none yet. A long press is a gesture,
and gestures are the SDK's: each is recognised once, for every puzzle, and the keys make the same ones.

Scanner also writes a number on a cell. A skin's drawing counts by a mark repeated (ADR 0112), which reads to
four or five and not to twelve, and a canvas had no way to write in the theme's type.

## Decision

1. **Scanner is a project, beside its prototype,** as the four before it are: `puzzles/scanner/`, held to its
   example move for move, valid and not ready.
2. **A press held is a gesture, `hold`.** A press that has stayed on its place for 420 milliseconds says
   `hold`, by a mouse or a finger. A part that claims it ends the press. One no part claims is still a tap when
   it is let go, so no board that never asks for a hold changes. By the keys it is Shift with Enter or Space,
   and a host hands the board whether Shift was down. A finger resting on a place still points at it first, at
   220 milliseconds, so a board can show what the hold is about to do.
3. **A canvas writes in the theme's type.** `frame.face("body" | "mono")` gives the theme's font family for a
   pen's `font`, as `frame.tone` gives a colour. A board file names no typeface.
4. **Scanner's board file is one part of its own, and it works the fog out from what stands on the board.** A
   cell is proven empty when it is nearer a ping than the ping's number, or was pinged or wrongly locked. That
   is the player's own argument from what they see, not a rule: the rules never hold fog. So it is the board's
   to draw, and no event's field is needed for it (ADR 0114).
5. **A ping wears its number and a tick for each step.** The number is written on a canvas. The ticks are the
   drawing's counted mark, so the piece still reads with the numeral taken away.
6. **The rules gain a hint,** the two plain arguments a sector is dealt by: a lock where they prove a contact,
   or else a ping on a proven cell. It changes no round.
7. **The test that every move is made by keys alone tries Shift with Enter as well as Enter.**

## Consequences

- The switch that makes a tap a lock is not here. It waits on controls, as Tug's and Racks's buttons do.
- A board whose part claims every gesture it is not told about must let a hold go by, or a long tap is lost.
  Cooling's and Tractor's swap parts now do.
- The board SDK's reference gains the gesture and the frame's face, and its declarations are cut again
  (ADR 0116).
