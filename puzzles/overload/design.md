# Overload

Status: a project, valid and not ready. A prototype (ADR 0036) whose rules moved into this folder in ADR 0112,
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
- **A chain** bursts every capacitor it spent at once, ringed in amber, and the fresh ones swell in behind them.
  Points rise from the chain. A chain long enough to build the streak is called out (`callout.chain`), and one of
  ten bursts or more by its own name (`callout.overload`).
- The round runs on with the clock: a tap is never held back for the board to catch up.

Not here yet, and in the prototype's board: the chain playing wave by wave, the tap that is coming back filling
as it comes, and the idle hint's plus on a capacitor worth charging. A chain is one event, so its waves are not
in what the board is told.
