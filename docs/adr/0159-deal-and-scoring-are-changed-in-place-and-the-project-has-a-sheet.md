# 0159. Deal and Scoring are changed in place, and the project has a sheet

Status: Accepted. Follows the studio's design canvas: its Deal and Scoring artboards, the Components page
"Adding, removing and renaming a declaration", and the artboard "The project's own sheet". Decisions 6 to
9 were made while building and are the owner's to review. The third part of ADR 0146 decision 3. Supersedes
ADR 0158 decision 9 where it keeps Deal, Scoring and Judgement closed on an invalid project, and ADR 0157
where it says the page does not raise a version. Builds on ADR 0079, ADR 0143, ADR 0157 and ADR 0158.

## Context

ADR 0157 and ADR 0158 changed Round and Board. Deal and Scoring still drew their declarations read only,
but for a payout's growth and the numbers. And a change to a document that is not wording owes its
version a minor and its history a line (ADR 0079, ADR 0143), which only CI said.

## Decision

1. **Deal's draws and checks and Scoring's payouts, multipliers, tasks, gauges and stats are lists like
   Round's.** Each is added at the foot of its list by its id, renamed by typing over it, and removed by
   the button at its row's end, by the rules of ADR 0158. A draw is held by a check that covers it, a
   payout by a multiplier that scales it, and a gauge and a stat by their label among the texts and the
   words, which a rename follows.
2. **A draw's three choices are pressed:** what it gives, how, and when. Drawn every so often, it reads a
   whole setting picked from a list, which joins what the draw reads.
3. **A check** covers draws by a switch each, has its tries stepped, asks for a settled board by a
   switch, says its fallback in a line, and names the event it runs again on in play, or none.
4. **A payout** pays on events by a switch each, of the events that carry points, and counts by a field
   picked from those its events all carry as a number or places. **A multiplier** scales payouts and is
   read on events by a switch each. **The streak** builds and breaks on events by a switch each, and what
   it counts is pressed. A task's open count is stepped and its grades are a list, best first. A gauge's
   most and its danger are typed.
5. **The project's sheet heads the menu under its name.** It holds the mechanic, typed in place, the
   version, and the history, newest first. Where the working copy differs from what is merged in more
   than wording, the sheet shows the version it owes, the next minor, and a field for the line the
   history keeps. Writing the line raises the version and adds the line. Emptying it puts both back.
6. **An event named among others is read as the document writes it.** A multiplier, the streak and the
   moment name events as ids joined by `or`, with a condition after. A rename and a remove read and
   rewrite that text, and the chapter draws it as switches with the condition beside them.
7. **A new declaration starts valid where it can.** A payout is flat on the first event that carries
   points. A multiplier scales the first payout by the first whole setting. Where the document has
   nothing for one to name, its add is replaced by a line that says so.
8. **A switch that may not be pressed says why.** A payout pays on at least one event, a multiplier
   scales at least one payout, and each is read on at least one event.
9. **All five of the document's chapters open on an invalid project** while its document is still a
   puzzle document, since any of them can now make the change that the code has not followed.

## Consequences

- The sheet does not work out a major. A kept round that no longer replays is said in Checks, and the
  author raises the major in Code.
- Still read only: what a multiplier scales by, the moment, a task's ends and how it is graded, a
  draw's own reads beyond its settings, and adding or removing the streak. Judgement's layers and stages
  are the step after.
- `numbersOf` in `projects` is exported, so the sheet and CI read a change the same way.
- A task added beside another can leave the rules unable to start a round. Checks says so, and the
  chapter is open to remove it.

## Alternatives considered

- **Raise the version as soon as a number changes.** A version raised with no line in the history is an
  invalid document, and the line is the author's to write.
- **Ask for the line before Save.** Save would then be refused for a reason the page showed nowhere
  until then.
- **A list of events in the document's shape.** The text with `or` and `when` is what the loop reads
  today, and changing the shape is its own decision.
