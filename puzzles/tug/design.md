# Tug

Status: a project, valid and not ready. A prototype (ADR 0036) whose rules moved into this folder in ADR 0126,
held flick for flick to the example they moved from. In the studio at `/projects/tug`. The prototype's own
page, engine and board are still at `/play/tug` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/tug.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the bay, on the puzzle engine. Every number is a setting in `puzzle.json`. Nothing is
added to what the example reports: the pods are pieces, and the blocks and the lit clamp are terrain.

## Input and feedback

Its board file draws it (`board.ts`): the stock grid and one part of its own, the bay.

- **Pods, blocks and the clamp** are drawn by the SDK from the skin. Each pod is a container of its own
  outline: a drum, a crate, a wedge, a prism, a cell. A block is a girder's end. The lit clamp is a socket in
  the outline and the colour of the pod it asks for, so it is read without colour.
- **The strip** over the bay holds a pip for each flick of the clamp's par, filled as the flicks are spent,
  and a struck pip in red for each flick over it. At its right end is the skip.
- **A flick** is a swipe on a pod, made as soon as the swipe has a way. Or a tap on a pod picks it, which
  rings it in amber and rings, dashed, the cell each of its four flicks would carry it to; a tap on a cell in
  its row or column then flicks it that way. Where a flick ends is a rule, so the board asks the rules for
  each way and never works a slide out.
- **A skip** is a tap on the two chevrons.
- By the keys: arrows move the cursor. Space or Enter picks the pod under it, and the next arrow flicks it.
  Escape lets go. Shift with Enter skips the clamp.
- **A pod slides** at one speed, however far it goes. **A clamp that lights** is ringed. **A clean delivery**
  is ringed in amber and called out, bigger the longer the streak (`callout.clean`), and a slow one is called
  out too (`callout.slow`).

Not here yet, and in the prototype's board: the wanted pod picked for the player as its clamp lights, the
number keys that pick a pod, and the first flick of a par route as the hint. The rules here give no hint.
