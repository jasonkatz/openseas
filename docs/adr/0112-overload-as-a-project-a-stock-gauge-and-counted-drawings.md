# 0112. Overload as a project, with a stock gauge and drawings that count

Status: Accepted. Builds on ADR 0102, ADR 0103, ADR 0109, ADR 0110 and ADR 0111.

## Context

With Cooling and Gunnery on the board SDK, the next puzzles to go on it are prototypes, chosen for what
each asks of the SDK that it does not have yet. Overload is the first: a tap as its verb, a ticking
tempo, pieces whose state is a count, and a gauge a player must see to play, the taps held.

A prototype is a whole engine with a board and a page of its own (ADR 0036). Moving one takes two
steps, as Cooling's did (ADR 0103, then ADR 0106): first the folder, then the old stack's removal.
This is the first step.

## Decision

1. **Overload is a project, beside its prototype.** `puzzles/overload/` holds its document, its one part,
   its skin, words, a witness round, a design file and a board file. Its rules are its example's on the
   puzzle engine, and `moved.test.ts` holds the folder to that example tick for tick. It is valid and not
   ready. The prototype's engine, board and page stay until a later change removes them.
2. **A drawing may show a count.** A piece's drawing in a project's skin takes `count`: a mark and a
   step. The SDK's painter draws the mark once for each one the piece's state counts, the marks a step
   apart and centred on where the mark is drawn. A piece whose state is a count needs one, and the
   projects test refuses a skin without it. The domain guide already had this shape for a skin; the mark
   here always says where it sits.
3. **`gauge(id)` is a stock part.** It shows one of the document's gauges as a row of pips in a strip of
   its own above the board, a filled pip for each it holds of as many as it could, so it reads without
   colour. It follows the gauge from what each event sets, and claims no event. It stands after the part
   that places the field.
4. **A length a part asks for holds on a tick.** A tick's changes take one tick by default (ADR 0110
   decision 6). Where a part plays an event with a length of its own, that length is kept, so a chain a
   move set off on a ticking puzzle plays at its own pace.
5. **Overload's board file is three stock parts and one of its own.** The grid, the gauge and the tap,
   and `chains`, which bursts what a chain spent, ringed in amber, swells the fresh capacitors in behind
   it, and calls out a chain that builds the streak.

## Consequences

- A chain is one event, so the board cannot play it wave by wave as the prototype's does. Reporting each
  wave as a step of a cascade is a change to the rules, for when the prototype's stack is removed.
- The tap that is coming back is not shown filling: the gauge is told a whole number.
- Reactor, Tug and Racks follow, each bringing the stock part it needs.
