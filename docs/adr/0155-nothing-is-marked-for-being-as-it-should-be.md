# 0155. Nothing is marked for being as it should be, and a title is a heading

Status: Accepted. Decided with the owner, on the studio's design canvas, whose Components page states these
as rules for every studio design from here on. Supersedes ADR 0151 decision 2 for the chip's Valid, and
ADR 0152 decision 6 for the badge on the board's edge. Builds on ADR 0146, ADR 0152 and ADR 0154.

## Context

The bench was built a view at a time, and each view marked its own state. A valid project wore a Valid chip
beside its name, a tick for edits that were as merged, and a line along the foot of the page that said
Valid again. A take being reviewed wore a tab on the board's corner. Titles were small caps with tracking,
and mono was used for any number, a tier or a range as much as an id. Checks drew its tiles and its rows as
boxes inside its own box.

Read together they made every state look like news, so the one that was news, something to look at or a
move the rules refuse, did not stand out.

## Decision

1. **A mark means something changed or broke.** Nothing is marked for being valid, saved or as merged. The
   chip beside a project's name is there only when the project is invalid or has something to look at, and
   then says only that. The mark for where edits stand is drawn only while they are on their way, kept in
   this browser alone, or lost. A reader of the screen is still told the state.
2. **The page has no line along its foot.** What it said is in Checks, and the seed is on the transport.
3. **That a take is reviewed is said in the timeline's label,** before where the playhead is: Reviewing,
   then the move or the time. Where the rules now refuse a move the label says which, in the colour of
   what is bad. Nothing is drawn on the board's edge for either. The ring the device wears while reviewed
   stays.
4. **A title is a heading:** sentence case in the display face, with no small caps and no tracking.
5. **Mono is for what the document spells:** ids, file names, code and typed values. A tier, a range, a
   unit, a count of moves and where a take stands are in the face words are read in, with figures that
   line up.
6. **A panel holds headings, space and rules, one box deep.** Checks' tiles are a label over a line, and
   its rows are divided by rules.

## Consequences

- A valid project with nothing kept shows nothing beside its name. Checks is opened from the switch over
  the board, which still counts what is to be looked at.
- The older page, at `/legacy`, keeps its small caps until it is gone.
- A board that has no gesture for its puzzle's move yet still says so on its own edge: that is a thing
  to put right, not a state that is normal.
- The panels beside the bench keep their cards. They are redrawn as chapters (ADR 0146), by the same
  rules.

## Alternatives considered

- **Keep the chip and quieten it.** A grey Valid is still a mark on every page that needs none.
- **Reviewing as a tab on the timeline.** It would be a second place saying where the playhead is. The
  label already says it, and is read when the take is driven.
