# Engines

Status: a project, valid and not ready. One of the game's own puzzles, whose rules were written again on the
puzzle engine as an example and moved into this folder in ADR 0128, held pair for pair to that example. In the
studio at `/projects/engines`. The game still deals Engines from its own engine and board
(`packages/engine/src/engines/`, `boards/src/engines/`): dealing it from this folder is a promotion, with an
ADR of its own, as Cooling's and Gunnery's were (ADR 0106, ADR 0111).

Its role, rules, scoring, luck and skill are in `docs/puzzles/engines.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: four parts on the puzzle engine: the chain, the pairs, the injectors and the flameout. Every number
is a setting in `puzzle.json`. One thing is added to what the example reports:

- `pair` (`first`, `second`): a pair was dealt, to be the first in hand or to wait behind it. Which pairs wait
  is the rules' to know, and the board shows them (ADR 0114).

The folder deals four kinds at most, the four the game has a drawing for, where the example allowed eight.

## Input and feedback

Its board file draws it (`board.ts`): the stock grid and one part of its own, the core.

- **Pellets, targets and blanks** are drawn by the SDK from the skin: a flame, a plus, a ring and a star, a
  target the same outline drawn hollow, and a blank a dot. A shelf is drawn under each injector cell a pellet
  can rest in, and a bar joins the two halves of a pair while both are in the core.
- **The strip** over the core holds the pair in hand, turned as it will land, and the pair after it.
- **Aiming.** The cell pointed at shows where the pair would rest: there if the rules would take it, else the
  nearest place under it in its column, else the nearest over it. Whether a pair may rest at a place is a rule
  (it must be reachable from the top by sliding, turning and falling), so the board asks with `moves.preview`.
  Each half is drawn there as an outline in amber.
- **Sending.** A tap on the cell aimed at sends the pair. With a mouse the pointer has already aimed, so one
  click sends. A finger's first tap aims and its second sends.
- **Turning.** A tap on the pair in the strip, or a swipe down, turns it a quarter. A swipe up turns it back.
- By the keys: arrows move the cursor, which aims. Space or Enter sends the pair. Shift with Enter turns it.
- **A firing** is ringed in amber and called out (`callout.fire`), **each step of a chain** past the first is
  called out, bigger the longer the chain (`callout.chain`), and **a flameout** is called out in full
  (`callout.flameout`).

This board is turn by turn: a pair is sent to where it will rest. The game's board lets it fall on a timer,
steered as it falls, with a hurry and a lock delay. That is presentation the board SDK has no clock for
(ADR 0109), and is not here.
