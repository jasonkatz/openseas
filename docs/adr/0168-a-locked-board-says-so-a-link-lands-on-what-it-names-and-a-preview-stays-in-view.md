# 0168. A locked board says so, a link lands on what it names, and a preview stays in view

Status: Accepted. From the owner's review of the built studio, written as comments on its testing
guide between 9 and 13 December. Decision 1 supersedes the part of ADR 0155 that left a reviewed
board with a ring alone. The rest refine ADR 0151, ADR 0157 to ADR 0162 and ADR 0164; none is withdrawn.

## Context

The owner walked the testing guide and marked what did not work as he expected. The ring on a
reviewed board was too quiet to say the board is locked. A link to a text or to a part of the code
opened the right chapter and nothing more. A picker's list pushed its neighbours apart. Skin's wide
layouts scrolled the whole panel for one column, and as a sidebar the preview scrolled away from the
controls that change it.

## Decision

1. **A locked board wears a badge again.** While a take is reviewed, or stopped where the rules refuse
   a move, the board's edge carries a badge with a lock that says it is locked, over a heavier ring.
   The timeline's label still says where the playhead is.
2. **A link lands on what it names.** A place may name a text key, a line of a file, or text to find
   in a file. Words opens that text. Code puts the cursor on that line: the line that still says an
   old id, a layer's part, the first length a board file asks for.
3. **A list that is picked from lies over the page.** It opens under its chip, moves nothing, and
   closes on a press elsewhere or Escape.
4. **What is scrolled carries its own scrollbar.** Wide, Words and Motion scroll their lists in the
   left column and the picked one stands still beside it, as Drawings and Sounds do.
5. **As a sidebar, a Skin part's preview is pinned under the tabs** and the rest scrolls under it:
   the picked text, the motion strip, the open cue, the drawing.
6. **A rename is marked on the row that was renamed,** with the button that puts its id back. A verb
   that only followed its move is not marked. What it was is also read from the merged document, so
   it outlasts a reload.
7. **A whole number that is refused says so** in words under it, with the value that still stands.
8. **Recording witness rounds is a button with its words on it.** A mark at a panel's right edge
   opens its tip leftward, inside the panel.

## Consequences

- The pins in a sidebar are laid out in CSS over the same markup, so the wide layouts and the older
  page are unchanged. Motion's three lists gained one wrapper to scroll as a column.
- An id typed over in place is measured outside its padding, so its text is never clipped.
- Two wordings changed: a draw made "once every so many moves, the number held by the setting", and a
  change of state that is "instant, no motion".
