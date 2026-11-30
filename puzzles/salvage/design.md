# Salvage

Status: a project, valid and ready. A prototype (ADR 0036) whose rules moved into this folder in ADR 0127,
held path for path to the example they moved from (`paths`). In the studio at `/projects/salvage`. The
prototype's own page, engine and board are still at `/play/salvage` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/salvage.md`, and are the same here. This file
says what is the folder's own. The document's words are the puzzle engine's: a line is a path, a crate a prize,
a net a loop, an order a bounty, a volatile a timed piece and rubble a ruined one. The words a player reads, in
`words.json`, are the prototype's.

## Rules in code

`parts.ts`: six parts, each a layer of the ladder: paths, streak, prizes, loops, bounty and timers. The timers
and the bounty are asked about a move before its path leaves the board, so they are listed first. Every number
is a setting in `puzzle.json`. Nothing is added to what the example reports.

## Input and feedback

Its board file draws it (`board.ts`): the stock grid and one part of its own, the tether.

- **Debris, crates and rubble** are drawn by the SDK from the skin, each kind a shape of its own. A volatile is
  its kind under a thin rail, with a notch on the rail for each haul it has left.
- **The strip** over the field holds a pip for each step the streak can climb, filled for each it has, and at
  its right end the kind the order names beside the length it asks.
- **A line** is drawn by a press that crosses from piece to piece (the SDK's `cross`, ADR 0127): a piece joins
  when the press comes near its middle, so a line drawn corner to corner never clips the pieces beside it.
  Back over the piece before, the line gives its last piece up. Let go, it is hauled.
- **A net** closes when the line comes back onto its first piece. Whether it may is a rule (a stage may not
  have nets, and a net has a least length), so the board asks the rules with `moves.preview`.
- **By taps** a line is built a piece at a time: a tap on a touching piece of the kind adds it, a tap on the
  last piece hauls the line, and a tap anywhere else begins another.
- By the keys: arrows move the cursor. Space or Enter is a tap. Shift with Enter adds the piece under the
  cursor and hauls the line if the rules would take it. Escape drops the line.
- **A streak** of two or more is called out with each haul that keeps it (`callout.streak`), **a net** is
  traced in amber and called out, bigger for each crate it takes (`callout.loop`), **an order filled** is
  called out (`callout.bounty`), and **a blast** rings what it ruined in red (`callout.blowup`).

Not here yet, and in the prototype's board: the points a line would score shown as it is drawn, the diagonal
keys, and the sounds.
