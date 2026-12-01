# 0145. The puzzle document's shape is written once, in the engine, and every document is held to it

Status: Accepted. Builds on ADR 0092, ADR 0095, ADR 0102 and ADR 0142. Narrows ADR 0140: a text key with no
description or no form is now no document, where it was a line of what a project is missing.

## Context

A puzzle document's shape was written in three places, and none of them checked a real document:

- `packages/puzzle/src/types.ts` typed it for the compiler. A document read from its file was cast to that
  type, in `rules()`, in `openProject` and in four more places, after a look at three of its keys.
  `documentProblem` then held what one declaration says of another, an event a payout names, and nothing
  about the shape. A key spelt wrong was read as absent, and a value of the wrong kind surfaced as whatever
  first tripped over it.
- `docs/puzzles/DOMAIN.md` gives the shape in prose. It is the target, and wider than what is built.
- The docs site's reference types it as data, and its tests held Paths and three expanded puzzles to it. None
  of the twenty folders in `puzzles/` was ever checked against it.

Holding the twenty folders to the reference for the first time found five disagreements, in fourteen of them:
a setting's `unit` was a list of six words and the documents use eighteen; an event's field could not be a
`flag`, and twenty-two are; a signal in had no `description`, `min` or `max`; a layer could not bring
`terrain`; and Scanner's lock named the gesture `press`, which is no gesture.

## Decision

1. **The shape is written once, as data, in `packages/puzzle/src/shape.ts`.** A shape is built from ten
   words: `text`, `whole`, `number`, `flag`, `one` (of fixed values), `list`, `none` (a list the document must
   have and nothing reads yet), `table` (any keys, one shape), `keys` (known keys, those it must have and
   those it may) and `either`. The file has no dependency and keeps the package's purity lint.
2. **The types are read from it.** `Document` and every declaration type, `SettingDecl` to `EndDecl`, are
   `Infer<typeof …>` of their shape. There is no second list of keys for the compiler to drift from. The
   tiers, the two forms of a text, the kinds of change and the gestures are lists the shape and the types
   share.
3. **`shapeProblems(value)` holds any value to it** and gives every fault as a plain line that says where it
   is: a key missing, a key no document has, a value of the wrong kind. Where a value may take several
   shapes, the one whose fixed words it carries says what is wrong with it.
4. **A document is held to its shape before anything reads it as one.** `documentProblem` asks it first, so
   `rules()` and `puzzle()` both refuse on it. `openProject` lists every fault as a reason the project is
   invalid, not only the first.
5. **The one test holds every folder to it as its file is written**, the stock starter with them, and the
   engine's own test holds what `puzzle()` writes out, on a grid, on rings, ticking and in stages.
6. **The reference is held to the same documents and to the shape.** The reference stays what it is, the
   target with a sentence for every field, and is wider than the engine. Two tests tie it down: it takes
   every folder's document as written, and it has a field for every key the shape has, however deep. A key
   added to the shape without its field in the reference fails the second.
7. **The five disagreements are settled in the same change.**
   - A setting's `unit` is one plain word for what the number counts. The six words stay the common ones,
     and a puzzle may use its own neutral word, such as rows.
   - An event's field may be a `flag`.
   - A signal in has a `description`, and a number may declare its `min` and `max`.
   - A layer may bring `terrain`.
   - A move's `gesture` is one of the eight the guide names, and the shape holds it. Scanner's lock is a
     `long-press`, as the guide always said. Its version rises to 0.2: nothing plays differently.
8. **A text key with no description or no form is no document.** ADR 0140 made each a line of what a project
   is missing. Both are keys the shape requires, so the project is now invalid. A description that is there
   and empty is still a line of what it is missing.

## What is left as it is

- `board()` and `stockBoard()` still take a document on trust. The board SDK has no runtime dependency, and a
  board is only ever built for a document a project has opened.
- `content` reads three keys of a dealt project's document through a small interface of its own. It is a
  reader's view, not a schema, and the document it reads has been opened as a project.
- The shape holds kinds, not bounds: a number's least and most, an id's spelling and what one declaration
  says of another stay with `documentProblem`, `settingProblem` and the reference.

## Consequences

- A document with a key spelt wrong, a key left out or a value of the wrong kind is refused where it is
  loaded, by a line that names the place, in the game's server as in the studio.
- Adding a key to the document is one edit in `shape.ts`, its field in the reference and its line in the
  guide. The tests fail on the first without the second.
- A key the guide has and the engine does not read yet, `zones`, `relations`, `controls`, `deal.bounds`,
  `signals.out`, must be an empty list, so a document cannot declare what nothing will run.
