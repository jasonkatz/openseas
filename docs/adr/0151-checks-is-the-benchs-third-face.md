# 0151. Checks is the bench's third face

Status: Accepted. Decided with the owner. Builds on ADR 0146 decision 9, on ADR 0147 decisions 14 and 15,
on ADR 0142 and on ADR 0150, whose switch it joins. The words are in `packages/studio/CONTEXT.md`.

## Context

Checks was the last entry of the rail: a line saying where the project stands, a list of what it lacks and
one button that records its witness rounds. ADR 0146 placed it on the bench and gave it the document. ADR
0147 said a scenario that no longer holds is listed there with what can be done about it, and that a
scenario becomes a witness round only by being copied and frozen. Neither was built.

## Decision

1. **Checks leaves the rail.** It is the third face of the switch over the board, and the chip in the top
   bar opens it.
2. **The chip says the worst of it, counted:** Invalid, Valid, or Valid with how many things are to be
   looked at. That number is what the project lacks and each scenario that no longer holds. A witness
   round that no longer holds is already something the project lacks. The switch wears the same number.
3. **Checks lists, in order:** what is missing, the scenarios, the witness rounds, and the document. A
   scenario that breaks is listed before one that diverges, and those before one that holds.
4. **A scenario's row acts on it.** Accept where it only diverges, which makes what it does now its
   record. Open, which puts it on the timeline as a take and shows the board. Delete where it no longer
   holds. Recording it again is opening it and playing, and has no button of its own.
5. **A scenario that holds is kept as a witness round by one button.** It is replayed to its pin and
   recorded on the version and the settings of now, added to `witness.json`, and the scenario stays. It is
   kept once: the button then says so.
6. **A witness round's row says whether it still gives its record,** in the check's own words where it
   does not, and opens it as a take. A take holds no settings, so it plays on the project as it stands.
   Recording the witness rounds again plays a round a stage by the puzzle's hint, as before, and records
   again each round kept from a scenario, on its own settings.
7. **The document is shown whole, folded, as it will be saved,** read and never edited there, with a
   button that copies it.
8. **An invalid project's bench is Checks alone.** Board and Measure cannot be picked. Each reason is a
   line, and two buttons open the two files of code. A line that is missing says where it is put right
   only where that is known: a text, or the board file. The rest wait for the chapters.
9. **Every button in Checks is an icon.** What it does is its label and its tip, read on hover, as the
   timeline's marks are. Accept is the one that is tinted, since it is the one that is owed.

## Consequences

- The rail is one entry shorter, and an invalid project opens on the bench with nothing beside it.
- Checks reads the scenarios the page already replays on each change, so it costs no second replay.
- A witness round opened as a take may not end on its recorded score, where its settings were not the
  defaults. Its row is what says whether it holds.

## Alternatives considered

- **Checks kept on the rail as well.** Two ways in, and a panel beside a face saying the same thing.
- **A "Record again" button on a scenario.** It could only replay the same log, which is what Accept does
  where the log is still taken, and nothing where it is not.
- **Moving a scenario into the witness rounds.** A scenario follows the project and a witness round is
  frozen: they answer different questions, so the scenario stays.
