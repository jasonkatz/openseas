# 0126. Tug as a project, and a flick the board asks about

Status: Accepted. Builds on ADR 0114, ADR 0120 and ADR 0125.

## Context

Tug is the thirteenth prototype to go on the board SDK, and the first that needed nothing new from its rules:
its pods are pieces and its blocks and its clamp are terrain, so the SDK draws all three. Three smaller things
came up. A clamp's state is `pod_1` to `pod_5`, and a skin's key for a terrain in a state,
`<terrain>-<state>`, could hold no underscore. Where a flick carries a pod is the puzzle's whole rule, and a
player picks a pod to see it. And a flick names a pod and a way, no place, and is made by the keys from the
pod's own cell, which the keys test had no way to reach.

## Decision

1. **Tug is a project, beside its prototype,** as the twelve before it are: `puzzles/tug/`, held to its
   example flick for flick, valid and not ready.
2. **A skin's key may hold an underscore.** The keys of a skin's pieces and terrain are a document's ids
   joined by hyphens, and an id may hold one.
3. **The board asks the rules where a flick ends.** A pod that is picked has each of its four flicks asked for
   with `moves.preview`, and the cell the `slide` event names is ringed (ADR 0120).
4. **By the keys a pod is picked and then flicked.** Enter picks the pod under the cursor and the next arrow
   flicks it. The keys test now also tries Enter on each cell of the board and then each arrow, for a move
   that names no place.
5. **A slide's length is by the cells it goes,** from the skin's `cell` length, so a pod crosses the bay at
   one speed.

## Consequences

- The keys test tries up to four times the board's cells for such a move. On the boards so far that is under
  two hundred small rounds.
- The folder's rules give no hint, as the example gives none: the prototype's board finds a par route with the
  engine's own search.
