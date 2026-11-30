# 0138. A project's page opens every panel wide, drives its round's clock, and marks what is changed

Status: Accepted. Builds on ADR 0108, which laid a project's page out as the older page for a puzzle is, on
ADR 0068, whose wide panel and transport bar these are, and on ADR 0135 and ADR 0136, which each opened
some of a project's modes over the middle in a way of their own.

## Context

A project's page looks like the older page and did less than it. The older page opens any mode's panel
wide over the middle, as one motion: the panel's edge sweeps across, and the board flies to its place
beside it. On a project's page only Sprites and Sounds opened wide, at a width of their own; Rules and
Board took the middle at another, with an edge that could be dragged; nothing moved, the page jumped,
and the board changed size as the rail was turned from one to the other. Setup, Tuning, Scoring and Text
stayed a narrow column whatever the room.

The older page's transport bar plays the round from any mode: it holds the clock, steps it, changes
its speed, and each of its buttons has a key. A project's bar dealt a round, dealt it again and gave a
hint. A round on a ticking tempo (ADR 0111) ran from the moment it was dealt and could not be held, so
nothing on its board could be looked at standing still.

The older page marks every number the draft changes, puts one back with a button on its row, wears a
dot on the rail for each mode that holds a change, and finds a number by a word. A project's page
showed that there were edits and not where.

## Decision

1. **Every mode but Play and Ready opens wide,** by the older page's switch, kept in the browser and on
   until the owner shuts it, with the older page's key, Alt and backslash. Play and Ready are short and
   never open. Rules and Board are always over the middle, as they were.
2. **Over the middle is one layout.** A mode opened wide and a mode that holds code share one grid and
   one width: the panel is as wide as its edge was last dragged, and the edge is there to drag in every
   one of them. So the board beside the panel stands still as the rail is turned from the code to a
   drawing to a number. The width is read before the first paint.
3. **Opening and shutting is the older page's motion.** `useWideMotion` takes a name for the layout in
   place of a yes or no, and a chat's column that may not be there. A project's page names two layouts,
   beside the board and over the middle; the panel sweeps and the board flies between them, and nothing
   moves for someone who asked for less motion. The board is one element in both, so its round carries on.
4. **A panel opened wide lays its rows out as the older page's numbers are:** each section a card on a
   grid, every control in one column of one width, and what a number does under its name. The words are
   one card, each key beside what it says.
5. **The round's clock is the page's to drive.** `useRound` gives a ticking round a clock: held, stepped
   on by one tick while held, and run at half or twice its speed. The round's time is what the clock has
   run, so a held round takes no tick. A new round starts running, at the speed the last one had. A round
   that waits on its moves has no clock, and its bar shows none of this.
6. **The transport bar is the older page's for a project's round.** For a round on a clock: pause or go
   on, step, then a new round, the same round again, a hint, and the speed. For any other: a new round,
   the same round again and a hint. The keys are the older bar's, Alt with P, R and N, and Alt with H for
   the hint. A held round stands under the older page's veil, which takes every press and lets the round
   go on, so no move lands on a stopped clock. As there, the bar deals rounds and drives time: no move is
   made or taken back from it.
7. **What is changed from merged is marked where it is.** A setting or a word that is not the merged one
   wears the older page's mark on its row and a button that puts it back; each mode that holds a change
   wears a dot on the rail. A setting's change is its mode's, any other change to the document's scoring
   is Scoring's, a word is Text's, a drawing Sprites', a cue or what an event plays Sounds', and each
   file of code its own mode's. A project with nothing merged, a copy not yet saved, marks nothing.
8. **Setup, Tuning, Scoring and Text have a search,** under the panel's title as on the older page. It
   keeps the rows that say the word, by name, id or description, in the mode that shows.
9. **Discard is a mark with its name on hover.** It still takes two presses, and the second says what it does.

## Consequences

- The two pages now behave alike where they look alike. The older page's own behaviour is unchanged:
  `useWideMotion` is called by it as before.
- `--ws-code-w` and the key it is kept under hold the width of every panel over the middle, not only the
  code's. The divider moved out of the code panel into `workspace/Divider.tsx`.
- A panel's rows are wide by default for whoever never shut the switch, on a project's page as on the
  older one. The switch is one for both pages.
- The marks compare against the merged files the build holds, as the code editor's "changed from what is
  merged" does. Scoring's payouts, streak and tiers mark the rail and have no button of their own yet.
- Holding a clock is the page's, and local: nothing of it reaches a host, and the server replays a round
  from its log as before (ADR 0111).
- Not built: taking a move back, comparing with the merged numbers held under a button as the older
  page's Compare does, and a width of its own for the narrow panel.
