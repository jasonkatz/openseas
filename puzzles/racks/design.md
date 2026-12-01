# Racks

Status: a project. A prototype (ADR 0036) whose rules moved into this folder in ADR 0123,
held move for move to the example they moved from. In the studio at `/projects/racks`. The prototype's own
page, engine and board are still at `/play/racks` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/racks.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the yard, on the puzzle engine. Every number is a setting in `puzzle.json`. Two things
are added to what the example has, and neither changes a round.

- What a crate holds is the rules' own, so a crate that is hung says its cells: a `packed` event for each, the
  lowest first, with its place in the crate and its kind (ADR 0114).
- The folder lists its moves and hints at one: a shift that ships, else the longest run that lands on its own
  kind, else a run onto an empty rack, else the call.

## Input and feedback

Its board file draws it (`board.ts`): the stock grid and one part of its own, the yard.

- **Cells** are drawn by the SDK from the skin. Each kind is a vessel of its own outline, so a kind is told
  from every other by its silhouette alone.
- **A rack** is a column with its walls drawn, and a dot in each empty slot.
- **The crate** hangs over its rack in a zone of one spot, which moves with it: its cells small, the lowest at
  the foot, over the moves left before it lands. Dim shapes in the rack show where its cells will sit. A rack
  with no room for it is ringed in red and dashed, and the count turns red. The board reads that from the
  cells that stand on the rack, as a player does.
- **A shift** is a tap on a rack, which rings it in amber, and a tap on another, or one drag from rack to rack.
  A tap on the rack that is lifted puts its top back.
- **A call** is a tap on the crate.
- By the keys: left and right move the cursor. Space or Enter lifts from the rack under it and sets down on
  another. Escape puts the cells back. The up arrow past the racks' top calls the crate.
- **A shipment** rings its rack in amber and is called out (`callout.ship`), and from the second in a row as a
  chain, bigger each time (`callout.chain`). **A smashed rack** is ringed in red and called out (`callout.smashed`).

Not here yet, and in the prototype's board: the strip that says what the crate will do and what the chain
would pay, the lifted cells shown raised, and a mark for the hint. A hint names racks and no places, so the
studio's hint has nothing to ring.

## Tiers

Set between the three generic bots (ADR 0144), over 6 seeds at the defaults: Steady 138, Sharp 280,
Masterful 330, Legendary 610. The bots' mean scores were 0 at random, 275 taking the best move in
sight and 333 planning ahead, and the best round any of them played scored 550. The bots see every move
at once, so these may sit above what a person reaches. `pnpm --filter @openseas/bots starts racks` plays
them again.
