# 0149. A scenario is saved from a pin's card, and Play is two buttons in the top bar

Status: Accepted. Decided with the owner. Builds on ADR 0146 decision 10, on ADR 0147 decisions 12 and 14,
and on ADR 0148 decisions 10 and 11, which placed the scenarios' menu and Play's pair and left the rest.
The words are in `packages/studio/CONTEXT.md`.

## Context

ADR 0148 said where scenarios are found and where Play is entered. Building them asked four smaller
things: how a pin becomes a scenario, whether two scenarios may share a name, what Play's second button
does when the playhead is already at a take's end, and what shape the file has.

## Decision

1. **A press on a pin opens its card,** in the timeline over the tracks: the pin's name, Save as scenario,
   and Remove pin. The press also sets the playhead on the pin. A pin with a name is ringed.
2. **A scenario's name is its own in the project.** Saving under a name a scenario already has takes a
   second press, and replaces it.
3. **`scenarios.json` holds a list under `scenarios`,** each a name, a seed, a stage, the log up to the pin
   and its record, and on a ticking puzzle the time the pin stood at. It is one of the files a project's
   folder may hold and the workspace writes, so it is kept in the working copy and travels in the pull
   request Save makes. It is no part of valid.
4. **A scenario opened is a take,** named for it and pinned where it ends. It is opened at its end, so
   playing on extends the take in the browser and leaves the file as it was. Opened twice, it is the same
   take. Accept on it rewrites the scenario's record in the file, as far as the scenario's own log.
5. **A scenario is removed from the menu.** Removing it leaves any take opened from it on the timeline.
6. **Play's second button plays on from the playhead:** in the middle of a take it branches there, and at a
   take's end it plays on and extends that take, as the bench does. It is off where the take is broken or
   its round is over.
7. **In Play there is the board, the puzzle's own bar and one button back,** which Escape also presses.
   A round that ends there offers Play again, a fresh round of the same seed and stage, and the way back.
   Entered from the middle of a take, the way back goes to where it was entered: that take on the board,
   the playhead on that move, and what was played a branch under it.
8. **The rail's first entry is named Bench.** It is the board with no panel beside it, and Play is the name
   of the control alone.

## Consequences

- `scenarios.json` joins the names a project's folder may hold, in the wire schema.
- A scenario that no longer holds is seen in the menu by its mark. Listing it in Checks with what can be
  done (ADR 0147 decision 14) is still to build, as is copying one into a witness round.
- A phone's page is the board alone already, and has no pair in a top bar.

## Alternatives considered

- **Naming a pin by a double press on it.** It hides the one way to a scenario behind a gesture nothing
  shows.
- **Scenarios kept in the browser until Save.** They would not follow the working copy to another machine,
  and the chat's agent could not read them.
- **Play's second button always branching.** At a take's end it would make a take equal to the one it left.
