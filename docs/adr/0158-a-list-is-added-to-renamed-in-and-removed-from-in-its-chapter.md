# 0158. A list is added to, renamed in and removed from in its chapter

Status: Accepted. Follows the studio's design canvas, whose Components page "Adding, removing and
renaming a declaration" the owner agreed on 9 December. Decisions 8 to 10 were made while building and
are the owner's to review. The second part of ADR 0146 decision 3, for Round and Board. Supersedes ADR
0157 where its consequences list what is still read only in Round and Board, signals apart, and ADR 0156
where it says an invalid project opens only Code. Builds on ADR 0145, ADR 0146, ADR 0156 and ADR 0157.

## Context

ADR 0157 changed what a declaration fixes by itself and left alone anything with an id. A move, an
event, an ending, a terrain and a piece each have one, and the document, the skin, the words, the kept
rounds and the two files of code may all name it. ADR 0146 decided the page says what refers to a thing
before it goes, and that a declaration may be added before the rules use it.

## Decision

1. **A declaration is added at the foot of its list by its id.** The button names what it adds. Pressed,
   it is one field: Enter adds an id no other of the list has, Escape drops it, and an id that is taken
   or is no id is refused in words. A new move is made by a tap and carries nothing, a new event carries
   nothing, a new ending is a budget that reads the first whole setting, a new terrain and a new piece
   have no states. A list with nothing declared still offers its add.
2. **An id is renamed by typing over it.** The rename follows every place that names the thing exactly:
   the document, its layers, the skin's keys, the words and the logs of the kept rounds and scenarios.
   Each file it changes is one edit.
3. **A rename does not rewrite code, and goes through.** The row says what the thing was, and lists the
   lines of the two files of code that still say the old id, each a link to its file.
4. **A remove is refused while anything names the thing.** The button is never greyed out: pressed, the
   row says the thing stays and lists what names it, each a link to where. A layer that only lists the
   thing does not hold it: the remove takes it out of the layer too. The one move a puzzle has stays.
5. **A remove that goes through is at once, with no question.** The foot of the list says what was
   removed and puts it back, where it stood and into the layers that brought it.
6. **The lists a declaration holds are changed the same way:** a move's and an event's fields, each a
   name and a type, a terrain's and a piece's states, the first the one it starts in. What an event does
   on the board and its two marks are switches, each its glyph. The line that says what a move or an
   event is is typed in place.
7. **The setting an ending reads is picked from the document's whole settings.** With none, an ending
   cannot be added, and the list says so.
8. **A field that is read stays.** A field a payout counts by, a multiplier is indexed by, or the moment
   or the streak reads is not removed, and the points a payout pays stay points. A field renamed is
   renamed where it is read.
9. **Round and Board open on an invalid project while its document is still a puzzle document.** A
   rename the parts have not followed makes the project invalid, and these two chapters are where it is
   seen and put back. The other chapters stay closed, as before.
10. **What was renamed or removed is remembered while the chapter is open.** What a thing was called, and
    what was removed, are the page's to forget when the chapter is closed. The working copy is the
    record.

## Consequences

- The page can leave a project invalid: a move renamed that a part works, a field retyped that a payout
  counts. Checks says what is wrong, and the chapter that made the change stays open to undo it.
- A new declaration is in no layer. The ladder's layers are changed in Judgement, in the step after.
- A link to code opens its file, not the line.
- Still read only in Round and Board: signals, a piece's family and what it is made of, and the two
  numbers that size the board, which are settings.
- `refs.ts` is the one place that knows what names a thing, and is tested over every project.

## Alternatives considered

- **Refuse a rename while code says the old id.** The page would then ask for the code to change first,
  to an id the document does not have, which is invalid the other way round.
- **Rewrite the code.** Code stays two whole files (ADR 0146 decision 5). A quoted string is not always
  the id it looks like.
- **Ask before a remove.** A question is answered without reading. What names the thing is shown when it
  matters, and a remove that goes through is put back by one press.
- **Remove what names a thing with it.** A payout or a drawing is someone's work, and goes by its own
  remove.
