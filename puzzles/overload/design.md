# Overload

Status: a project. A prototype (ADR 0036) whose rules moved into this folder in ADR 0112,
held tick for tick to the example they moved from. In the studio at `/projects/overload`. The prototype's own
page, engine and board are still at `/play/overload` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/overload.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the bank, on the puzzle engine, ticking a tenth of a second at a time. Every number is a
setting in `puzzle.json`.

## Input and feedback

Its board file draws it (`board.ts`): the stock grid, the stock gauge, the stock tap and one part of its own.

- **A capacitor** is a disc with a hole cut for each charge it holds, none to three in a row. **A booster** is a
  disc with four lugs, so the two read apart without colour, and shows its charge the same way.
- **The taps held** are a row of pips above the bank: a filled pip for each held, a hollow one for each spent.
- **A tap** on a capacitor charges it. By the keys: arrows move the cursor, and Space or Enter taps.
- **A chain** goes off one burst at a time, in the order its capacitors burst (the chain's `order`), each ringed
  in amber as it goes. Bursts are a `spark` apart, and closer in a long chain, so no chain takes longer than the
  skin's `chain` length. The fresh capacitors swell in together behind it. Points rise from the chain. A chain
  long enough to build the streak is called out (`callout.chain`), and one of ten bursts or more by its own name
  (`callout.overload`).
- **The opening bank** comes in as one, not a capacitor after a capacitor.
- The round runs on with the clock: a tap is never held back for the board to catch up.

Not here yet, and in the prototype's board: the dot of charge that runs from a burst to each neighbour, the tap
that is coming back filling as it comes, and the idle hint's plus on a capacitor worth charging. A neighbour's
new charge shows as the chain starts, not as the burst beside it goes.

## Tiers

Set between the three generic bots (ADR 0144), over 6 seeds at the defaults: Steady 920, Sharp 1840,
Masterful 2030, Legendary 4140. The bots' mean scores were 3 at random, 1837 taking the best move in
sight and 2034 planning ahead, and the best round any of them played scored 3767. The bots see every move
at once, so these may sit above what a person reaches. `pnpm --filter @openseas/bots starts overload` plays
them again.
