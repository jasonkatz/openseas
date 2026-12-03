# 0148. The timeline stacks its tracks and marks them quietly

Status: Accepted. Decided with the owner from mock-ups. Builds on ADR 0146, whose bench holds the timeline
and the readouts, and on ADR 0147, which says what a take is and leaves how it is drawn open. The words are
in `packages/studio/CONTEXT.md`.

## Context

ADR 0147 decided that tracks are stacked, that a take holds, diverges or breaks, that a pin marks a point
and two pins a snippet, and that Accept makes what a take does now its record. Its first slice drew one
take at a time and picked among them from a menu. Drawing the rest raised questions the ADR had not
answered: how many tracks are in sight, which two pins make the snippet when a take has several, how loudly
a take says that it now pays differently, where a scenario is found, where Play's two buttons are, and what
the readouts hold while the engine reports only events.

## Decision

1. **The tracks are the list of takes.** The menu of takes is gone. Four tracks are in sight and the rest
   are scrolled to. A branch stands directly under the take it left, joined to it by an elbow at the move
   it left at, and the family with the newest take is on top. Every track is laid on one measure, so a
   branch stands under the move it left.
2. **A press on any track puts that take on the board at the move pressed.** The track of the take on the
   board carries the playhead and is the one scrubbed.
3. **A track ends with what its take scores now and the tier that is in,** so the list of rounds finished
   is gone from the bench.
4. **The snippet is the stretch between the pins around the playhead.** Nothing is selected: Loop repeats
   the stretch the playhead is in, and the deal and the take's end stand in where there is no pin on a
   side. While it plays, the snippet is held, so reaching its far pin does not move it on.
5. **A mark is a shape, and its words are read on hover.** A pin is a pin, where a take diverges is a wedge
   over a hatched stretch, where it breaks is a cross before dashed cells. No line of text states any of
   them by default.
6. **A take that holds and pays differently has no mark on its track.** A small dot at the track's end says
   so on hover, what it paid when played and what it pays now, and a press on it accepts. Accept for a take
   that diverges is a button in the timeline's bar, there only while the take on the board diverges.
7. **A take is discarded from its track.** Discarding the take on the board deals a fresh one on its seed.
8. **The readouts are two, and follow the playhead.** One reads the round as it stands there: its score
   now and when played, its moves, streak, tier, gauges, stats and open tasks. The other reads the move
   under the playhead: what the score gained, and the events the engine reported for it by step of the
   cascade, each with its points and the payouts that name it. Where the bench has no room beside the
   board they fold into one line under the tracks.
9. **The readouts say only what the engine reports.** Which part answered each stage of the loop and what
   each draw gave (ADR 0146 decision 7) wait for the engine to report them, which is its own decision.
10. **Scenarios are found in a menu in the timeline's bar,** each with the mark of how it stands, and join
    the stack as a named track only when opened. Accept on one rewrites its record in `scenarios.json`.
    Decided here and built next.
11. **Play's two buttons are a pair in the top bar,** a fresh round and from the playhead, and inside Play
    there is the puzzle and a way back. The rail's first entry, the board with no panel, is then named
    Bench. Decided here and built next.

## Consequences

- The board gives up a row's height for each track in sight, up to four.
- A retune that only moves the pay leaves every track as it was but for a dot.
- A take with three pins has three snippets and no way to repeat a stretch across a pin but to remove it.
- The readouts add nothing up: an event's points and what the score gained are both the engine's.

## Alternatives considered

- **A snippet picked by pressing one pin and then another.** It can span a pin and stays where it was set.
  It costs a selection and two presses for what is nearly always the stretch being looked at.
- **A line of words under the tracks for every state.** The owner found it loud for a take that only pays
  differently. The words are on the marks.
- **Every scenario always a track.** Four rows are crowded by three scenarios.
- **Play's choice made inside Play.** The screen would change before the owner had said which round.
