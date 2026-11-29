# 0102. A project's numbers are in its document from the first day, and each setting describes itself

Status: Accepted. Supersedes ADR 0092 decision 4 ("code first, then the document") for projects. A
puzzle may still be written in a few lines of `puzzle()` in a test, a lesson or the docs site. For the
puzzles that are not projects yet, ADR 0092 and ADR 0096 hold until each moves. Builds on ADR 0101.

## Context

Under ADR 0092 a puzzle's source is TypeScript until promotion, which writes its document once and
shrinks the code to its parts. A tuning panel could then only write numbers into code before promotion,
or into a content file the engine never reads. And each puzzle's settings were described twice outside
the puzzle: a line of description in its wire schema in `protocol`, and a section in the studio's
`tuning/groups/<id>.ts`. A new setting was a change in three packages.

## Decision

1. **A project is always a document plus parts.** `puzzle.json` holds every number and every declared
   thing from the project's first day. `parts.ts` holds the author's own hooks and the list of stock parts,
   and no number: it is `rules(document, [parts])`, which refuses a part called with a number. Creating a
   project expands the short form once; the starter is already expanded.
2. **Promotion is no longer a change of source.** For a project it is only the ready check and its
   witness rounds. Becoming ready changes no file's role.
3. **Each setting describes itself in the document**: its label, its one-line description, its bounds
   and its group. The label is new and optional (`label` on a setting; a panel shows the id without one).
4. **The workspace builds its panels from that alone.** Setup holds the settings of the `board` and
   `tempo` groups, Tuning those of `deal`, and Scoring those of `scoring`, with the payouts' growth and
   cap, the streak's grace and the tier starts. A value outside its bounds is refused at the control and
   never written. A project has no wire schema in `protocol` and no tuning groups file.
5. **Every host holds a round's settings to the document.** The workspace does today. The server does
   when the game first deals a project.

## Consequences

- The domain guide's Settings table and the docs site's typed reference gain `label`.
- Adding a setting to a project is a change to its document alone, and its control appears.
