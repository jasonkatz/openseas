# 0122. Sprites and Sounds edit a project's skin, and a skin's cues are heard

Status: Accepted. Builds on ADR 0102 decision 7, which left Sprites and Sounds off a project's page until
they were made generic, and on ADR 0065, whose editors these are. Numbered after 0110 to 0121, which the
board SDK and the puzzles moving onto it take while this is written.

## Context

The older page for a puzzle has a Sprites mode and a Sounds mode (ADR 0065, ADR 0070): editors for the
pieces a board draws and the cues it plays, each change part of a draft that Save writes into
`boards/data/pieces/<puzzle>.json` and `boards/data/cues/<puzzle>.json`. A project has neither file. Its
drawings are in its skin, `puzzles/<id>/skin.json`, and they could be changed only by hand or by the
agent. It had no sound at all: the one board plays no cue, and the skin the code reads had no place for
one, though the domain guide gives a skin its own copy of every cue it plays and, for each event, the
cues that event sounds.

Both editors were written against a draft: they read the frame a legacy page stands in and named a
puzzle of the old stack.

## Decision

1. **The two editors read and write through their props.** `PiecesPanel` and `CueEditor` in
   `studio/src/assets` take what is drawn or voiced, what "put back" restores, and a function to call with
   a change. The older page hands them its draft, as before. A project's page hands them its skin file.
2. **A project's page has a Sprites mode and a Sounds mode,** on the rail beside Text, as on the older
   page. Each opens wide by the older page's switch, the panel over the middle and the board beside it.
3. **A change is an edit to `skin.json`,** written the way every panel writes: the file's whole new text
   to the working copy, one commit an edit, with a line saying what changed. The file is read as it is
   written, so a key these panels do not know (a count layer, the motion) is kept. "Put back" restores
   what is merged. A piece the document needs and the skin does not draw is offered, and starts as a disc.
4. **The skin file the code reads gains `cues` and `events`,** as the domain guide's skin has them: `cues`
   holds the skin's own copy of each cue by name, and `events` says, for an event's id or for `start` or
   `end`, the cues it plays. Both are optional, and a skin with neither is silent, as every skin is today.
   Of an event's entry only `cues` is read; marks, rising points and callouts wait for the board that plays
   them.
5. **A cue joins a skin as a copy of one of its theme's.** The space theme's starting cues are the game's
   own (`boards/data/cues.json`), all but the beat's, which is the host's. From then on the cue is the
   skin's, and is revoiced without a change being heard on any other board.
6. **A skin's cue is passed two things, `step` and `size`:** the step of a cascade its event is, 0 when it
   is none, and how many places the event's changes touched. Every event can say both, so no skin needs a
   line of code to be heard. A theme's cue was written for a board that passed it parameters of its own;
   when it is copied, a rule on a cascade's depth or on an amount is kept under the skin's name for it, and
   a rule on anything else is settled as the cue first sounded.
7. **The page plays the skin's cues, not the board.** A project's page sounds each event's cues as the
   round reports the event, a step at a time as the board draws them, and the start and the end of a
   round. Nothing in it reads a round's state. When the board SDK's host tells its page that a cue falls
   due (ADR 0109 decision 6), the page plays from that and this timing goes.
8. **A skin's cue is held to the brand book's sound** (`docs/BRAND.md` section 8) by the same checks as the
   game's: one key, a soft attack, a low-pass, no longer than a cue may last. The editor shows what a cue
   breaks, the page does not play one that breaks a rule, and a test holds every merged skin's cues to
   them. A project is not ready while its skin names a cue it does not hold, or voices an event its puzzle
   does not report.
9. **A round goes on while its skin or its words change.** The page dealt a new round whenever the project
   was opened again, which every edit does. It now deals one only when the document, the parts file, the
   seed or the stage changes, so a piece is redrawn and a cue revoiced on the round being played.

## Consequences

- Every project can be drawn and voiced in the studio. Swap and Cooling stay silent until someone voices
  them: this record adds no cue to any folder, so the puzzles moving into folders are not touched.
- The game does not play a skin's cues yet. Cooling aboard ship is as silent as it was; the game's host
  plays them when it mounts a board through the SDK.
- The chat's agent on a project's page is still to come (ADR 0102 decision 7).
- `step` and `size` are all a cue can read. A cue that should follow a gauge or a streak needs the event to
  carry it, which is a later change to what the page passes, not to any skin.
