# Tractor

Status: a project. A prototype (ADR 0036, ADR 0078) whose rules moved into this folder in
ADR 0115, held swap for swap to the example they moved from. In the studio at `/projects/tractor`. The
prototype's own page, engine and board are still at `/play/tractor` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/tractor.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the hold, on the puzzle engine. Every number is a setting in `puzzle.json`. Loot and
beacons are families counted by `kinds`, which the example left unsaid.

## Input and feedback

Its board file draws it (`board.ts`): the stock grid and two parts of its own.

- **Loot** is eight shapes, one a kind: a coin, an ingot, a gem, a chalice, a crown, an idol, a flask and a
  scroll. **A beacon** is its kind's shape with its mark cut through it, a plus for a cross and an X for a
  saltire. **A cache** is the one wide box, its seam and lock cut out. Each reads apart without colour.
- **The hatch** is an amber bar along the top edge.
- **A swap** is made a pair at a time. A mouse over a piece shows it and the one under it, and rings what
  swapping them would beam aboard; a click swaps. A finger taps a piece and then the one over or under it, or
  drags one up or down. By the keys: arrows move the cursor, and Space or Enter swaps the piece with the one below.
- **A wave** rings what it beams aboard in amber, with its points rising. A later wave of one swap is called out
  (`callout.wave`), bigger each time. **A beacon firing** washes its lines, and a sweep is called out
  (`callout.sweep`).
- **The rise** gathers speed, and new loot drifts in from under the field.
- **A cache at the top** is ringed in cream as it is hauled, and the haul is called out (`callout.haul`).
- **A field with no swap left** is dealt again in place and says so (`callout.scrambled`).
- The host's hint is a pair, breathing.

Not here yet, and in the prototype's board: the count of caches out, the swaps to the next beacon, a preview's
points, and a long run's own callout. The first two are the hold's own state, so they are not in what the board
is told.

## Tiers

Set between the three generic bots (ADR 0144), over 6 seeds at the defaults: Steady 6380, Sharp 12330,
Masterful 15920, Legendary 20900. The bots' mean scores were 435 at random, 12329 taking the best move in
sight and 15918 planning ahead, and the best round any of them played scored 18996. The bots see every move
at once, so these may sit above what a person reaches. `pnpm --filter @openseas/bots starts tractor` plays
them again.
