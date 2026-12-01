# Cutting

Status: a project. A prototype (ADR 0036) whose rules moved into this folder in ADR 0124,
held cut for cut to the example they moved from. In the studio at `/projects/cutting`. The prototype's own
page, engine and board are still at `/play/cutting` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/cutting.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the slab, on the puzzle engine. Every number is a setting in `puzzle.json`. One thing is
added to what the example reports. Which pieces lie on the table, and the number a cut names each by, are the
rules' own, so a mixed piece that comes onto the table is said: a `piece` event with its number, its top left
cell and its bottom right (ADR 0114). It changes no round.

## Input and feedback

Its board file draws it (`board.ts`): the stock grid and one part of its own, the table.

- **Ore** is drawn by the SDK from the skin: a square that fills its cell, with a cut-out no other ore has, so
  an ore is told from every other with the colour taken away.
- **A piece** on the table has a line round it. The board keeps the pieces the events name, and works none out.
- **The strip** over the slab holds a stroke for each cut the slab was given, amber while it is left, and the
  tray at its right end.
- **A cut** is made between two cells that touch in one piece: a swipe from one onto the other, or a tap on
  one, which rings it in amber, and a tap on the other. With a cell held, the cut to the cell pointed at is
  lined up in amber across the whole piece.
- **The tray** takes the slab as it stands: a tap on it.
- By the keys: arrows move the cursor. Space or Enter holds the cell under it, and again on a cell beside it
  cuts between the two. Escape lets go. Shift with Enter gives the slab up.
- **A piece that banks** is ringed in amber as it leaves, and its points rise from it. **A slab's grade** is
  called out (`callout.flawless`, `callout.clean`, `callout.rough`).

Not here yet, and in the prototype's board: what each side of a lined cut would pay, a side that would stay
shown dim, and the first cut of a best plan as the hint. The rules here give no hint.

## Tiers

Set between the three generic bots (ADR 0144), over 6 seeds at the defaults: Steady 1770, Sharp 2990,
Masterful 5000, Legendary 6730. The bots' mean scores were 545 at random, 2995 taking the best move in
sight and 4998 planning ahead, and the best round any of them played scored 6119. The bots see every move
at once, so these may sit above what a person reaches. `pnpm --filter @openseas/bots starts cutting` plays
them again.
