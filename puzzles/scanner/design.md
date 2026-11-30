# Scanner

Status: a project, valid and not ready. A prototype (ADR 0036) whose rules moved into this folder in ADR 0117,
held move for move to the example they moved from. In the studio at `/projects/scanner`. The prototype's own
page, engine and board are still at `/play/scanner` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/scanner.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the sector, on the puzzle engine. Every number is a setting in `puzzle.json`. One thing is
added to the example: a hint. It is the two plain arguments a sector is dealt by, turned to the player's side: a
lock where they prove a contact, or else a ping on the proven cell with the most fog round it. It changes no
round, and the witness round is played by it.

## Input and feedback

Its board file draws it (`board.ts`): one part of its own, the scope, and no stock part.

- **Fog** is a flat plate on every cell the numbers have not proven empty. **A proven cell** is bare ground with
  a small dot: it is where a ping is safe. The board works both out from what stands on it, the pings, their
  numbers and the misses, as a player does. It reads nothing hidden.
- **A ping** is its number, in the theme's mono type, over a tick for each step, so it reads with the numeral
  taken away. **A found contact** is a dot held in four brackets, **a spooked one** a struck disc, and **a miss**
  a cross on its cell: each has a silhouette of its own.
- **The strip** over the sector holds a diamond for each ping the sector allows, filled while it is left and
  struck once the allowance is passed, and a square for each contact, filled once it is known.
- **A tap** on fog or on a proven cell pings it. **A press held** on a cell locks it, and a finger resting there
  rings the cell first. **A tap on a number** lights its ring: the cells that many steps away where the contact
  it hears can still be. It is never a move.
- By the keys: arrows move the cursor, Space or Enter pings, Shift with either locks, and Escape puts a lit
  ring out.
- **A ping** washes the ring it heard a contact on. **A mistake** rings its cell in red and is called out
  (`callout.spooked`, `callout.miss`). **A sector cleared** is called out (`callout.clean`, `callout.cleared`)
  and held a moment (the skin's `hold` length), so a tap meant for it never lands on the next.
- **The hint** breathes on its cell: amber where a lock is proven, cream where a ping is safe.

Not here yet, and in the prototype's board: the switch under the sector that makes a tap a lock, what a lock
pays now, and the brackets that close on a cell while it is held. The switch is a control, and a board file has
none yet.
