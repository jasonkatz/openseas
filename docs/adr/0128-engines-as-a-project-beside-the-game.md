# 0128. Engines as a project, beside the game's own

Status: Accepted. Builds on ADR 0098, ADR 0106, ADR 0114 and ADR 0120.

## Context

Every solo prototype is now a project. Three puzzles the game ships are not: Engines, Navigation and Plating.
Each has an example on the puzzle engine, held to the engine the game ships (ADR 0098), and no folder. Cooling
and Gunnery became projects and were promoted in one step each (ADR 0106, ADR 0111): the game deals them from
their folders. That step changes what the server replays, and is not taken here.

Engines' board in the game is a falling pair on a timer. The rules know nothing of that: a move is where the
pair came to rest. The board SDK has no clock (ADR 0109).

## Decision

1. **Engines is a project, beside the game's own engine and board.** `puzzles/engines/` holds its rules, moved
   from the example and held to it pair for pair. The game goes on dealing Engines from `packages/engine` and
   `boards/src/engines`. Dealing it from the folder is a promotion, and gets an ADR of its own.
2. **The rules say which pairs wait,** as a `pair` event for each pair dealt (ADR 0114).
3. **The board sends a pair to where it will rest.** The cell pointed at is aimed at, the board asks the rules
   whether the pair may rest there (ADR 0120), and a tap sends it. A preview stops at the first event that
   brings a piece in, and a landing is one, so the board is told only that the move is legal, and reads the
   pair's two cells from the move itself.
4. **The keys test may turn what is in hand first:** Shift with Enter up to three times, then Enter on the
   move's place.
5. **The folder deals four kinds at most,** the four the game draws.

## Consequences

- The folder is valid and not ready: it names no tiers and no moment, as its example names none.
- The fall timer, the hurry and the lock delay are not on the folder's board. Whether the SDK should give a
  board a clock for presentation is a question for the promotion.
