# 0169. The project's files are read on the rail, and what is pinned stands outside what scrolls

Status: Accepted. From the owner's second review of the built studio, written as comments on its
testing guide on 14 December. Decision 1 supersedes the part of ADR 0151 that folded the document
at the foot of Checks, and adds an entry to the rail of ADR 0156. Decisions 2 and 3 supersede the
part of ADR 0168 that pinned a sidebar's preview inside the panel's one scroller (its decision 5)
and that found a layer's part by the first line that says its name (its decision 2). The rest refine
ADR 0168; none is withdrawn.

## Context

The owner walked the fixes of ADR 0168. The document folded at the foot of Checks pushed the button
that records witness rounds out of sight when opened, and Checks was the wrong home for it: he asked
for a place on the rail to read every raw file that defines the project. The pinned previews worked,
but they were stuck inside the scroller, so the scrollbar ran beside them and they bounced with it.
A layer's link landed on a helper that says the layer's name before its part does. A picker's list
ran past the panel's edge and made it scroll sideways, its rows had no air, and the page itself
scrolled sideways for a tip nobody could see. Motion's ease marks sat high in their buttons.

## Decision

1. **Files is the last entry on the rail,** under Code, marked by a page. It lists every file in the
   project's folder as it will be saved, the document first, then the code, the look and the words,
   what holds it, and its design file, and shows the one picked whole with its lines numbered and a
   button to copy it. Nothing is edited there: each file is changed in its own chapter. It opens over
   the middle as Code does, and an invalid project opens it too. Checks no longer shows the document.
2. **What is pinned stands outside what scrolls.** As a sidebar, a Skin part's panel does not scroll.
   The picked text, the motion strip, the open cue's row and roll, and the drawing stand at its head,
   and only the rest under them scrolls, with its scrollbar beside itself alone. Wide, Motion's strip
   stands still over the picked change too.
3. **A link to a part lands where its definition begins:** the line its statement starts on, found
   from the part's `name`, not the first line that says the name.
4. **A picker's list stays inside its panel.** One that would run past the panel's right edge hangs
   from its chip's right edge instead. Its rows are centred, with a gap between them and between the
   list and its chip.
5. **The page is never wider than its window.** The timeline's last marks open their tips leftward,
   and the page clips what would still run past its edge.
6. **Motion's ease marks are centred in their buttons.**

## Consequences

- Files is a chapter in the rail's list, so a link can open it (`?chapter=files`), and the rail is
  eight entries: the seven chapters and the files.
- Motion's strip moved out of the picked change's column, and Drawings as a sidebar wraps what is not
  the stage; a cue's row and roll are drawn through a portal into a place above the list. The wide
  layouts and the older page keep their markup. As a sidebar the drawing's stage is smaller, so the
  list keeps its room.
- The design canvas is not redrawn for these: it carries a note of them.
