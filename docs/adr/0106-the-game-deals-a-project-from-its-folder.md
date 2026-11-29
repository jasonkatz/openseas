# 0106. The game deals a project from its folder: Cooling is the first, on the one board

Status: Accepted. Builds on ADR 0102 to ADR 0105. Supersedes, for Cooling, ADR 0029's solo heat and
heat move (the ship's heat stays), ADR 0019's Cooling board, and ADR 0042's Cooling page in the studio.

## Context

Cooling's folder, `puzzles/cooling/`, has held its document, parts, skin, words and witness rounds since
ADR 0103, and the studio's workspace plays it there. The game still dealt the old Cooling: a hand-written
engine in `engine`, a content file with its numbers, a board of its own in `boards`, and a page of its
own in the studio. Two copies of one puzzle drift, and the workspace only becomes the place puzzles are
made once the game deals what it makes.

The owner chose the fully generic path: the game deals the project round itself, the ship's duty board
draws it on the same generic board the workspace uses, and the whole old stack goes, with no
compatibility kept for stored rounds or the old pages.

## Decision

1. **A project is a puzzle the game deals.** `projectDef(id, composed)` in `projects` makes a
   `PuzzleDef` from a project's document: its state is the puzzle engine's round, its config the
   document's settings, and a log entry is `{ move, at }` or `{ signal, at }`. Any refusal or throw is
   an invalid move. `GAME_PUZZLES` holds every puzzle the server and client deal: the hand-written
   engines and the projects, listed in `PROJECT_PUZZLE_IDS` (Cooling alone today). `engine` names the
   hand-written ones `EnginePuzzleId`.
2. **The server replays a project's log with its document**, and holds its settings to the document's
   bounds, as ADR 0103 decision 5 said it would. A project's entries pass `protocol` as
   `ProjectEntrySchema`.
3. **The ship's heat is the signal `level`.** The server sends the depth with the deal and on every
   turn, the client logs it as a signal entry, and the server accepts one only when its value is the
   depth it last gave that board. The heat stays a pure function of the log (ADR 0003). There is no
   solo heat any more: a board off a ship keeps its own heat by its settings.
4. **Content derives a project's numbers from its document.** The content file keeps only what the
   world needs that the document does not say: the category and the par. The round's length, the pace
   window, the config and the rating thresholds come from the document; the thresholds are its tier
   starts at the rating tiers' floors. Cooling is therefore rated on four steps from the document, not
   the six the old content file set.
5. **The duty board is the one board.** The client's `ProjectDuty` draws a project on the generic grid
   board with the round runner every duty uses, and plays the shared cues for a swap and a clear. It does
   not yet draw the heat line, slow swaps under it, preview a swap or call out a double: those were the
   old board's, and return as the one board grows (ADR 0102).
6. **The old stack is gone.** Cooling's engine, its content numbers, its board, pieces and cues in
   `boards`, its studio page, mirror, tuning groups and presets, and the solo heat are deleted. Its
   design file is `puzzles/cooling/design.md`, its guide is captured on `/projects/cooling`, and the
   studio's puzzle pages and drafts take only engine puzzles (`StudioPuzzleIdSchema`). A round stored
   under the old Cooling engine is not replayed again.

## Consequences

- A new project the game deals is a folder, an id in `PROJECT_PUZZLE_IDS`, a line in `puzzles/dealt.ts`
  and a small content file. No package learns its rules.
- Cooling looks plainer aboard ship until the one board learns the heat line and the old feedback.
- Cooling's ratings move to the document's tiers.
- The other puzzles follow one at a time, each its own change.
