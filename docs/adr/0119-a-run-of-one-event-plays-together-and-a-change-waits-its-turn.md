# 0119. A run of one event plays together, and a change waits its turn

Status: Accepted. Builds on ADR 0110, ADR 0112 and ADR 0114.

## Context

The owner played Overload on its board file and found two things wrong.

Its opening bank came in a capacitor after a capacitor until the second a move may hold the board ran out, and
the rest snapped in. The rules deal the bank as one `fresh` event a cell, and the SDK played each event after
the one before unless they shared a cascade step.

And a chain burst all at once. A chain is one event, and a part could give its changes a length and no order.

The owner also found the studio stuck for seconds on a phone after going back from a puzzle to the list. The
list opened every project again each time it was shown, which replays their rounds, and painted every picture
again.

## Decision

1. **A run of one event in an entry plays together.** Events of one id that follow one another in a move's
   entry, outside any cascade step, are one beat, as the events of one step are. A board dealt a cell at a time
   comes in as one. This is the SDK's, so it holds for every board, and `playback.together` gives the run.
   Ticks are as they were: what one tick set off plays together.
2. **A change may wait its turn.** `playback.changes({ after })` holds each change back by the place it happens
   at, in milliseconds. The lengths are still the skin's.
3. **A chain says its order.** Overload's `chain` and `short` events gain `order`, every capacitor that burst
   in the order it went, wave after wave (ADR 0114). Its board bursts them one at a time, a `spark` apart, and
   closer in a long chain so that none outlasts the skin's `chain` length. The fresh capacitors swell in
   together behind it. No round changes, and the document is version 0.2.
4. **The studio's list keeps what it has opened.** A project opened from the same files is not opened again,
   and its picture is painted once. The first opening takes a breath between two projects, so the page answers
   touches meanwhile.

## Consequences

- A board that played a run of one event one after another on purpose would now play it at once. None did.
  Freefall's landings of one drop now shrink into their berths together.
- A neighbour's new charge still shows as the chain starts, not as the burst beside it goes: a change of a
  piece is made at once.
- The board SDK's reference gains `after`, and its declarations are cut again (ADR 0116).
