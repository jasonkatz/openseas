# 0166. The chapters edit the five lists the shape admits

Status: Accepted. Follows the studio's design canvas: its artboards "Round, scrolled to Controls and
Signals", "Board, scrolled to Terrain and Zones" and "Deal, scrolled to Bounds and Relations", which
the owner decided on 8 December. Decisions 5 to 8 were made while building and are the owner's to
review. The second part of milestone 6. Builds on ADR 0158, ADR 0159 and ADR 0165.

## Context

The chapters drew zones, relations, bounds and controls as headings with nothing under them, and
signals in as lines that could not be changed, because the shape held each list empty. ADR 0165 gave
them shapes. The canvas draws a control for each.

## Decision

1. **Relations, in Deal.** A relation is the setting it holds for, its kind as one of four glyphs, and
   what it is held against: a second setting, or the board. Under it, what it holds between is drawn
   from only the values it names: two bars, a count of the board's cells, or a list's entries as steps.
   One line says what it keeps. A relation the working copy breaks says why in red, and the project is
   invalid, as a round on those settings would be refused. A kind the puzzle's settings cannot hold is
   not offered.
2. **Bounds, in Deal.** A bound is a setting and the draw it caps, each picked from the project's own.
   A draw a bound caps is held by it, and a rename of the draw follows.
3. **Controls, in Round.** A control is added by its id as a switch, with the first letter no control
   has. Its move is picked from the moves that carry no place. Its letter is typed, and one the shared
   scheme keeps or another control has is refused in words. A rename of a move follows, and of the
   control its text `control.<id>`.
4. **Zones, in Board.** A zone holds a number of pieces, drawn as spots. What a player does with it,
   whose it is and who sees it are glyphs. Who may see it is narrowed by whose it is.
5. **Signals, in Round, are two lists under one heading, In and Out.** Each signal is added, renamed
   and removed as any declaration is, and what it carries and when it flows are glyphs. A number's
   least and most are typed, and a flag has neither. A signal in was read only before.
6. **A zone, a control and a signal are kinds like any other,** so each is added at its list's foot,
   renamed by typing over its id, held while something names it, and put back. A relation and a bound
   have no id and are rows by their place.
7. **The four lists the engine does not run say so,** in one line under the section: zones, bounds,
   controls and signals out.
8. **Not here, which the canvas draws:** a control that calls a task early or gives one up, which a
   task's own keys would say and the shape does not hold; a zone's line of description, which the guide
   does not have; the bench's column to send a signal in or read one out; a bound's own number under
   it, which stands once under its draw; and the line on a setting that links to its relation.

## Consequences

- Every list of the document has a control. Nothing of the shape is drawn as an empty heading unless
  the project leaves it empty.
- A document saved from the studio may now hold what the engine does not run.

## Alternatives considered

- **Edit them as JSON in Code.** The document is not a file the studio's Code chapter opens, and the
  owner asked for a control for each.
- **Hide the four the engine does not run.** The canvas draws them, and the guide says a puzzle
  declares them.
