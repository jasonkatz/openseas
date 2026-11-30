# 0120. Pouring as a project, and a hand as a zone that takes touches

Status: Accepted. Builds on ADR 0109, ADR 0110, ADR 0114, ADR 0117 and ADR 0118.

## Context

Pouring is the seventh prototype to go on the board SDK, and the first whose move starts off the board: a
drink is taken from a hand and set down on a square. Every gesture the SDK knew named places of the field. A
board could lay a zone out, and nothing could be touched there.

The hand is also something only the rules know. It is state, not pieces on the board, and no event said what
was dealt into it. And a board that shows where the drink in hand may go must ask the rules, since a suit is
a rule, and it could only ask from `touch`: after the rivals' turns nothing had been touched yet.

## Decision

1. **Pouring is a project, beside its prototype,** as the six before it are: `puzzles/pouring/`, held to its
   example move for move, valid and not ready.
2. **A zone takes touches, as two gestures.** A press that begins on a zone's spot and is let go there is a
   `pick`, with the zone's id and the spot. Let go on a place of the field it is a `carry`, with the place.
   Let go anywhere else it is broken off. The six gestures that name places are as they were.
3. **The keys do not reach a zone, so a board that takes a pick gives them a way of its own.** Pouring always
   has a slot in hand: Enter pours it, Shift with Enter downs it, and the down arrow past the bar's foot, a
   swipe by the keys (ADR 0113), picks the next. The test that every move is made by keys alone still holds
   it.
4. **`rest` is handed the moves.** A part may ask what a move would do while the board rests, so what it
   marks is right the moment a turn comes back, before any touch. It still makes no move there.
5. **The hand is said by an event.** The folder's rules gain `hand`: a slot as it is dealt, what it holds, the
   turns taken and the drinks downed. It pays nothing and changes no round (ADR 0114).
6. **Pouring's board paints its own pieces** (ADR 0118): a glass in its brew's colour with the brew's mark
   drawn over it in the ground's colour. Twelve drawings make the thirty-six drinks.

## Consequences

- A stock part for a piece in hand can now be written on `pick` and `carry`. It is not written yet: Pouring's
  hand is its own, and Assembly's tray is next.
- A zone still holds no piece of the scene. What stands in one is the board's to paint, from what an event
  says, until the rules can put a piece in a zone.
- A drink's drawing as a piece, `drink`, is never painted. It is in the skin because a document's piece must
  have one, and it counts by a mark as a piece with numbered states must (ADR 0112).
- The board SDK's reference gains the two gestures and `rest`'s moves, and its declarations are cut again
  (ADR 0116).
