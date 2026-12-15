# 0161. Motion is the fourth part of Skin

Status: Accepted. Follows the studio's design canvas: its artboard "Skin, on Motion". Decisions 4 to 7
were made while building and are the owner's to review. The first part of milestone 5, Skin as the canvas
draws it. Builds on ADR 0110, ADR 0136 and ADR 0156.

## Context

A skin's motion is in its file since ADR 0110: how each board change plays where it differs from the
theme's, and the lengths a board file plays its own motion by, each by a name. Nothing in the studio
changed it. It was typed in `skin.json` by hand, and a length a board file asked for and the skin did not
name played in no time, which nothing said.

## Decision

1. **Skin has four parts: Drawings, Sounds, Words and Motion.** Motion is the fourth on the switch at
   the chapter's head, with a dot of its own when it holds a change. A change to a skin's motion marks
   Motion, and no longer Drawings.
2. **Motion lists the board changes that play: travel, arrive and leave.** Each row says its ease and
   its length. One the skin leaves alone says `theme` and plays as the theme does.
3. **A picked change is timed, eased, and, for a leave, told how it leaves.** The length is typed or
   dragged on a bar that marks the theme's. The ease is a choice of four and how a piece leaves a choice
   of two, each a glyph. Any of them makes the change the skin's own, and one button leaves it to the
   theme again, which takes it out of the file.
4. **A change of state is listed and not edited.** The board makes it at once, and plays no motion for
   it, so the row says so and takes no press.
5. **A strip plays the picked change** at once or at a quarter of the speed, once or in a loop, and not
   at all with reduced motion on. It is a sketch. The board on the bench plays the skin's motion for
   real from the next move.
6. **Lengths lists every name the board file asks for and every name the skin holds.** The names asked
   for are read from the file's text. One asked for and not named says so in amber, with a button that
   gives it a time. One named and not asked for says so, and only that one can be removed. A length says
   what it was when merged.
7. **Played on lists the events that move pieces, with the changes each plays.** They are set in Round,
   which the list links to.
8. **The panel says where a length stands:** shorter or longer than the theme's, and past the host's
   ceiling, where the rest of an entry is made at once.

## Consequences

- `skinEdit` holds two more edits, a change's motion and a named length. Each leaves no empty key
  behind, so a skin put back is the file that was merged.
- A test holds every project's skin to the lengths its board file asks for, and no other.
- Not here yet, since no board plays them from the skin: the stagger, an event's marks, the rank of
  callouts and the beat's pulse (DOMAIN.md, "The skin's motion").
- Words, Drawings and Sounds are still laid out as before. They are the rest of milestone 5.

## Alternatives considered

- **Play the picked change on the bench's own board.** A change is played by an event, and the bench
  plays a move the author makes. The strip shows one change alone, and the bench is one move away.
- **Edit `change` with the others.** The file holds a time for it that no board reads.
