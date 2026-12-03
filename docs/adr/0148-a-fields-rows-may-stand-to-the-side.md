# 0148. A field's rows may stand to the side

Status: Accepted. Builds on ADR 0122, whose field's columns may drop, and on ADR 0109 and ADR 0110, the board SDK.

## Context

ADR 0122 let a field's columns drop, so the SDK draws and touches a honeycomb whose every other column stands
half a cell low. Refining's owner turned its tower on end for a phone: it drains downward into a bottom row,
and that row should be flat. A tower with flat rows is the same honeycomb turned a quarter: every other row
stands half a cell to the right. With only `drop`, a board would have to paint every piece itself and work
out every touch, which the SDK exists to keep a board from doing.

## Decision

1. **A field may shift its rows.** `sheet.field({ shift })` takes a function from a row to how far right it
   stands, in cells, beside `drop`, and the scene's `Field` carries it as `shift`, null for a plain grid.
2. **Everything goes by it, as by `drop`.** A piece's place, a mark, the fade of a piece coming in, and the
   cell a touch lands on: the row is found first, then the column within it.
3. **A board may change it as it plays an event, before it asks for the changes,** as with `drop`, so a row
   that keeps where it stands as it moves is drawn travelling straight down.
4. **A field takes `drop` or `shift`, not both.** Nothing needs both, and a touch read through both would
   have no single answer.

## Consequences

- Refining's board (1.0) is a honeycomb on its side on the SDK, and paints no piece itself.
- The board SDK's reference and declarations carry `shift` (ADR 0116).
