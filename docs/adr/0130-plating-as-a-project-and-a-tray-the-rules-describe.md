# 0130. Plating as a project, and a tray the rules describe

Status: Accepted. Builds on ADR 0114, ADR 0120 and ADR 0128.

## Context

Plating is the last of the game's own solo puzzles to get a folder, beside the game's own (ADR 0128). A weld
names a slot of the tray, a turn, a flip and a corner. What lies in the tray is known only to the rules, and so
is the shape of each of the twelve plates. A board that kept its own copy of the shapes would be a second
source for them. The example listed no moves, so it gave no hint and kept no witness round of any length.

## Decision

1. **Plating is a project, beside the game's own engine and board,** as Engines and Navigation are:
   `puzzles/plating/`, held to its example plate for plate. The game does not deal it from there.
2. **The rules describe each plate dealt to the tray,** as an `offered` event with its slot, its metal, the
   way its brushing runs and its five cells (ADR 0114). The board turns and flips those cells as a weld's own
   fields say, and keeps no shapes.
3. **A weld says which way its plate was brushed,** so the board draws each plate's mark the way it lies from
   the events alone.
4. **The rules list moves:** every weld that wastes nothing, or every weld the hull would take where there is
   none. The folder has a hint and a witness round.
5. **The board asks the rules whether a weld is taken** (ADR 0120), and shows the plate in amber where it is.
6. **The keys test tries the first few moves the rules list,** the hint first, and passes when one is made by
   keys. A board may need keys of its own first, to take up what another move names: here the down arrow past
   the hull's foot takes up the next plate.
7. **The folder deals four metals at most,** the four the game has a mark for.

## Consequences

- Every solo puzzle the game deals, and every solo prototype, now has a folder. Showdown and Pact, which seat
  more than one player, do not.
- The held test lays plates anywhere rather than from the rules' list: listing is a search of the hull, and
  too slow to run two hundred times a seed.
- Promoting Engines, Navigation and Plating is still to do, each with its ADR: the game deals them from
  `packages/engine`.
