# 0174. The streak and the moment are added and removed, and a multiplier picks what it scales by

Status: Accepted. Drawn first on the design canvas, as "the streak, the moment and what a multiplier
scales by". It finishes ADR 0159 for Scoring, where these three were left read. A task's endings and
grading are not in it: the shape holds one ending and no grading, so they wait on the rules.

## Context

ADR 0159 made Scoring's lists editable in place. Three things stayed read only. What a multiplier
scales by was a chip, so a multiplier added in the studio was a percent for good. The moment was
four values with no control. The streak could be changed where a puzzle declared one, and its grace
only where the document held a number, but a puzzle with no streak could not be given one, and one
with a streak could not lose it. Each sent the author to `puzzle.json` by hand.

A puzzle has one streak or none, and one moment or none. Neither is a list, so the list's add by an
id and remove at a row's end do not fit as drawn.

## Decision

1. **What a multiplier scales by is a switch of four.** A percent, or a table with an entry for each
   of the streak, the step or a field, each the glyph the chip wore. Changing the kind keeps the
   setting the multiplier read where its type still fits, a whole number for a percent and a list
   for a table, and otherwise reads the first that does. The setting is a chip that picks among the
   settings of that type. By a field, the field is a chip that picks among the numbers every event
   the multiplier is paid on carries.
2. **A kind the document cannot hold is refused in words.** A table with no list among the
   settings, the streak where the puzzle declares none, the step where no event counts as one, a
   field where the events share no number: the press changes nothing and says what is missing and
   where it is added. The switch is never greyed out.
3. **A section a puzzle has one of or none holds one button when it has none.** Streak and The
   moment are always drawn. With none declared the section holds a button named for what it adds.
   A streak is added as the least that plays: it builds on the first event that pays, nothing
   breaks it, it counts moves and has no grace. A moment is added on the first event that carries
   a number or places, sized by that field, the biggest at one. Where the document has no such
   event the button says so and adds nothing.
4. **It is removed by a cross at the section's head.** At once, with no question, and the top bar's
   undo puts it back. The streak stays while a multiplier scales by it, and says which, each a link.
   Nothing in the document reads the moment, so it always goes; a puzzle with none is played with
   no beat.
5. **A number the document holds, or the setting that holds it, is a switch of two.** The streak's
   grace and the moment's biggest are each a number typed in place or a whole setting picked from a
   list. As a setting, its own row stands under the declaration as any setting's does. A streak
   that counts events has no misses and so shows no grace.
6. **The moment's event and size are chips that pick.** The event from the events that can size a
   moment, the size from that event's numbers and places. A new event keeps the size and the
   condition where it carries what they name, and otherwise takes its first such field and drops
   the condition.
7. **The moment's condition is a field, a comparison and a value.** A button until there is one.
   The value is a whole number, a setting or a field, typed; one that names nothing is said in red
   and the document is not changed. A condition written some other way is shown as written and may
   be dropped.

## Consequences

- Every key of a multiplier, the streak and the moment is changed in Scoring. Only a task's `ends`
  and `graded` are still fixed, each to the one value the shape admits.
- The edits are functions of the document in `docEdit.ts`, each giving back the same document where
  it would leave one the rules refuse. A unit test holds what they give to `documentProblem`.
- The streak's condition, `builds.when`, is still read as written beside the events it builds on.
- A moment removed leaves its cue and its motion in the skin, where they play nothing.
