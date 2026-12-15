# 0164. Sounds is laid out as the canvas draws it

Status: Accepted. Follows the studio's design canvas: its artboard "Skin, on Sounds". Decisions 5 to 7
were made while building and are the owner's to review. The fourth and last part of milestone 5, Skin
as the canvas draws it. Builds on ADR 0136 and ADR 0156.

## Context

Sounds in a project's Skin was the older page's cue editor beside a list written for the project's
page: a cue a row with only its name, a paragraph on what a cue is, each event with a "+ cue" picker,
and under the roll three tabs for the picked voice, the cue's numbers and its rules. The canvas draws
the cues with their shape and length, the events with what they play, and the open cue in sections.

## Decision

1. **A cue's row is its name, its voices' shape and how long it lasts,** with the button that plays it
   and the one that removes it. The heading counts the cues and one line says what they are.
2. **Played on lists every event with the cues it plays as chips.** One that plays nothing says silent.
   The round's start and end are marked as the host's. A cue is added from a plus at the row's end.
3. **The open cue is played by one button, as the row picked beside it hears it,** and a meter says how
   long it lasts of the longest it may.
4. **Voices is a strip, a tab a voice:** its number, its sound's mark and its note. One is open under
   the strip, its sound a choice of three marks, with the button that removes it. A tone or air is
   added at the strip's end.
5. **The whole cue is a section of its own:** its level and cutoff, then its rules. The three tabs are
   gone, so nothing of a cue is behind another.
6. **In a sidebar the open cue stands between the cues and Played on. Wide, both lists are on the left**
   and the open cue on the right, scrolling as one page: the roll no longer grows to fill the panel.
7. **The older page keeps its Sounds editor as it was.** The editor is one component, and the project's
   page asks for this layout.

## Consequences

- A cue's rules were unreadable on a project's page: the game's own `.rule`, a hairline, set their
  height. They are rows of fields again.
- Not here yet, which the canvas draws: a voice's times as sliders in milliseconds, its note stepped by
  arrows, and a rule written as a sentence. The fields are the older editor's, in seconds.

## Alternatives considered

- **A second editor for the project's page.** The roll, its dragging and the brand book's checks would
  be kept in two places.
- **Keep the tabs when wide.** They hid the cue's own numbers and its rules behind the picked voice,
  which the canvas shows together.
