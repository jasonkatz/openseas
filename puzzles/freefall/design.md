# Freefall

Status: a project. A prototype (ADR 0036, ADR 0081) whose rules moved into this folder in
ADR 0118, held drop for drop to the example they moved from. In the studio at `/projects/freefall`. The
prototype's own page, engine and board are still at `/play/freefall` until this folder replaces them.

Its role, rules, scoring, luck and skill are in `docs/prototypes/freefall.md`, and are the same here. This file
says what is the folder's own.

## Rules in code

`parts.ts`: one part, the shaft, on the puzzle engine. Every number is a setting in `puzzle.json`. Two things
are added to what the example reports, so a board plays a fall without working it out again (ADR 0114): a drop
says every cell something in motion came into, row by row (`path`), and a landing says the cell over its berth
(`at`), where its points rise from. Neither changes a round.

## Input and feedback

Its board file draws it (`board.ts`): one part of its own, the shaft, and no stock part. It paints everything
on one canvas from the skin's drawings, with the SDK's own painting of pieces turned off, since a rocker is
two cells drawn as one seesaw and faces either way.

- **A rocker** is a cradle, an open cup with the beam rising from it, and an arm, the rest of the beam on its
  pivot up to a knob, drawn edge to edge. One with its cradle on the right is the same drawing mirrored. **A pod
  at rest** stands in the cup.
- **The lanes a pod is dropped down** each stand under a dot. The lane in hand wears an amber chevron: the one
  under a mouse, or the one the keys picked.
- **A tap** anywhere down an entry lane drops a pod. A tap outside them drops nothing. By the keys: left and
  right pick the lane, and Space or Enter drops.
- **A drop** is let go a row over the shaft and falls a row at a time (the skin's `row` length), and each rocker
  turns as the fall reaches it. **What lands** shrinks into its berth (`land`), and its points rise from there.
  **The rival's drop** follows, its pod in rose inside a ring.
- **The strip** holds the player's points in the leg on the left beside a pod, the rival's on the right beside a
  ringed pod, the leg's quota between them, and a pip for each leg, filled once it is done.
- **A berth** is a tray open at the top with what it pays this leg written in it.
- **A cluster** of the player's is called out, bigger the more pods it holds (`callout.cluster`), and **a leg**
  by who took it (`callout.leg_won`, `callout.leg_lost`).

A player's drop and the rival's answer play within the second a move may hold the board, so a row is quicker
here than in the prototype.

Not here yet, and in the prototype's board: what a drop down the lane in hand would pay, the rocker's swing on
its pivot, a cluster's count written on it as it falls, and the hint.

## Tiers

Set between the three generic bots (ADR 0144), over 6 seeds at the defaults: Steady 94, Sharp 188,
Masterful 260, Legendary 420. The bots' mean scores were 0 at random, 188 taking the best move in
sight and 256 planning ahead, and the best round any of them played scored 380. The bots see every move
at once, so these may sit above what a person reaches. `pnpm --filter @openseas/bots starts freefall` plays
them again.
