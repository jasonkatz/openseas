# 0167. A pin stands on its move, and a snippet is kept until the playhead leaves it

Status: Accepted. From the owner's review of the timeline on 9 December: "pins should go on a move,
not between moves", and a snippet must not change when playback is paused on its last move. Drawn on
the studio's design canvas, artboard "Board: reviewing, with branches, pins and a snippet". Refines
decision 12 of ADR 0147 and the snippet of ADR 0148; neither is withdrawn.

## Context

A pin has always been kept as a count of moves played, so the pin at 3 is the board as move 3 left it.
The track drew it on the line between move 3 and move 4, and drew the snippet under the moves after
it. Played on repeat, the snippet began on the board of move 3, which read as the move before the pin.
A playhead on a pinned move was always given the snippet that starts there. So playback paused on a
snippet's last move showed the next snippet, and Play then repeated that one.

## Decision

1. **A pin stands on its move.** On a still take it is drawn over the middle of the cell of the move
   it is kept at. Where that move also carries the mark of a take diverging or breaking, the pin stands
   over the mark. A ticking take's pin stands at its time, as before.
2. **A snippet runs from one pinned move to the next, both in it.** It is drawn under both pinned
   moves and what is between them, which is what is seen when it repeats: the board of the first pinned
   move, then each move to the last. The deal and the take's end stand in where there is no pin on a
   side, as before.
3. **A snippet is kept until the playhead leaves it.** A pinned move ends one snippet and starts the
   next. A playhead that comes to it from inside a snippet, played, stepped or pressed, is still in that
   snippet, and Play there repeats it from its first pinned move. A playhead that comes to it from
   anywhere else is in the snippet it starts.
4. **A pin set after another ends the snippet that one starts.** Pinning a first move and then a later
   one makes those two moves the snippet, with the playhead on its last move.
5. **A snippet the pins no longer make is not kept:** a pin set inside it, or one of its own removed.

## Consequences

- To repeat the snippet after a pinned move the playhead is already resting on, the playhead is put
  on any move past it.
- `snippetAt` still reads a playhead alone. `snippetHeld` reads it with the snippet it was in, and the
  timeline holds that snippet whether or not it is on repeat.
- What a pin is kept as does not change, so no kept take or scenario moves.
