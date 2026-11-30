# 0122. Refining as a project, and a field whose columns drop

Status: Accepted. Builds on ADR 0110, ADR 0111, ADR 0114 and ADR 0120.

## Context

Refining is the ninth prototype to go on the board SDK, and the second puzzle on a ticking tempo. Its tower is a
honeycomb: every other column stands half a piece low, and which columns do turns over with every draw. A board
file speaks in cells. The SDK drew a piece at its cell's centre and read a touch by a plain grid, so a board
could paint a honeycomb by hand, on a canvas, and still could not be touched as one: a press on the lower half
of a dropped piece was read as the cell under it.

## Decision

1. **Refining is a project, beside its prototype,** as the eight before it are: `puzzles/refining/`, held to
   its example tick for tick, valid and not ready.
2. **A field's columns may drop.** `sheet.field({ drop })` takes a function from a column to how far down it
   stands, in cells, and the scene's `Field` holds it. Where a piece is drawn, where a mark is, and which cell
   a touch names all go by it. A plain grid has none.
3. **A drop may change as an event is claimed.** Where a travelling piece goes is read when the part asks for
   the event's changes, so a part that turns its columns over first has every piece glide to where its column
   now stands. In Refining that is level: a column keeps its height as it moves toward the outlet.
4. **Refining's board file is one part.** It counts the draws it plays, which is all the honeycomb turns on.
   Which pairs may swap, and how the outlet would go if drawn now, are rules, so it asks them with
   `moves.preview` whenever the tower changes (ADR 0114, ADR 0120). The lamp is a zone of one spot, taken by `pick`.
5. **The lamp's ring is timed from a length of the skin.** A board reads no clock but the frame's time, and
   reads the document's settings and not its tempo, so the skin's `tick` length says how long a tick is.
6. **By the keys a swap is made from one place.** The move names a piece and one of two ways, so Enter is the
   way up and Shift with Enter the way down. The up arrow past the tower's top draws the outlet.

## Consequences

- A honeycomb, or any board whose columns stand at their own heights, is drawn and touched by the SDK. Rows
  that shift sideways are not: a second puzzle that needs them adds the same for rows.
- Terrain is still painted on the plain grid, so a board with dropped columns and terrain paints its own ground.
- The skin's `tick` length repeats the document's tempo. If a second ticking board needs it, the context
  should say the tempo instead.
