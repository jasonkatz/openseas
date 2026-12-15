# 0156. The rail is seven chapters, each a sidebar that reads the document

Status: Accepted. Decided with the owner, on the studio's design canvas, whose chapter artboards and
Components page this follows. The first build of ADR 0146 decisions 2 and 4. Supersedes ADR 0139 for where
a project's numbers stand, ADR 0141 for the rail's first entry, ADR 0138 decision 1 for how a panel opens
on a project's page, and the list of modes in ADR 0102, ADR 0105 and ADR 0136. Builds on ADR 0145, ADR 0146
and ADR 0155.

## Context

A project's page had ten modes, cut by file and by the older page's habit: Play, Setup, Tuning, Scoring,
Rating, Sprites, Sounds, Text, Rules and Board. Only a project's numbers and words could be seen in them.
What a project declares, its endings, moves, events, draws, checks, payouts, tasks and ladder, was read
in `puzzle.json` or in Checks. A number stood by the group its setting named, so the number an ending
reads was in Setup and the ending nowhere.

ADR 0146 decided the rail lists seven chapters by the domain guide. This is how the first of that is
built, with every declaration read and none yet changed.

## Decision

1. **The rail is seven chapters:** Round, Board, Deal, Scoring, Judgement, then Skin, then Code. The bench
   has no entry. Pressing the open chapter's entry closes it, as its own close button does, and the bench
   stands alone.
2. **A chapter opens as a sidebar** beside the bench, 384 wide at most, and a button at its head widens it
   over the middle, where its sections flow in columns. A page opens with its chapters narrow, and
   remembers the choice apart from the older page's. Code has no such button: its editor is always over
   the middle.
3. **A number stands under the declaration that reads it,** once. A setting is claimed by the first thing
   that names it, in the order the chapters are read: an ending, the board's shape, a piece's states, a
   draw, a payout, a multiplier, the streak, the moment, a gauge. One that only the rules read stands
   under the list it sizes, by its group: the board's under its shape, the tempo's under the tempo, the
   deal's after the draws, and what counts after Scoring's lists. A number is changed there as it was in
   its mode, marked and put back the same way.
4. **A declaration is drawn from the document's shape, and is read only for now.** Each list has a
   heading, how many it holds and one line on what it is. A list with nothing in it is still drawn and
   says nothing is declared, and so is a key the shape keeps empty: controls, zones, bounds and
   relations. What could be changed before still can: how a payout grows and its cap, the streak's
   grace, and where each tier starts.
5. **A fixed choice built into the shape is drawn as a glyph, the same for any project.** The glyphs are
   the canvas's. Each is named to a reader and on hover. A choice of two or three plain words, a tempo
   or a board's shape, is a switch of words. `test/chapters.test.ts` walks the shape: every fixed choice
   in it has a glyph for each value it may take, or a line saying why it is words. A choice added to the
   shape fails the test until it has one.
6. **Skin's parts and Code's files are a switch at the chapter's head:** Drawings, Sounds and Words, and
   `parts.ts` and `board.ts`. Each keeps its editor as it was left. The editors are the ones the modes
   had, moved in whole.
7. **What is changed from merged is a dot on the chapter's entry,** beside its title, and on the part or
   the file of Skin and Code that holds it. A setting's change is the chapter's it stands in.
8. **An address names a chapter:** `?chapter=`, with `part` or `file` for Skin and Code. An older link's
   `?mode=` opens the chapter that took its mode in: Setup opens Board, Tuning Deal, Rating Judgement,
   Sprites, Sounds and Text their parts of Skin, Rules and Board their files of Code, and Play the bench.
9. **A layer's tag is drawn only where a project has more than one layer.** The ladder is in Judgement,
   each stage with the layers it adds and what each brings.

## Consequences

- The names Setup, Tuning, Rating, Sprites, Sounds, Text and Rules are gone from the page and from the
  message table. The older page, at `/legacy`, keeps its own.
- A setting's group no longer decides where it is found. It still says what a number is for, and still
  places one that no declaration names.
- An invalid project opens only Code, where it is put right.
- Editing a declaration, adding one and removing one (ADR 0146 decision 3) come chapter by chapter after
  this: Round and Board, then Deal, Scoring and Judgement, where the ladder's stages are edited too.
- A layer's tag on each declaration in the other chapters comes with that editing. Until then it is
  read in Judgement.
- Skin is as it was inside its chapter. Its design on the canvas, and Motion, are a step of their own.
- A choice the canvas draws no glyph for yet is said in words, with the reason beside it in
  `glyphs.tsx`, where the test reads it.

## Alternatives considered

- **Keep the bench as the rail's first entry.** It is not a chapter, and an entry that only closes the
  others is a second way to do what pressing the open one does.
- **Open a chapter wide, as a mode did.** A chapter is read beside the round it changes. Wide is for
  reading a whole chapter at once, and is one press away.
- **Keep numbers by their setting's group.** The ending that reads `roundSeconds` and the number would
  be in two chapters, and the page would not say what a number is for.
- **Draw every fixed choice as a glyph.** A switch between Still and Ticking reads faster as two words.
  The rule is that the choice is drawn the same for any project, and the test holds it.
