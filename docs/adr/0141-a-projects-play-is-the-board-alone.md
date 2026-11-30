# 0141. A project's Play is the board alone, with what deals a round on the transport

Status: Accepted. Builds on ADR 0108, which drew a project's page as the older page is, and on ADR 0138,
whose transport deals a project's rounds and drives their clock. Supersedes ADR 0108's panel for Play:
every other mode keeps its panel.

## Context

Play had a panel like every other mode: the stage, the seed, and the puzzle's own how-to. The panel took
a column beside the board to hold two fields, and its longest part, the how-to, told the puzzle's owner
what they already know. Play is where a puzzle is tested, round after round, and the page gave that less
room than it gave a list of numbers.

The device also took its shape from the board's cells alone. A board that draws more than its cells, a
strip of gauges over them or a tray under, is taller than that, and held to the stage's height it was
cut off. A cap on the device's width hid this; a board drawn larger does not.

## Decision

1. **Play has no panel.** The rail stays as it is. The board's device stands alone in the middle of what
   the rail leaves, drawn larger than it is beside a panel. The how-to is not on the page: it is a text
   key, rewritten in Text.
2. **What a round is dealt on is on the transport, in every mode:** the stage, where the ladder has more
   than one, and the seed, before the buttons that deal. So a stage is changed beside the numbers being
   tuned, with no trip to Play. The bar wraps where the board's column is narrow.
3. **Nothing on the transport keeps the focus.** A press on a button takes none, as before. A stage
   picked gives it up, and so does a seed on Enter or Escape, so the board reads the keys.
4. **A bench stands beside the board in Play,** where the stage has room for it: on one side the rounds
   finished on the page, each with its seed, tier and score; on the other what this round paid, a line
   each time the score moved, with the events that carried points under what the score gained. An
   event's points are what it is worth before a multiplier over the whole move, so a line shows both.
   The bench is read, never pressed: it takes no press and no focus. It is the studio's own reading of
   the round's events and scores; it computes no score.
5. **The device takes the shape of what the board draws,** read from the board's own sheet once it is
   mounted, and the cells' shape until then.
6. **The motion between layouts treats a missing panel as one of no width,** so the board still flies
   to its place when the rail leaves Play.

## Consequences

- The phone's page, the board alone, has the stage and the seed too, on its transport.
- The bench shows event ids, not a player's words: a callout is what a player reads, an id is what the
  owner tunes.
- A project that cannot be played opens on Ready, as before, with Ready's panel.
