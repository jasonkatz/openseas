# Context map

## Contexts

- [The puzzle](./docs/puzzles/CONTEXT.md): the pure puzzle, with nothing from the game's world in it.
  Its [domain guide](./docs/puzzles/DOMAIN.md) says how the words fit together.
- [The game](./docs/GLOSSARY.md): the space game's words: its world, ships, crews, stations and
  the words they replaced
- [The studio](./packages/studio/CONTEXT.md): where a puzzle is made: the bench, the timeline, takes
  and what is kept of them

## Relationships

- **The game → the puzzle**: the game is a host. It runs rounds, keeps each player's standing and
  place on a ladder, dresses every puzzle with a skin from its theme (space, the only one so far), and gives a puzzle a role in
  its world, which wires the puzzle's signals and turns tiers and outcomes into rewards. The puzzle
  knows nothing of the game.
- **The studio → the puzzle**: the studio is a host too, with no roles: its rounds count for nothing.
  It records a round as a take, which is the studio's own and follows the project. A witness round is the
  puzzle's, and a take becomes one only by being copied and frozen.
