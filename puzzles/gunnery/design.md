# Gunnery

Status: in the game, as a project (ADR 0111). Built in M2, redesigned over several playtests under 3.2; restyled to the brand book in M10 (ADR 0061, ADR 0062). Moved into this folder, dealt by the game from it and drawn by its own board file, in ADR 0111. In the studio at `/projects/gunnery`.

## The puzzle

Route cells, sabots and slugs through a column board into turrets in the
right order to load them. Correct loads feed turret readiness. QoL: per-turret load-order
indicator, highlight of which drop completes a load. Flagged for possible redesign after
playtesting.

## Role

A duty station: the turrets. Its output loads the ship's turrets each turn (DESIGN.md 3.4), as a percent of `parScore`, capped by `outputCapPercent`; in a space battle the captain fires what the gunner loaded (ADR 0021).

## Luck and skill

- **Luck:** which deck the seed picks, and the order within each shuffled bag. The bag bounds it: every seven pieces hold the same seven.
- **First skill:** filling one turret, again and again, without a jam.
- **Second skill:** guarding the streak, and opening a second turret for the pieces the first cannot take.
- **Third skill:** running all four turrets and firing them in turn for broadsides.
- **Fourth skill:** wasting nothing: a loop that holds the piece with no home yet, and a full streak when the feeder quickens.

## Rules and scoring

A 9 wide by 15 tall deck (tall, to fill a phone held upright), one of the hand-drawn maps in the
`decks` setting, picked by the seed at the start of each round. Each map has its own crates, hatches
and turret rows. The maps were found by searching for layouts fit to play (with no arrows every piece
leaves by a hatch, the stream from the feeder leaves without running into a turret, and every turret
is reachable from the feeder with at most three arrows), then picked by hand for variety. The game's
own engine refused a map that broke those; the folder's rules do not check them, so a map added to
`decks` is checked by hand. A feeder in the top rail drops one piece at a time onto the deck, heading
down the middle until crates turn it; whatever is not steered rolls out through a hatch within a few
seconds. The feeder draws from a shuffled bag (`bag`: two cells, two sabots, two slugs, one coolant),
holds back while `maxOnDeck` pieces are out or a piece stands under it, and quickens from one drop
every `dropEvery` ticks to every `dropEveryLeast` over the round. Four turrets sit in the side rails,
two a side; each takes a route of one to three arrows from the stream. Pieces roll a cell per tick
until something turns them: an arrow under a piece turns it to follow it; a wall turns it right, else
left, else back. Pieces roll together: one behind a stopped piece waits, two after the same cell let
the older go, and two meeting head on both turn back. The gunner lays as many arrows as they like,
one per deck tile; a loop has to be built out of them, and a new deck every round means building it
anew. A turret takes a cell, then a sabot, then a slug; a full one fires itself `fireAfter` ticks
later (the captain's job from M4) and comes back clear, turning pieces away until then. A wrong piece
jams a turret and loses its load; a jammed turret turns away everything but coolant, which cleans it;
coolant in a clear turret splashes harmlessly. A cell and a sabot score `stepPoints`, a full load
`loadPoints`, and the streak (full loads in a row without a jam) multiplies them by `streakPercent`.
Once every turret has fired since the last broadside, the ship fires a broadside worth
`broadsidePoints`, so feeding one handy turret all round leaves the biggest points on the table.
The round runs on a ticking tempo of 200 ms (ADR 0111): every move carries its time, the host logs
time passing now and then so loads in flight count, and the server refuses a time ahead of its own
clock. The round ends on the clock (`roundSeconds`) or `maxMoves`.

The feeder quickening breaks the bar's rule 10 (no ramp). It came over from the game's own engine
unchanged, held to it round for round, and is the owner's call.

## Input and feedback

Its board file draws it (`board.ts`, ADR 0111): the stock grid and two parts of its own, from its skin
(`skin.json`). Drag from a deck tile toward its neighbour, or tap a tile and then the neighbour, to
lay an arrow that way; tap a tile twice to lift its arrow. The keyboard moves a cursor with the arrow
keys: Space or Enter picks the tile and an arrow key then lays the arrow, and Space twice on a tile
lifts its arrow. The round runs on with the clock whatever the gunner does: each tick's pieces glide a
cell together, a move is never held back for the board to catch up, and a board that falls behind
shows the round as it stands at once. A turret is ringed in amber as it takes a piece it wanted and in
red as it jams, points rise from where they were earned, and a broadside is called out
(`callout.broadside`).

- **The deck:** walls are full blocks; a crate is a box with a bar cut through it; a hatch three
  bars; the feeder a bar with a chevron dropping from it. A laid arrow is an amber chevron for the way it points.
- **The pieces** keep the pictograms drawn for them in M10, each a silhouette of its own, so they
  read apart with the colour taken away: the cell a battery on its side with a charge window, the
  sabot an open cup, the slug an upright pointed round with its band cut out, the coolant a
  six-armed frost crystal. Each is turned to the way it rolls.
- **A turret** shows its load: an empty ring, a ring with one pip, two pips, a filled disc when it
  is full and waiting to fire, and a ring crossed out, in red, when it is jammed.

What the old board showed that this one does not yet: the next pieces in the feeder, each piece's
route into a turret (dots for a load, crosses for a jam), the broadside lamps, and the beat for a
broadside.
Numbers and the decks live in this folder's `puzzle.json`.

## Engine

`parts.ts` in this folder: five parts (deck, arrows, turrets, rolling, feed) on the puzzle engine.
Every number is a setting in `puzzle.json`; content's `data/puzzles/gunnery.json` keeps only its
category and `parScore`.

## Tuning notes

What was changed from the original and why is in `DESIGN.md` section 6, in the rows that begin
"Gunnery". New tuning is recorded here: what was tried, what the bots or testers scored, what was kept.

## Open questions for play

- None recorded yet. The tester sessions (DESIGN.md 5.2) are still to run.
