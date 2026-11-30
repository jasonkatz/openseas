# Assembly

Status: a project, valid and not ready. A prototype (ADR 0036, ADR 0084) whose rules moved into this folder in
ADR 0121, held move for move to the example they moved from. In the studio at `/projects/assembly`. The
prototype's own page, engine and board are still at `/play/assembly` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/assembly.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the yard, on the puzzle engine. Every number is a setting in `puzzle.json`. One thing is
added to what the example reports. A blueprint's shape is the rules' own, so the `print` event that brings one
into the tray says where in its box it wants each kind of part (`panels`, `girders`, `struts`, `cables`), each
as places counted from the box's top left (ADR 0114). It changes no round.

## Input and feedback

Its board file draws it (`board.ts`): the stock grid and one part of its own, the yard.

- **Parts** are drawn by the SDK from the skin, each kind's outline the way it moves: the girder a beam lying
  flat, the strut the same beam standing, the cable two arms corner to corner, the panel a riveted plate, and
  the core a hex nut.
- **The tray** is a zone under the bay, a slot a blueprint. A blueprint is its parts, small, in the places of
  its box, painted from the same drawings. The blueprint in hand is framed in amber.
- **A swap** is a drag from a part toward any of its eight neighbours, read when it is let go so it may go
  through a corner, or a tap on a part, which rings it in amber, and then on the neighbour.
- **A fit** is a tap on a blueprint and then on the bay, or one drag from the tray to the bay. The blueprint's
  box is centred on the cell and kept on the bay. While a blueprint is in hand the cells it would cover are
  framed: amber where the rules would take the fit, dim and dashed where they would not. The board asks the
  rules, and never works a fit out.
- By the keys: arrows move the cursor. Space or Enter holds the part under it, and again on another part swaps
  the two, corner to corner too. The down arrow past the bay's foot picks the next blueprint, whose box then has
  its top left at the cursor, and Space or Enter fits it. Shift with Enter fits at the cursor the blueprint in
  hand, or else the first in the tray that fits there. Escape lets go.
- **A fit** rings the parts it takes. **A chain** is called out from its second fit, bigger each time
  (`callout.chain`), and **a fit of five parts** by its own name (`callout.big`).

Not here yet, and in the prototype's board: a part that goes on swapping along a drag's path, the part a
blueprint wants shown over each cell it would cover, and the strip that says what a fit would score.
