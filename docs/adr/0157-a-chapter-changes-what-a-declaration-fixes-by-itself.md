# 0157. A chapter changes what a declaration fixes by itself

Status: Accepted. Follows the studio's design canvas, whose Round and Board artboards and Components
pages draw these controls. Decisions 5 to 8 were made while building and are the owner's to review. The first part of ADR 0146 decision 3, for Round and Board. Supersedes
ADR 0156 decision 4 where it says a declaration is read only. Builds on ADR 0145, ADR 0146 and ADR 0156.

## Context

ADR 0156 drew every declaration of a document in its chapter and changed none. ADR 0146 decided each is
enumerated, added to, edited and removed from there.

Those are two kinds of change. One changes what a declaration fixes by itself: a closed choice of the
shape, a flag, a whole number the document holds. Nothing else in the project names the value, so nothing
has to follow it. The other makes, removes or renames something with an id, which the document, the skin,
the words, the kept rounds and the two files of code may all name. The second needs the page to say what
refers to a thing before it goes. The first does not, and is built here.

## Decision

1. **A closed choice is changed by pressing another of its glyphs,** a flag by its switch, and a whole
   number the document holds by typing or stepping it, never below one. Each is one edit to
   `puzzle.json`, as a number's is.
2. **In Round:** the tempo, still or ticking, and a ticking round's tick; what each ending counts, a
   budget or the clock; the log cap; the verb, one of the puzzle's own moves, each drawn with its
   gesture; a move's gesture; and the two flags of teaching.
3. **In Board:** its shape, a grid or rings; and for a grid, how many ways a cell is touched and whether
   it has a rim.
4. **A value changed from merged says what it was,** in the colour of what is changed, with the button
   that puts it back. The chapter's dot on the rail follows, as it does for a number.
5. **A round set ticking starts at a tick of 200 ms.** Set still, it keeps no tick.
6. **A shape changed keeps the two numbers that size it.** A grid's width is the rings' sectors and its
   height the rings. A grid made from rings is touched four ways and has no rim.
7. **The page says what a change asks for and does not do.** A changed log cap says it raises the major
   version. Hint turned on where the rules answer no hint says a player is offered nothing. A changed
   shape says the rules and the board file play the shape they were written for until they are changed
   in Code.
8. **The page refuses only what is not a value:** a number below one, or text that is no number, is
   marked and not written. Whether the project still plays is the project's own check, shown where it
   always is.

## Consequences

- A document may declare what its rules do not yet do, as ADR 0146 allows for a declaration added before
  the rules use it. The line under the change is what says so.
- The page does not raise a version. What is owed is said in Checks and by CI until the project sheet is
  built.
- Still read only in Round and Board: the setting an ending reads, a move's and an event's fields, what
  an event changes on the board and its marks, signals, terrain and pieces. Each either names something
  by id or is a list, and waits for adding, removing and renaming.
- Deal, Scoring and Judgement are changed in the same way in the step after.

## Alternatives considered

- **Hold every edit until the rules agree.** The page cannot know what the rules mean to do, and an
  author changes the document first as often as the code.
- **Change the two files of code with the shape.** Code stays two whole files (ADR 0146 decision 5), and
  a board file is not something the page can rewrite.
- **A select for each choice.** The glyphs are already drawn, and a press on one is the edit.
