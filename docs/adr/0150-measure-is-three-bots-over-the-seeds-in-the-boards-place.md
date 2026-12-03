# 0150. Measure is three bots over the seeds, in the board's place

Status: Accepted. Decided with the owner. Builds on ADR 0146 decision 9, which left what Measure holds to
its own decision, on ADR 0147 decision 17, and on ADR 0144, whose three bots and whose rule it shows.
Narrows ADR 0144's consequence that the runner is never deployed. The words are in
`packages/studio/CONTEXT.md`.

## Context

The timeline shows one round closely. It does not say how a puzzle scores over many rounds, or whether
its tiers sit where play lands. That was answered only at a terminal: `starts` plays three bots over
twelve seeds and prints four numbers. The owner changed a payout in the studio and could not see what it
did to scores without leaving it.

## Decision

1. **A switch over the board picks what the bench shows:** Board or Measure. Measure takes the board's
   place and the transport's. The timeline and the open panel stay where they are, so a number is
   changed with Measure in view. Checks joins the switch when it moves to the bench. A phone's page has
   no switch.
2. **Measure draws a strip.** A row a bot, a dot a round, on one score axis with where each tier starts
   drawn across it and each bot's mean marked. The same run is read as a table under it, folded: a row a
   seed, a column a bot, each score with the tier it is in, and a mark on a seed where a simpler bot
   scored more than a stronger one.
3. **The three generic bots play, over the runner's own seeds.** Careless, one move and rollout, twelve
   seeds unless four or twenty-four are asked for, at the working copy's defaults and on the whole
   puzzle. They are the seeds `starts` plays, so the page and the command say the same numbers of the
   same project.
4. **A run is played only when it is asked for,** in a worker, so the page stays live, with each round
   drawn as it ends and a Stop. A change to the project marks the run out of date and plays nothing. A
   run is of what moves a score: the document without its tier starts, its version and its history, and
   the rules file.
5. **The whole run before stands hollow behind the new one,** its dots and its means, and each bot's mean
   says how far it moved. A run is not compared with the project as merged.
6. **One button sets the tier starts from a whole, current run** by ADR 0144's rule, as an ordinary edit
   to the document. It asks to be pressed when the document's starts differ from the run's, and says so
   when they match. Where the bots do not come apart it sets nothing and says why, as the command does.
   Rating keeps its fields.
7. **A round pressed opens on the timeline as a take,** named for its bot and its seed, and the switch
   goes back to Board. Its record is read by replaying its log on the project as it stands.
8. **The runner is loaded by the studio.** `@openseas/bots/project` is what the worker plays with: the
   project runner alone, with no hand-written game. The game and the server still never load it.

## Consequences

- Tier starts can be set without a terminal. The command stays, and `--write` still does what the button
  does not: it raises the version and records the witness rounds again, which a pull request saved from
  the studio still owes, as for any edit made there.
- A worker is built as a module, since it loads a project's built parts on demand as the page does.
- A run is lost when the page is left. Nothing of it is saved into the project's folder.
- A slow puzzle's run takes minutes at twelve seeds. Four seeds is the quick look, and too few for the
  rule to tell the bots apart on some puzzles.

## Alternatives considered

- **The table alone.** It finds the odd seed and hides the shape: whether the bots come apart is read
  from thirty-six numbers.
- **Running again on every change.** The rollout bot is slow, and most changes are not about scores.
- **Comparing with the project as merged.** It costs a second run each time, and the run before answers
  what the last change did, which is what is asked while tuning.
- **Seeds numbered from 1 in the page.** Friendlier, and the page would then disagree with the command
  about the same project.
