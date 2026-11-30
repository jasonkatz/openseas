# 0114. Forging as a project, and a strike that says its reach

Status: Accepted. Builds on ADR 0110, ADR 0112 and ADR 0113.

## Context

Forging is the third prototype to go on the board SDK. What a player most needs to see in it is where the
press may land next. That is the anvil's own state (the spot last struck and its mark) worked through the
rules of each mark, and a board file is told only events and the pieces on the board. The prototype's board
called the engine for it. A board file may not: it holds no rules (ADR 0109).

## Decision

1. **Forging is a project, beside its prototype,** as Overload and Reactor are: `puzzles/forging/`, held to
   its example strike for strike, valid and not ready.
2. **What a board must show is said by an event.** The folder's `strike` event gains a field, `reach`, the
   live spots the press may land on next. The rules work it out once, where they already do to tell a stall.
   It pays nothing and changes no round, and the example it is held to is otherwise the same. This is the
   pattern for any puzzle whose board must show what only its rules know: a field on an event, never a second
   copy of the rule in the board file.
3. **Forging's board file is the stock grid, the stock tap and one part of its own.** `press` keeps two marks
   that last between events: an amber ring on the spot last struck and cream rings on its reach. It calls out
   a set by its family, a spark earned, a plate all set and a stall, which turns the press's ring red.
4. **A spot's drawing is its mark cut out of a plate, and its blows are counted in notches,** by the counted
   drawings of ADR 0112.

## Consequences

- The marks to come, the chain and the set in the making are not shown: each is state no event reports. Each
  gets an event's field, as the reach did, when the prototype's stack is removed.
- No change to the SDK was needed.
