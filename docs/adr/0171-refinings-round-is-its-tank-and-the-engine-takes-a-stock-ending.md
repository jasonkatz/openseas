# 0171. Refining's round is its tank, and the engine takes a stock ending

Status: Accepted. Builds on ADR 0080 and ADR 0122. Supersedes ADR 0122's consequence that the project
is held to its example, which 1.0 had already left, and the parts of ADR 0080 that made a round points
on a clock and let a spill end the run, for the project only: the prototype's engine is as it was.

## Context

Refining follows the original's Distilling (ADR 0080). The owner asked for it to be a much more
accurate successor and to feel good in the hand, on a phone first. Read again against the original, the
swap rule, the weights, the grades, smoke and catalysts already matched. What did not:

- **The round.** The original ends when twelve columns have gone up, and is scored by what went up.
  Columns sent down cost nothing and count for nothing, and a board of nothing but clear columns plays
  on. Refining ran three minutes on a clock, so a round was paid for speed, and sending junk down
  was time lost.
- **What a column pays.** The original values a column a piece at a time. Refining paid a clear column,
  a little for a smooth one, and took points for a foul one: a column of five vapour and one oil paid a
  fifth of a clear column, and two fouled columns were worth the same whatever was in them.
- **The run.** In the original only a column that goes up ends a run of clear ones. Refining ended it
  on a spill too.
- **The size.** Stood on end and nine wide, a clear row needed nine vapour in twelve seconds, and the three generic
  bots scored almost nothing (the design file of 1.0).

The puzzle engine ended a round by a clock or a budget of moves only. The domain guide already had the
ending this needs, a stock: a round's fixed amount of work is done. The loop already kept tasks, and
the guide says the loop meets the stock ending from them.

## Decision

1. **The engine takes a stock ending.** `{ "by": "stock", "setting": ... }` is met when as many tasks
   have been finished as the setting holds. The loop counts every task finished, checks the ending at
   Close, and deals no task after it. A move or a signal stamped after a tick that met an ending is
   refused as `reason.round_over`, and `advance` shows the round as it ended. The phase a stock may
   count instead is still ahead of the engine.
2. **Refining's round is its tank.** Its one task is the tank's next column. A column that rises
   finishes it, the fresh feed opens the next, and the round ends by `tank` when `tankHolds` have risen.
   A column that sinks finishes nothing. The clock stays, at five minutes, as the ending behind it: a round
   that only dumps still ends.
3. **A tank filled clear plays on.** When the tank's last column is clear and every column before it was,
   the task is left open. Each clear column drawn after that is paid, at the run's cap, and the first
   draw that is not a clear column, a dump among them, finishes the task and ends the round. Leaving one
   task open is all it takes: no second ending and no hook.
4. **A rising column is paid a piece at a time.** Vapour and catalysts for, oil a little, tar and smoke
   against, each a setting. A clear column adds `clearPoints` times its place in the run and a smooth
   one `smoothPoints`. A catalyst sunk costs `wastePoints`. The score never goes below zero.
5. **Only a rising column ends the run.** A spill makes smoke as before and leaves the run alone.
6. **The tower drains sideways again, eight columns of six,** opens on an outlet of tar, and is drawn
   every ten seconds. ADR 0122's project stood the tower on end at its 1.0 so it would fill a phone held
   upright. The owner asked for it to lie as the original's does: the outlet is the rightmost column,
   pieces trade up and down, and a column that rises goes up. Six to a column is what can be sorted
   clear in the time a column takes to cross; the original's column is seven or eight, with a furnace
   that waits far longer.
7. **The board plays a swap and a draw by hand.** A ticking round's travel is one tick long and
   linear in the SDK. Refining's board asks for the changes at no length and moves the pieces in a
   tween of its own, eased, each to wherever its piece stands when the frame comes, so a swap made
   over a draw is never undone by it. It lifts the piece in hand, lights the places it may go, leans a
   piece that cannot, writes what the outlet would pay beside the lamp, and keeps the tank as a line of
   signs under the tower. The beat, a clear run of three or more, is the board's own wash until the
   host plays a document's moment.
8. **Its skin holds cues,** the first project's to: a swap, each grade, smoke and the round's end,
   each copied from the theme.

## Consequences

- Rule 12 of the `puzzles` skill says a score is points in a round on its clock. Refining's round has
  a clock and almost never ends by it: its length is the player's, as the original's is. That is the
  owner's to accept or send back.
- The three generic bots still do not come apart on Refining: a swap scores nothing now, so the best
  move in sight is no better than a random one. Its tier starts are set by hand from three bots of its
  own, kept in its design file. A generic bot that weighs a move by the rules' hint would let `starts`
  set them.
- The page's readout still says Time, counting the five minutes down. A host that reads a stock
  ending could show the tank instead.
- The studio's Round chapter offers `stock` among what an ending counts.
- The prototype at `/play/refining`, its engine, its guide and its captures are the 120 second puzzle of
  ADR 0080 still. Retiring them for the project is its own change.
