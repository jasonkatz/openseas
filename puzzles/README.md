# Puzzle projects

Every folder here is one puzzle, and the folder is the whole puzzle (ADR 0102). Its name is the
project's id and its address in the workspace, `studio.openseas.online/projects/<id>`. Adding,
copying, renaming or deleting a puzzle changes nothing outside its folder.

| File | Holds | Changed by |
|---|---|---|
| `puzzle.json` | The puzzle document: every number and every declared thing | The workspace's controls |
| `parts.ts` | The author's own hooks, and the stock parts the puzzle uses. No number | The agent, your editor |
| `skin.json` | The theme it reads, each piece's drawing, and its cues and which each event plays (ADR 0136) | The workspace |
| `board.ts` | The board file: how the puzzle is laid out, touched and played, on the board SDK. Optional: without one the stock board draws it (ADR 0109, ADR 0110) | The agent, your editor |
| `words.json` | Every string the puzzle says to a player, by the keys its document declares. A key's description in `puzzle.json` says what its text is for, and its form whether it is one line or prose (ADR 0140) | The workspace's Text mode |
| `witness.json` | Recorded rounds the puzzle must always replay to the same result. Absent until one is recorded | The workspace's Checks mode |
| `scenarios.json` | Moments saved from the studio's timeline under a name: a seed, a stage, the log up to a pin and its record. They follow the project and may stop holding; no part of valid. Absent until one is saved | The workspace's timeline |
| `design.md` | Its role, rules, scoring, luck and skill, in prose | A person or the agent |

A folder holds no test code. `packages/projects` holds the one test that runs over every folder, its
board among it: a board file's own, or the stock board.

    pnpm --filter @openseas/projects check swap     what is wrong with the project, or missing from it
    pnpm --filter @openseas/projects witness swap   record a witness round at each stage
    pnpm --filter @openseas/projects versions origin/main   what each project's version owes its changes since main
