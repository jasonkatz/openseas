# 0107. The one board draws terrain from the skin: Cooling's heat line is the terrain `hot`

Status: Accepted. Builds on ADR 0102 and ADR 0106. Brings back, for Cooling, the heat line ADR 0106
decision 5 left off the one board.

## Context

ADR 0106 moved Cooling onto the one board and left its heat line behind: the rows under the line were
a number in the heat part's state, so a board drawn from events alone could not see them. The domain
guide already has a word for what a cell is apart from its piece, terrain, which changes on an event
as a piece does. The one board did not draw terrain, and a skin had no way to say how.

## Decision

1. **A skin gives every terrain a look.** `terrain` in the skin maps a terrain id to `{ tint, edge }`,
   both theme colours. The board washes the terrain's cells lightly in the tint, under the pieces, and
   draws the edge as a line on every side where a cell meets different ground, never on the board's
   rim. The edge is required: it is what tells a terrain from plain ground without colour (CLAUDE.md
   rule 6), so a project whose skin lacks a look, or a look lacks its edge, is not ready.
2. **The one board keeps the ground it is shown.** `GridBoard` folds each event's terrain changes into
   the ground it draws, as it does the pieces, so the board and the round's `read().ground` agree
   after every event. The projects test holds every project to that.
3. **A checked deal reports the terrain its copy laid.** The loop deals on a copy and lays one event
   on the round. That event now carries every cell whose terrain the copy changed, so it declares
   `change` when the deal lays terrain.
4. **Cooling's heat rows are the terrain `hot`.** The heat part lays them at the start, on the ship's
   `level` signal, and on a new event `heat` when a move's end moves the line; it lays `plain` back
   when the line falls. Its skin draws `hot` in the danger colour, tint and edge. The rules are
   unchanged, so the score is too; the witness round is recorded again only because its read now
   holds the ground.

## Consequences

- Any project can give a cell a look by declaring terrain and a skin entry, with no board code.
- Cooling shows its heat line aboard ship, in the studio's workspace and in its guide's pictures.
- Terrain with states takes one look for all its states. A look per state waits for a puzzle that
  needs one.
