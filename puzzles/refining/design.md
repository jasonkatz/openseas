# Refining

Status: a project, at 2.0 (ADR 0171). In the studio at `/projects/refining`. A successor, not one of the
game's own new designs: it follows the original's Distilling, keeps that puzzle's mechanics and gives
everything a player sees and hears its own form. Where it departs is in `docs/DESIGN.md` section 6.

The prototype it grew from (ADR 0080) is still at `/play/refining`, with its own engine, board and guide:
a 120 second round on a tower that drains sideways. Its design file is `docs/prototypes/refining.md`.
This folder no longer follows it.

## Role

A prototype still: dealt only in the studio. It is a crafting puzzle, and `docs/DESIGN.md` lists all
crafting as later. The role it could take is a batch at a refinery: a round fills one tank, and the tier
says how good the tank is.

## The puzzle

A refinery's tower holds three fractions and is sorted before the outlet draws it off. The tower is eight
columns of six, always full, and packed as a honeycomb: every other column stands half a piece low, so a
piece touches two in the column to its left and two in the column to its right. Those four are its
partners: a swap is diagonal only. It drains sideways, as the original's does (1.0 stood it on end for a
phone, and the owner turned it back).

- **Three fractions in a cycle.** Vapour (a drop), oil (a disc) and tar (a block). A pair on a diagonal
  may trade when its upper piece is vapour over tar, tar over oil, or oil over vapour. So each fraction
  rises past one partner and sinks past another, to the left or the right as the player likes:

  | Fraction | Rises past | Sinks past |
  |---|---|---|
  | Vapour | Oil | Tar |
  | Oil | Tar | Vapour |
  | Tar | Vapour | Oil |

  The pair a swap leaves is the wrong way round, so no swap is undone straight away.
- **The clock draws the outlet.** Every ten seconds (`pulseTicks`) the outlet, the rightmost column,
  leaves. Every column moves a place to the right, keeping its height, and a fresh column of feed comes
  in on the left. The player may draw early, and the clock starts again from there.
- **Up or down by weight.** A column with more tar than vapour and smoke sinks to the sump. Any other
  rises to the tank. Oil and catalysts weigh nothing.
- **A column that sinks pays nothing and fills nothing.** With no vapour in it, it is a **dump**: the
  way to be rid of tar and oil. With vapour in it, it is a **spill**, and every second vapour spilled
  (`smokeEvery`) comes back as smoke.
- **A column that rises is paid a piece at a time:** 10 a vapour, 2 an oil, 30 a catalyst, and 20 off a
  tar and 30 off a smoke. It is **clear** (vapour and catalysts only), **smooth** (no tar or smoke,
  more vapour than oil), **plain** (no tar or smoke, but not smooth) or **foul** (tar or smoke in it).
  A smooth column adds 20.
- **The clear run.** The k-th clear column in a run adds 40 × k, k capped at `runCap`. Only a column
  that rises and is not clear ends the run: a dump or a spill leaves it alone.
- **The tank is the round.** It holds eight rising columns (`tankHolds`), and the round ends when it is
  full. Nothing is paid for speed. A clock of five minutes stands behind it, so a round that only dumps
  still ends.
- **A tank filled clear plays on.** If all eight are clear, the round goes on: every clear column
  after that is paid at the cap, and the first draw that is not a clear column ends it.
- **Smoke** stands in place of the top vapour in the column nearest the outlet that holds any. It
  weighs and swaps as vapour and fouls a rising column.
- **Catalysts.** A piece of feed is a catalyst 30 times in a thousand. It never moves and swaps with
  nothing. A column with one needs a vapour fewer to be clear. One that sinks costs 10.
- **The opening.** The outlet opens on a column of tar, so the first draw is a dump, and the first
  column that can be graded has a whole count to be sorted in.

The compound move the puzzle pays most for: **a tank of clear columns in one run**, the feed sorted
into vapour for the tank and tar and oil for the sump, column after column, with the junk columns each
kept a tar so they sink.

## Luck and skill

- **Luck:** the opening tower, the fresh feed and where catalysts fall, each on a stream of its own.
  A column is seen for eight draws before it is the outlet.
- **First skill:** reading the links. A line joins every pair that may trade, and the outlet's frame
  and the lamp say how its column would go and what it would pay.
- **Second skill:** routes. Vapour rises only past oil and sinks only past tar, so a column is
  fixed with a short chain: a swap to line a piece up, then the swap across.
- **Third skill:** dumps. A column of oil alone rises, plain, and ends the run. A junk column needs a tar in
  it to sink, and no vapour, or it spills.
- **Fourth skill:** working the tower, not the outlet. Columns further left have longer, and vapour gathered
  there comes across already sorted.
- **Fifth skill:** the run. Every column in the tank clear, so the tank stays open.

Bait: drawing early on a column that merely rises. It fills the tank sooner, and the tank is all there is.

## Rules in code

`parts.ts`: one part, the tower, on the puzzle engine, on a ticking tempo of a tenth of a second. Every
number is a setting in `puzzle.json`. A draw reports two events: the grade, with the outlet leaving and
every column moving right, and then `refill`, the fresh feed arriving. The feed is luck, and a preview stops
where luck comes in, so a board asking what a draw would do is told the grade and its points.

The tank is a task, `fill`, and the round's first ending is a stock that counts it (ADR 0171). A rising
column finishes the task and the fresh feed opens the next. The last column of a tank filled clear leaves the
task open, and that is the whole of playing on. The rules' hint is the swap that sorts the tower most.

## Input and feedback

Its board file draws it (`board.ts`): one part of its own, the tower. A ticking round never holds the
board, so a touch is always taken.

- **A drag carries its piece.** Each time the press comes onto a piece it may trade with, the two swap
  and the drag goes on from there, so one drag takes a piece several steps. The piece in hand is drawn
  larger with an amber ring, its links are amber, and a disc lies under each piece it may trade with.
  A step the rules would refuse leans the piece that way and back, and it stays. A draw while the press
  is down lets the piece go: its column has moved.
- **A swap** is also a tap on a piece, which picks it and lights where it may go, and then on the other.
  The two slide past each other in a tenth of a second, eased.
- **A draw** by hand is a tap on the lamp.
- By the keys: arrows move the cursor. Space or Enter swaps the piece under it with the one up and to
  its right, and Shift with either the one down and to its right. The right arrow past the edge draws.
- **The outlet,** the rightmost column, is framed. The frame wears how the column would go if drawn now: amber
  and washed for a clear column, cream for a smooth one, red for a foul one. A line up its outer side fills as
  the clock comes round, and throbs over the last fifth.
- **The lamp** is a ring that fills with the clock round an arrow: up for a column that rises, filled
  when clear and struck when foul, and down for one that sinks, struck when it would spill. Beside it
  is what the column would pay.
- **The tank** is a line of eight places under the tower, each signed by how its column went: a filled
  triangle for a clear column, a ring for a smooth one, a bar for a plain one, a cross for a foul one.
  Beside it is the run, once it is two or more, and the clear columns drawn past a full tank.
- **A column drawn** lifts and fades when it rises and drops when it sinks, the tower moves right and the
  feed slides in, in a quarter of a second. The column is washed in its tone and called out: Clear, Smooth,
  Foul, Spilled, Dumped. Smoke is ringed in red where it comes back, and called out.
- **The beat,** one amber pulse of the board, is kept for a clear run of three or more, stronger the
  longer the run.
- **Sounds:** a swap, each grade, smoke and the round's end each have a cue in the skin.

Not here yet: a stage ladder (the puzzle has one layer and says so), and a host readout of the tank in
place of the clock's.

## Tiers

The bots below played the tower on end, six wide and nine tall: the same puzzle turned a quarter, with one
column more than it has now.

Set by hand from three bots of this puzzle's own, since the three generic bots (ADR 0144) do not come
apart on it: a swap scores nothing now, so the best move in sight is no better than a random one, and
`starts` sets none (careless 156, one move 145, rollout 167 over 12 seeds, before tar cost 20).

| Bot | Mean score | Clear columns |
|---|---|---|
| idle: the clock's draws and nothing else | 107 | 0.1 |
| careless: any move at random, draws included | 81 | 0.2 |
| sorter: the swap that sorts the tower most, twice a second | 279 | 1.3 |
| two ahead: the first of the two swaps that sort it most, drawing early on a clear column or a dump | about 490 at tar 15 | 3.3 |

Steady starts at 190, halfway from idle to the sorter. Sharp at 280, the sorter. Masterful at 450, two
ahead. Legendary at 1,000, which takes a run of six or so: a tank of eight clear columns in one run pays
1,920. Idle and careless play land Green, a tier below plain sorting, as rule 17 of the `puzzles` skill
asks. Tar was moved from 15 to 20 a piece so that leaving the tower alone stays there.

Open for play: whether a person sorts a column of six clear in the eighty seconds it takes to come across,
whether ten seconds a draw is the right wait when nothing is paid for speed, and how often a tank is
filled clear.

## The bar

- **Broken, rule 12:** a round is its tank, not its clock (ADR 0171). The clock is only behind it.
- **Broken, rule 17:** the starts are not from the generic bots, for the reason above.
- **Broken, rule 26:** no ladder yet.
- **Open, rule 14:** clear columns and their run are about half of a planner's score and nearly all of a
  perfect one's. That is the original's shape; the piece values are what keep a middling round from
  being worth nothing.
