# 0115. Tractor as a project, and a drawing by kind and state

Status: Accepted. Builds on ADR 0110 and ADR 0112 to ADR 0114.

## Context

Tractor is the fourth prototype to go on the board SDK. Two of its pieces are a family: loot comes in
kinds, and a beacon is loot of a kind with a mark, a cross or a saltire, which is its state. A skin could
draw a piece by its kind or by its state, never by both, so a beacon could show its kind or its mark. Rule
6 needs both read without colour.

## Decision

1. **A piece of a family that has named states wears a drawing for each kind in each state,** under the
   key `<piece>-<kind>-<state>`. The painter looks that up first, then the kind's, the state's and the
   piece's own, as before. A skin is held to it: such a piece lacks a drawing until every kind its setting
   allows has one in every state, and no two share a silhouette.
2. **Tractor is a project, beside its prototype,** as the three before it are: `puzzles/tractor/`, held to
   its example swap for swap, valid and not ready. Its folder says what the example left unsaid: loot and
   beacons are families counted by `kinds`.
3. **Tractor's board file is the stock grid and two parts of its own.**
   - `hold` paints the hatch as a bar along the top edge, washes a beacon's lines as it fires, rings what
     a wave beams aboard and a cache hauled at the top, plays the rise gathering speed, and calls out a
     later wave, a sweep, a haul and a field dealt again.
   - `pairs` makes a swap a pair at a time, as Cooling's does (ADR 0110), turned upright: a mouse over a
     piece shows it and the one under it and what swapping them would beam aboard, and a click swaps; a
     finger taps a piece and its neighbour over or under, or drags up or down; Enter swaps the piece under
     the cursor with the one below.

## Consequences

- Cooling's pairs and Tractor's pairs are the same part but for the way they face. A stock part for a
  swap of a place with its neighbour, by a direction, is the next stock part worth pulling out, once a
  third puzzle wants it.
- The caches out of the most allowed and the swaps to the next beacon are not shown: each is the hold's
  own state or a setting no event reports.
