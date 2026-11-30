# Forging

Status: a project. A prototype (ADR 0036, ADR 0083) whose rules moved into this folder in
ADR 0114, held strike for strike to the example they moved from. In the studio at `/projects/forging`. The
prototype's own page, engine and board are still at `/play/forging` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/forging.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the anvil, on the puzzle engine. Every number is a setting in `puzzle.json`. One thing is
added to what the example reports: a strike says where the press may land next (`reach`), so a board shows it
without working the rules out again. It changes no round.

## Input and feedback

Its board file draws it (`board.ts`): the stock grid, the stock tap and one part of its own.

- **A spot** is a rounded plate with its mark cut out of it, each mark a shape of its own, so the nine read apart
  without colour. **The blows it still takes** are notches cut along its foot, one for each. A set spot is gone
  from the plate.
- **The press** stands on the spot last struck, ringed in amber. **Where it may land next** is ringed in cream.
  Before the first strike nothing is ringed: it lands anywhere.
- **A tap** on a spot strikes it. By the keys: arrows move the cursor, and Space or Enter strikes.
- **A strike's points** rise from the spot. **A set** is called out by its family (`callout.count`,
  `callout.span`), bigger the further into a weave it is, **a spark** as it is earned (`callout.spark`), and
  **a plate all set** (`callout.plate`).
- **A stall** turns the press's ring red and is called out (`callout.stall`).

Not here yet, and in the prototype's board: the strip of the three marks to come, the chain and the set in the
making shown as they build, and a spot's glow by its heat. The marks to come are the deal's own stream and the
chain and the set are the anvil's state, so they are not in what the board is told.

## Tiers

Set between the three generic bots (ADR 0144), over 6 seeds at the defaults: Steady 2220, Sharp 2530,
Masterful 3970, Legendary 5140. The bots' mean scores were 1903 at random, 2528 taking the best move in
sight and 3973 planning ahead, and the best round any of them played scored 4675. The bots see every move
at once, so these may sit above what a person reaches. `pnpm --filter @openseas/bots starts forging` plays
them again.
