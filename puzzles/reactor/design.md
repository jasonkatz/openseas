# Reactor

Status: a project. A prototype (ADR 0036) whose rules moved into this folder in ADR 0113,
held swipe for swipe to the example they moved from. In the studio at `/projects/reactor`. The prototype's own
page, engine and board are still at `/play/reactor` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/reactor.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the core, on the puzzle engine. Every number is a setting in `puzzle.json`.

## Input and feedback

Its board file draws it (`board.ts`): the stock grid set inside a wall, and one part of its own.

- **A rod** is a rounded casing with a pip cut for each grade, laid out as on a die, so each grade reads apart
  without colour. **A hot rod** is ringed in red wherever it stands.
- **The wall** is a hairline round the core. **An open port** is a cream chevron pointing out through the wall
  at the end of the lane it serves. A port a rod left through closes, and the new one opens where the rules say.
- **A swipe** anywhere on the core slides every rod. By the keys: an arrow swipes that way.
- **A discharge** rings the rod in amber as it leaves, with its points rising. **A salvo** and **a scram** are
  called out (`callout.salvo`, `callout.scram`).

Not here yet, and in the prototype's board: the rod to come and the heat lamps over the core, the pipeline bar
under it, a port's bar when its hot rod is blocked, a hot rod's burst outline, and the beat. The rod to come and
the run's window are the core's own state, so they are not in what the board is told.

## Tiers

Set between the three generic bots (ADR 0144), over 6 seeds at the defaults: Steady 610, Sharp 730,
Masterful 1010, Legendary 2410. The bots' mean scores were 487 at random, 734 taking the best move in
sight and 1007 planning ahead, and the best round any of them played scored 2188. The bots see every move
at once, so these may sit above what a person reaches. `pnpm --filter @openseas/bots starts reactor` plays
them again.
