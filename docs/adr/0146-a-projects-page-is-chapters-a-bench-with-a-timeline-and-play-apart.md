# 0146. A project's page is chapters, a bench with a timeline, and Play apart

Status: Accepted. Decided with the owner and not yet built: the timeline is built first, on the page as it
stands, and the rail follows. Supersedes ADR 0141, whose Play was a mode with no panel; ADR 0102 decision 7
and ADR 0139 for the list of modes; and ADR 0138 for the transport, which the timeline takes in. Builds on
ADR 0108, ADR 0135, ADR 0136 and ADR 0145. The words are in `packages/studio/CONTEXT.md`.

## Context

A project's page has eleven modes on one rail: Play, Setup, Tuning, Scoring, Rating, Sprites, Sounds, Text,
Rules, Board and Checks. Three things were wrong with the list.

- **It mixes changing with watching.** Play and Checks show the project; the rest change it. The owner's
  commonest task is one of each at once, a number changed and its effect watched, and one rail offers only
  one at a time.
- **It is sliced by file.** A mode is the numbers of one settings group, or one file of the skin, or one
  file of code. What a puzzle declares, its payouts, events, draws and stages, has no mode at all: only the
  chat's agent can change it. An event has no obvious home, since payouts, the moment, the streak and the
  skin all name it.
- **It gives a round one moment: now.** A round is played and is gone. The bench beside the board lists what
  it paid, and nothing can be gone back to.

Play was also asked to be two things: where a puzzle is tested round after round, and the puzzle as a player
meets it.

## Decision

1. **The page has two sides, picked apart.** One side is what is being changed. The other is the bench, what
   is being watched. Each remembers where it was left, and neither moves the other.
2. **The rail lists chapters.** Seven: Round, Board, Deal, Scoring, Judgement, Skin and Code. The first five
   are chapters of the domain guide, and each holds what a project declares of that concern beside the
   numbers it reads:

   | Chapter | Holds |
   |---|---|
   | Round | Tempo, endings, moves, controls, events, signals |
   | Board | Shape, terrain and maps, zones, pieces |
   | Deal | Draws, checks, bounds, and the numbers that size them |
   | Scoring | Payouts, multipliers, the streak, tasks, the moment, gauges, stats |
   | Judgement | Layers and the ladder, tier starts |
   | Skin | Drawings, sounds, words and motion, each a section |
   | Code | The rules file and the board file, each whole |

3. **Every list in the document is enumerated, added to, edited and removed from in its chapter,** as fields
   built from the document's shape (ADR 0145). A declaration is removed only when nothing refers to it, and
   the page says what does: in the document, the skin, the words and the kept rounds exactly, and in the two
   files of code by a search for its id, where a match refuses the remove and shows the line. A rename
   follows the same list. A declaration may be added before the rules use it.
4. **A layer is a tag, and no chapter.** Each declaration shows the layer that brings it. The ladder itself is
   in Judgement.
5. **Code stays two whole files.** A declaration links to the line that reports or reads it. No hook is
   edited in a card of its own.
6. **The bench is the board, the timeline under it and the readouts beside it,** and it is on the page in
   every chapter. The timeline takes in the transport: what deals a round, the seed and the stage, and what
   holds, steps and speeds it. ADR 0147 says what the timeline holds.
7. **The readouts describe the move under the playhead:** what it paid, by event, payout and multiplier, and
   what it banked; which part answered each stage of the loop; and what each draw gave. The declarations
   that took part are marked in the open chapter. The readouts are the studio's reading of the round's
   events and compute no score.
8. **A thing pressed on the board or in the readouts opens its declaration.** It is a way to a chapter, and
   the rail stays the way things are found.
9. **The bench may show two other things in the board's place:** Measure, rounds played by bots, and Checks,
   whether the project can be saved. Checks also holds the whole document, read and never edited there, and
   its state is a chip in the top bar. What Measure holds is left to its own decision.
10. **Play is apart from the rail.** A control in the top bar fills the screen with the board and the puzzle's
    own controls, and everything else is gone. It has two buttons. One deals a fresh round on the seed and
    stage the timeline shows. The other plays from here: it branches at the playhead and plays the new take. Leaving it returns to the bench, and what
    was played is on the timeline as a take. A phone's page is Play alone.
11. **Left to right: the rail, the chapter, the bench, the chat.** On a narrow window one side shows at a
    time.

## Consequences

- Tuning is gone as a name. Its numbers are in Deal and in Round.
- A project's structure can be changed without the agent and without typing JSON.
- Removing a declaration that code names only in a comment is refused. The cost is one edit to the comment.
- Adding or removing an event, a piece or a move owes a major by the guide's rule, and the page says so as
  it is done.
- The phone profile's tests play a board in Play, as they play the board alone today.

## Alternatives considered

- **Today's rail with one mode added.** The least change. It leaves the document's structure with no home
  and keeps changing and watching on one list.
- **A rail of tasks:** tune, shape, dress, measure, save. One payout would sit in two modes, its numbers in
  one and its shape in another.
- **No rail, an inspector on whatever is pressed.** A draw, a relation and a tier start cannot be pressed.
  It is kept as decision 8.
- **Play as the bench with the chapter closed.** It made Play a state of the page. The owner wanted it to
  be the puzzle alone, entered on purpose.
