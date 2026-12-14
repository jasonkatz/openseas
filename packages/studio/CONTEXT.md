# The studio

Where a puzzle is made: one project at a time, played, recorded, changed and played again. The studio is
a host with no roles, so nothing played in it counts. These are its own words; what a puzzle is made of
is in [the puzzle's](../../docs/puzzles/CONTEXT.md).

## Language

### Where the work happens

**Bench**:
The working surface of a project's page: its board, the timeline under it and the readouts beside it.
Every edit is made beside the bench, and shows on it.
_Avoid_: preview (a preview is the puzzle's: what a move would do before it is made), stage (a stage is
a step of a ladder), canvas, viewport

**Play**:
The board alone, filling the screen, with only the puzzle's own controls: the puzzle as a player meets
it. It is entered and left by a control of its own and is no part of the bench. It starts a fresh round, or
branches at the playhead and plays on from there.
_Avoid_: present, fullscreen, test mode

**Timeline**:
The strip under the board that lays a take out from its start to its end, with a playhead that can be
set anywhere on it. A still puzzle's is measured in moves and a ticking puzzle's in time.
_Avoid_: transport (the buttons that deal and drive a round, which the timeline holds), scrubber, history

**Rail**:
The list down a project's page of what can be changed, one entry a chapter.
_Avoid_: sidebar, nav, mode bar

**Chapter**:
One entry of the rail, holding everything of one concern that a project declares and every number it
reads: Round, Board, Deal, Scoring, Judgement, Skin and Code. The first five are chapters of the
puzzle's domain guide. Under them the rail has **Files** (ADR 0169): every file of the project as it
will be saved, read and never edited.
_Avoid_: mode (a mode was a panel of the older page, sliced by file), tab, section (a section is a part
of a chapter)

**Readouts**:
What is read beside the board, following the playhead: the round as it stands there, and the move under
it as the engine reported it. They compute no score.
_Avoid_: inspector, log, stats (a stat is the puzzle's)

**Measure**:
What the bench shows in place of one round when many are wanted: rounds played by bots over seeds, and
what they scored. Any round in it opens on the timeline as a take.
_Avoid_: stats (a stat is the puzzle's), benchmark, simulation

**Checks**:
What the bench shows when the question is whether the project can be saved as it stands: what it lacks,
how each scenario and each witness round stands, and the document whole.
_Avoid_: validation, lint, tests (a check is also the puzzle's: a rule a deal is held to)

**Run**:
One playing of Measure: every bot over every seed, on the project as it stood. It is out of date once
the project's rules or numbers change, and the run before it is kept to be read against.
_Avoid_: batch (a batch is the voyage bench's), sample, take (a take is one round)

### What is recorded

**Take**:
One recorded playthrough: a seed, a stage and a log, with a record of what each move did when it was
played. It holds no numbers of its own, so it is replayed on the project as it now stands, and what it
shows changes when the project does. A person or a bot may have played it.
_Avoid_: recording, replay, run, session, round (a round is what a take makes each time it is replayed)

**Track**:
A take as it is drawn on the timeline. Tracks are stacked, and a take that was branched from another
is drawn from where it left, so the start they share is drawn once.
_Avoid_: lane, layer, row

**Branch**:
To start a new take at the playhead of another, sharing everything before it. It is the only way to
play from the middle of a take: a board being reviewed takes no touch, so no take is ever overwritten.
_Avoid_: fork, overwrite, punch in

**Pin**:
A marked point on a take. On a still take it is a move, and the pin stands on that move.
_Avoid_: bookmark, anchor, marker, keyframe

**Snippet**:
The stretch of a take from one pin to the next, both pinned moves in it, played on repeat while the
project is changed. It is the stretch the playhead is in, and is kept until the playhead leaves it, so a
playhead resting on its last pinned move is still in it. The deal and the take's end stand in where
there is no pin on a side.
_Avoid_: loop (the loop is the puzzle's: the stages every round runs), region, clip

**Scenario**:
A pin saved under a name into the project's folder, so it travels with the project. It follows the
project as a take does, and may stop holding.
_Avoid_: preset (on the older page a scenario was a preset of numbers), fixture, witness (a witness
round is the puzzle's: frozen on its version and its own settings, and held by a check)

### A take after a change

**Holds**:
A take holds when, replayed on the project as it now stands, every move is taken and the board is the
one its record says was played on. What its moves paid may differ.

**Diverges**:
A take diverges at the first point where its moves are still taken and the board is no longer the one
that was played on.
_Avoid_: drifts, desyncs

**Breaks**:
A take breaks at the first move the rules refuse. What comes before that move still holds or diverges;
what comes after is no round at all.
_Avoid_: fails, invalid (invalid is a project that cannot be played)

**Accept**:
To make what a take does now its record, so a change that was meant no longer reads as a divergence.
_Avoid_: rebase, re-record (to record again is to play again), approve
