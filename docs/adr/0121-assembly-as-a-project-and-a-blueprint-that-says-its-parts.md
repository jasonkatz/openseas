# 0121. Assembly as a project, and a blueprint that says its parts

Status: Accepted. Builds on ADR 0114, ADR 0118 and ADR 0120.

## Context

Assembly is the eighth prototype to go on the board SDK, and the second with a tray off the board. Its tray
holds blueprints, and a blueprint's shape is in the rules: the pool of sixteen is code. The `print` event said
which of the pool came into a slot, by its number, and a board file holds no rules to look the number up in.

## Decision

1. **Assembly is a project, beside its prototype,** as the seven before it are: `puzzles/assembly/`, held to
   its example move for move, valid and not ready.
2. **A blueprint says its parts.** The folder's `print` event gains four fields, `panels`, `girders`, `struts`
   and `cables`, each the places in the blueprint's box that want that part, counted from its top left. They
   pay nothing and change no round (ADR 0114). A list of places is the widest shape an event's field has, so a
   shape of several kinds is said a kind at a time.
3. **Assembly's board file is the stock grid and one part.** The tray is a zone, taken by `pick` and `carry`
   (ADR 0120), and each blueprint is painted small with `frame.draw` from the parts' own drawings (ADR 0118).
   A drag on the bay is read when it is let go, so a swap may go through a corner.
4. **The board asks the rules whether a blueprint fits.** The cells it would cover are the board's to work
   out from what the event said. Whether the parts there are the ones it asks for is a rule, with cores
   standing for any part, so the frame's colour comes from `moves.preview`.
5. **By the keys, Shift with Enter fits whatever fits at the cursor.** It is the hold of ADR 0117. A
   blueprint is picked with the down arrow past the bay's foot, as Pouring's drink is.

## Consequences

- No change to the SDK was needed: the zone gestures and the canvas drawings of the two puzzles before it
  were enough. A stock part for a piece in hand could now be cut from Pouring's and Assembly's.
- An event's fields cannot say a shape of mixed kinds in one field. If a third puzzle needs it, a field of
  pieces at places is the shape to add to the document.
- The example the folder is held to ends a round only on its thousand moves, with no clock, so its witness round is long.
