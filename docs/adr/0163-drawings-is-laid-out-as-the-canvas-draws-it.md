# 0163. Drawings is laid out as the canvas draws it

Status: Accepted. Follows the studio's design canvas: its artboard "Skin, on Drawings". Decisions 5 and
6 were made while building and are the owner's to review. The third part of milestone 5, Skin as the
canvas draws it. Builds on ADR 0136 and ADR 0156.

## Context

Drawings in a project's Skin was the older page's Sprites editor as it stood: a grid, a stage, three
unnamed previews, layers named by a sentence, and buttons in a row to add one. It worked, and read as a
different tool from the chapters around it. A drawing's tint could be changed only in the skin file.
The canvas draws the same editor in the chapters' own terms.

## Decision

1. **The kinds are a section with its count and one line saying what it holds.** Under the grid, the
   whole set is drawn with its colour taken away, beside a switch that takes the grid's colour away
   too and a line that says every kind is told apart, or names the first two that are not.
2. **The open drawing is headed by its name, and its three previews are named:** 24 px, 48 px and no
   colour.
3. **What was checked is said in lines.** A drawing that keeps the rules says so with a tick a line:
   inside the frame, unlike every other kind. One that does not says what is owed in amber, as before.
4. **A layer is listed by its kind's mark and name, and one is added by a tile for each kind,** a mark
   and its name. A layer that cuts wears a chip.
5. **A drawing's tint is picked from the palette's tokens,** a dot a token, under the open layer's
   fields. It is written to the skin as any other redrawing is.
6. **The older page keeps its Sprites editor as it was.** The editor is one component, and the
   project's page asks for this layout.

## Consequences

- A tint is the first thing about a drawing the studio could not change before and now can.
- Wide, the open layer's fields and the tint stay in the left column under the layers, where the canvas
  draws them under the stage: the stage takes the right column's height.
- A line of description for each drawing, which the canvas draws under its name, is not here: a skin
  holds none.

## Alternatives considered

- **A second editor for the project's page.** The stage, the handles and the checks would be kept in
  two places for a difference of layout.
- **Change the older page too.** It is kept for reference, and its smoke tests hold it as it is.
