# 0143. A version is kept on every stored round and witness, and a check holds a change to it

Status: Accepted. Builds ADR 0079, whose decisions 5 and 10 were written and not built. Builds on ADR 0102,
ADR 0106 and ADR 0142.

## Context

ADR 0079 gave a puzzle a version, said what a stored round keeps, and said a change that alters a witness
round without raising the major fails the checks. None of it was built:

- The `puzzle_round` table kept the puzzle, the seed and the log. It kept no version, no settings and no
  stage, so a round could not be replayed once a default was retuned, and nothing said which rules it was
  judged on.
- A witness round carried no version. A witness that stopped replaying failed a test, and recording it
  again made the test pass, with the major raised or not.
- Nineteen of twenty folders stood at `0.1`, and nothing asked a change to raise one.

## Decision

1. **A stored round keeps its version, its settings and its stage.** `puzzle_round` gains `version`,
   `settings` and `stage`. `settings` is every setting's value the round was dealt with. A puzzle whose
   engine is written by hand in `engine` has no version and no ladder, and stores null for both.
2. **A host reads them from the one seam.** `PuzzleDef` gains `version` and `stageOf`, both optional, and
   `projectDef` answers them from the document and the round. The server stores what the definition says,
   and names no project.
3. **Rounds stored before this are kept.** The migration gives them an empty object for settings, which
   says they were kept without any, and null for the rest.
4. **A witness round carries the version it was recorded on.** `witnessOf` stamps it. A witness with no
   version, or one of another major, is a line of what a project is missing: it is recorded again. A
   minor moves no stored round, so a witness stands through one.
5. **A change is measured against the project as merged.** `versionProblem(before, after)` in `projects`
   takes a project's document and witness rounds before a change and the project after it, and says what
   the version owes:
   - a witness kept before the change no longer gives its read: the major rises, and a minor will not do;
   - the document differs in anything but wording, its descriptions, labels, mechanic, history and texts:
     the version has risen;
   - a version never falls, and a new major starts at minor 0.
6. **CI runs it on every pull request,** against the branch it merges into:
   `pnpm --filter @openseas/projects versions <base>`. A folder the base does not hold is new and owes
   nothing.
7. **The version still rises once, when a change merges** (ADR 0079 decision 12). A draft the studio saves
   fails the check until whoever takes it on raises the version, which is part of finishing it by the
   `puzzles` skill.

## Consequences

- A change that moves only rounds no witness plays is not caught. A puzzle is held as far as its witness
  rounds reach: most folders keep one round, played by the puzzle's own hint, and widening that is the
  next step.
- A change to `parts.ts` or `board.ts` alone owes a minor only if the document changes with it. Rules
  that change no witness and no document raise nothing, as ADR 0079 has it: no stored round moved.
- The server does not yet keep a previous major's rules, or refuse a log by its version (ADR 0079 decision
  7). With the version stored, it can.
- The hand-written engines stay unversioned until they are retired.

## Alternatives considered

- **Holding the rule in a unit test.** A test sees only the tree it runs in. What a change owes is a
  matter of two trees, so it is a command that is handed both.
- **Hashing the rules and the document into the witness file.** It would catch a rules change no witness
  plays, and would also ask a major for a comment. It cannot tell a change that moves a round from one
  that does not, and the witness rounds can.
- **Wiping `puzzle_round`.** No round in it is a player's to protect, and none needed to go.
