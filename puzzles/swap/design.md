# Swap

The first project, and the smallest puzzle the engine runs: three stock parts and a default for
everything else. It is the proof of the workspace (ADR 0102), not a puzzle the game deals.

## Role

None yet. Swap has one stage and no moment. It could take any role a short solo puzzle can, once it
is deepened.

## Rules

Swap two pieces that touch side by side. A line of three or more of one kind, in a row or a column,
clears; the pieces below rise to fill the gap and new ones come in from below. A swap that clears
nothing is refused. The round ends after its moves are spent.

## Scoring

One point for each piece of a clear. There is no streak and no multiplier.

## Luck and skill

Luck: the kinds of the board dealt, and of every piece that rises in. The deal is checked to leave a
move worth making, and dealt again when no move is left.

Skill, in the order a player learns it: seeing a swap that clears; taking the swap that clears more;
setting up a second line that a rising piece will complete; working low on the board so the risen
pieces cascade.

## Tiers

Set between the three generic bots (ADR 0144), over 6 seeds at the defaults: Steady 126, Sharp 240,
Masterful 260, Legendary 330. The bots' mean scores were 7 at random, 245 taking the best move in
sight and 261 planning ahead, and the best round any of them played scored 299. The bots see every move
at once, so these may sit above what a person reaches. `pnpm --filter @openseas/bots starts swap` plays
them again.
