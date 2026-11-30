# Cooling

Status: in the game, as a project (ADR 0106). Built in M1; restyled to the brand book in M10 (ADR 0061, ADR 0062). Moved into this folder
in ADR 0103, and dealt by the game from it since ADR 0106, drawn by its own board file since ADR 0110. In the studio at `/projects/cooling`.

## The puzzle

A 6 wide by 12 tall board of pieces. Swap two horizontally adjacent pieces. Matches of
3 or more clear; the pieces below rise and new pieces enter from the bottom. Combos and
multi-clears score higher. The heat line rises as
the ship runs hot. Special pieces (equivalents of the original's crab, pufferfish, and
jellyfish, renamed) ship in v1 because they define the skill ceiling. QoL: match preview on hover
or touch-hold, a combo meter, tap-then-tap or drag-swap on touch. Its board file (`board.ts`, ADR 0110)
has the preview on hover, tap-then-tap and drag-swap; the combo meter waits on the puzzle naming its moment.

## Role

A duty station: the heat sinks. Its output vents the ship's heat each turn (DESIGN.md 3.4), as a percent of `parScore`, capped by the station's `outputCapPercent` in `star-system.json`. The board's heat line is the ship's own heat (ADR 0029).

## Luck and skill

- **Luck:** what rises from the bottom, and where the specials turn up.
- **First skill:** finding a match at once, every time, and staying out of the slow overheated rows.
- **Second skill:** long runs and two runs in one swap. A group of n scores n(n-2) and k groups multiply by k, so two threes are worth a great deal more than one after the other.
- **Third skill:** reading how the board will rise, and aiming the Spark Charge and the Magnet.
- **Fourth skill:** banking slag under the heat line and lifting it together (15 × k × k), without dropping the streak.

## Rules and scoring

Seven ordinary piece kinds (cog, valve, bolt, fuse,
crystal, coil, chip), each a pictogram with a silhouette of its own, named in `skin.json` and drawn
by its board (`docs/BRAND.md` section 3). A kind is told from every other by its
outline alone: a toothed cog in sand, a four-lobed valve wheel in teal, a hexagon bolt in sky, a
capsule fuse in rust, a cut crystal in lilac, a coil spring in moss and a chip with pins in rose.
The three specials are a four-pointed spark and a horseshoe in cream, and a lump of slag in slate.
The skin names each kind's shape and its palette colour. Specials are the Spark Charge (swap to clear a 3 by 3), the Magnet (swap with a piece to clear every piece of that kind),
and the Slag (unmatchable; it rides up with the board and comes off by itself, for a bonus,
once it is at or above the heat line). A connected cleared group of n pieces scores n(n-2); clearing k groups in
one step multiplies by k, with no cap, because a planned double is the skill; cascade step c
multiplies by `cascadePercent` (×1, ×2, ×3, and ×3 past that), so a lucky refill cascade cannot
outweigh a setup. Slag that comes off together takes the group multiplier and no cascade's: k at
once score 15 × k × k, the biggest lift on the board, earned by holding them under the line and
lifting them together. A move's points are then multiplied by the streak: each scoring move in a
row climbs `streakPercent` (10% a step from the second on, up to ×1.5); one swap
that scores nothing (`streakGrace`, a setup) keeps the streak and a second in a row breaks it. The
round runs its clock: `maxMoves` only bounds the log, so a score is points in a round's 150
seconds, the same thing the ship pays per turn. Every board the game deals plays on a ship's heat
(ADR 0029): the setting `shipHeat` is on, so swaps neither raise nor vent the heat, and the ship's
heat comes in as the signal `level`, once with the deal and once whenever a turn changes the depth.
The board reads the heat as rows and never below `heatLeastRow`, three rows: a ship never runs cold,
so even a sound, vented ship keeps the bottom three rows overheated and the slag under them waiting
to be lifted. The client logs each depth as a signal entry; the server accepts one only when it
repeats the depth it last gave that board, so the log stays the whole story and the client never
sets its own heat. With `shipHeat` off, as in the studio, the board keeps its own heat: every
`heatRiseMoves` moves raise it a row, every `heatFallPoints` points vent a row, and it never drops
below the same floor. Either way the heat is a pure function of the log, so a replay needs nothing
else. A signal is no move: it counts toward nothing and breaks no combo. All numbers live in
`puzzle.json` as settings and are tuned in playtests.

## Input and feedback

Its board file draws it (`board.ts`, ADR 0110): the stock grid and three parts of its own. Each move
plays back from the events the round reports, swap then every cascade step clearing and rising in
turn, the pieces of a rise coming up together and gathering speed.

A swap is made a pair at a time. A mouse over a piece shows the pair it would swap in amber and rings
in cream every piece the swap would clear, and a click swaps. A finger taps a piece and then the one
beside it, or drags a piece sideways. On a keyboard the arrows move the pair, and Enter or Space swaps
the piece under the cursor with the one to its right.

The rows under the heat line are the terrain `hot` (ADR 0107). The board draws them as a tint under a
line in the terrain's own colours, and the line eases to each new row without holding the board. A swap
under the line goes slowly, marked in the danger colour, and the board takes no touch until it lands.
Two, three or four lines that clear in one step are called out, by the keys `callout.double`,
`callout.triple` and `callout.quad`. Every length is in `skin.json` under `motion.lengths`. Aboard ship
the board asks for the shared cues for a swap and for a clear as each is seen.

The board does not yet nudge a piece under a dragging finger, flash a swap refused while a slow one
settles, pulse the beat or show a streak's milestones (ADR 0110).

## Rules in code

`parts.ts` in this folder, run by the puzzle engine (`packages/puzzle`). `witness.json` holds rounds
whose scores the folder's test replays.

## Tuning notes

What was changed from the original and why is in `DESIGN.md` section 6, in the rows that begin
"Cooling". New tuning is recorded here: what was tried, what the bots or testers scored, what was kept.

## Open questions for play

- None recorded yet. The tester sessions (DESIGN.md 5.2) are still to run.
