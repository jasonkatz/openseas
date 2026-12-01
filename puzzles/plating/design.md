# Plating

Status: a project. One of the game's own puzzles, whose rules were written again on the
puzzle engine as an example and moved into this folder in ADR 0130, held plate for plate to that example. In
the studio at `/projects/plating`. The game still deals Plating from its own engine and board
(`packages/engine/src/plating/`, `boards/src/plating/`): dealing it from this folder is a promotion, with an
ADR of its own (ADR 0128).

Its role, rules, scoring, luck and skill are in `docs/puzzles/plating.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part on the puzzle engine, the hull. Every number is a setting in `puzzle.json`. Three things
are added to what the example reports:

- `offered` (`slot`, `kind`, `across`, `cells`): a plate was dealt to a slot of the tray. Its metal, the way
  its brushing runs and its five cells are the rules' to know, and the board shows them (ADR 0114). The board
  keeps no table of shapes.
- `weld` also says `across`: whether the plate was laid with its brushing across, so its mark is drawn the way
  it lies.
- The rules list moves, which the example did not: every weld that wastes nothing, a plate laid whole on open
  cells of one breach, or, where there is none, every weld the hull would take. The hint is from that list.

The folder deals four metals at most, the four the game has a mark for, where the example allowed eight.

## Input and feedback

Its board file draws it (`board.ts`): one part of its own, the hull, which paints the plates itself, since a
plate's mark lies along its brushing and is turned with it.

- **A breach** is terrain, drawn by the SDK from the skin: a wash with a line round it. **A plate** is a tile
  in its metal's colour with the metal's mark cut out of it: a slot, a window, a lozenge or a bone. The mark
  lies across when the plate is brushed across, and is turned a quarter when it is brushed down.
- **The tray** is under the hull: three plates drawn small, the one in hand framed in amber and drawn as it
  will lie, and the flip at the right end.
- **Taking up and turning.** A tap on a plate in the tray takes it up. A tap on the plate in hand turns it a
  quarter. A tap on the flip mirrors it.
- **Aiming.** The cell pointed at shows where the plate would lie with the middle of its box there: each cell
  an outline, in amber with the plate drawn faint where the rules would weld it, and dim where they would not.
  Whether a weld is taken is a rule, so the board asks with `moves.preview`.
- **Welding.** A tap on the cell aimed at welds the plate. With a mouse the pointer has already aimed. A
  finger's first tap aims and its second welds, and a plate dragged from the tray is aimed where it is let go.
- By the keys: arrows move the cursor, which aims. Space or Enter welds. Shift with Enter turns the plate. The
  down arrow past the hull's foot takes up the next plate, and the left or right arrow past its side flips it.
- **A seal** rings its breach and is called out by its rating (`callout.flawless`, bigger the longer the run,
  to `callout.gum`). **A breach that widens** is ringed in red and called out (`callout.widen`).

Not here yet, and in the game's board: a plate carried under the finger as it is dragged, the cells a weld
would waste marked before it is made, the jump to the best fit, and the count of flawless seals in a row.

## Tiers

Set between the three generic bots (ADR 0144), over 6 seeds at the defaults: Steady 1090, Sharp 1440,
Masterful 1850, Legendary 2260. The bots' mean scores were 731 at random, 1440 taking the best move in
sight and 1851 planning ahead, and the best round any of them played scored 2057. The bots see every move
at once, so these may sit above what a person reaches. `pnpm --filter @openseas/bots starts plating` plays
them again.
