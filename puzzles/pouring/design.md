# Pouring

Status: a project. A prototype (ADR 0036, ADR 0085) whose rules moved into this folder in
ADR 0120, held move for move to the example they moved from. In the studio at `/projects/pouring`. The
prototype's own page, engine and board are still at `/play/pouring` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/pouring.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the tavern, on the puzzle engine. Every number is a setting in `puzzle.json`. One event is
added to what the example reports. The player's hand is no piece on the board, so the rules say it (ADR 0114):
`hand`, a slot as it is dealt, with what it holds, the turns the player has taken and the drinks they have
downed. It pays nothing and changes no round.

## Input and feedback

Its board file draws it (`board.ts`): one part of its own, the bar, and no stock part. A drink is a glass and a
brew, thirty-six looks from twelve drawings, so the board paints every piece itself from the skin (ADR 0118).

- **A drink** is its glass, an outline of its own, in its brew's colour, with the brew's mark cut out of it. It
  reads by outline and mark with the colour taken away. **Ice** is a square block and **a rag** a ragged cloth.
- **The hand** is a zone under the bar, a slot for each drink held. The slot in hand is framed in amber, and
  there is always one. Under each drink is a pip for each turn it has waited, up to the most that count.
- **A tap** on a slot picks it, and a tap on a square pours the picked drink there. **A drag** from a slot to a
  square does both. **A tap on the picked slot** downs its drink, or tosses its rag.
- **A dot** marks every square the picked drink suits, and with a rag picked every drink it can wipe is circled.
  The board asks the rules for each square, and never works a suit out.
- By the keys: arrows move the cursor, Space or Enter pours, Shift with either downs the drink in hand, and the
  down arrow past the bar's foot picks the next slot.
- **The strip** holds the turns left before last call, and a pip for each drink that would put the player out
  cold, filled for each downed.
- **A square a drink has stood on** keeps a faint ring: it is no longer clean.
- **The player's pour** is ringed in amber, **a rival's** in rose with a dash. **Lines served** are washed as
  they go and called out (`callout.served`, `callout.clean`), bigger for more lines, and **out cold** is called
  out (`callout.out_cold`).

Not here yet, and in the prototype's board: the line under the bar that says what a pour or a drink would
score, the rivals' seats with their points and who is out cold, and whose ring is on each square.

## Tiers

Set between the three generic bots (ADR 0144), over 6 seeds at the defaults: Steady 480, Sharp 610,
Masterful 830, Legendary 2000. The bots' mean scores were 354 at random, 612 taking the best move in
sight and 830 planning ahead, and the best round any of them played scored 1820. The bots see every move
at once, so these may sit above what a person reaches. `pnpm --filter @openseas/bots starts pouring` plays
them again.
