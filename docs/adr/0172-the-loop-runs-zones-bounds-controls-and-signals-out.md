# 0172. The loop runs zones, bounds, controls and signals out

Status: Accepted. Supersedes decision 4 of ADR 0165, which declared the four and ran none, and decision 7 of
ADR 0166, the line that said so under each section. The owner asked on 15 December that they take effect in a
round. What each does was decided while building and is the owner's to review. The third part of milestone 6.
Builds on ADR 0092, ADR 0109 and ADR 0110.

## Context

A document could declare a zone, a bound, a control and a signal out, and the studio edited each. No loop
read them, so a puzzle with a tray, a skip button or a capped draw still had to keep all of it in its own
rules and its own board file, and what the document said limited nothing. The guide and the reference say
what each is. They do not say, for one seat, what the loop does with a bound or how a hook gives a signal out.

## Decision

1. **The loop keeps the zones.** A round holds what each zone holds, spot by spot, sized by the zone's
   number or its setting. A spot is `{ zone, spot }`, counted from 0, and is a place beside a cell. The rules
   change a zone only on an event: `arrive` deals a piece to a spot, or lands on a cell the piece taken from
   a spot; `leave` takes a piece out of a spot, or puts the piece on a cell in a spot; `travel` goes from
   spot to spot; `change` changes a piece where it lies. A piece that goes between the board and a zone keeps
   its id. The loop refuses a spot the zone does not have, a spot set down in that is taken, and one taken
   from that is empty. `view.zone(id)` and a reading's `zones` give what a zone holds.
2. **An event says what it did in the zones.** A piece taken onto the board is an `arrive` whose `from` is
   the spot, and one put in a zone a `leave` with `to`, so the board's own changes still say everything
   that happened on the board. What touched only zones is the event's `spots`. `zonesAfter` reads a screen's
   zones from events alone, and a test holds it to the loop.
3. **A move's place may be a spot only in a zone the player takes from.** The loop refuses any other spot as
   it refuses a cell off the board. Whether the spot holds anything is the rules' to say.
4. **A zone nobody sees is shown by its pieces' ids alone.** To a question, in a reading and on an event, a
   piece in it is `{ id, piece: "unseen" }`, and no puzzle may name a piece `unseen`. A piece that comes out
   of it is shown as it lands. With one seat, a zone seen by its seat or its side is seen.
5. **The loop holds a bound on what a draw gives evenly.** No number `even` gives from a capped draw is more
   than the bound's setting, and where several cap one draw the least does. A cap above what the draw could
   give changes nothing. A bound on a draw from a bag or a list is a problem of the document.
6. **A control is a button for a move that carries nothing.** `press(round, control)` makes its move as
   `play` does, and the log holds the move. A control whose move carries a field is a problem of the
   document. A switch is the board's own: it starts a round off, a board part reads it with
   `ctx.switched(id)`, and the loop never hears of it. `controls(round)` lists the ones the stage has.
7. **A hook sets a signal out on an event,** with `signal(id, value)`, as it sets a gauge. The loop refuses a
   value the signal does not carry and a number outside its least and most. A call's `last.out` holds what
   flowed on it: a signal on change that stands at a new value, and, once, at the round's end, a signal that
   flows then. A reading's `signals` holds what each stands at, which is how a sampled one is read.
8. **A zone, a control and a signal out that a layer brings are there once the stage has reached it,** as a
   gauge is.
9. **The board SDK draws them for every board.** It stands each piece a zone holds on its spot from the
   events, with a back for a piece that is unseen. It draws each control as a button with the skin's text
   `control.<id>` and its letter, takes the press and the letter, and fills a switch that is on. A zone or a
   control no board part places is laid under everything else, so a puzzle that declares one is played with
   it whatever draws its board. A digit picks a spot of the first zone the player takes from. The stock part
   `carry` makes a move whose first place is a spot.
10. **The studio stops saying the four are not run,** offers a control only the moves that carry nothing, and
    a bound only the draws it can cap.

## Consequences

- What a document declares of the four now limits a round, in the studio and on the server alike, since both
  replay with this loop.
- No project's `puzzle.json` changes, and no kept round moves: each list is still empty in every project, and
  a witness round recorded before this reads as it did, since a reading with no zones and no signals records
  neither.
- Plating's tray and Engines' next pair are still kept in their rules. Moving one to a zone moves its kept
  rounds, and is its own change.
- A document valid before may be invalid now: a control whose move carries a number, or a bound on a bag.
- Not held yet, each for a later rung: a zone for each seat or side, since the loop seats one; a piece dealt
  straight from a draw into a zone nobody sees, so the hook that deals it still knows it; `send`, `deal`,
  `gather`, `shuffle` and `peek` of the rules SDK's reference, which this reaches with `arrive`, `leave` and
  `travel` on a spot; a signal for one seat; pace, which the loop does not work out; and `puzzle()`'s parts,
  which cannot declare any of the four.
- The studio's bench shows a zone and a control only on the board. A readout of what a signal out stands at
  is the canvas's column for signals, and is not built.

## Alternatives considered

- **Every place a cell or a spot in one list of changes.** One shape, and every reader of a change would
  have had to tell the two apart. The board's own changes stay the board's, as the guide's motion table has
  them.
- **A bound the rules read and the loop never holds.** It would be declared and still limit nothing.
- **A switch in the log.** It changes what a tap means and nothing in the round, so a replay needs no word
  of it.
- **Leave the button to each board file.** A control declared in the studio would then do nothing until
  code was written for it.
