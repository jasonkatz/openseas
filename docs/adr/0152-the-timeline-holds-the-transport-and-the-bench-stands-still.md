# 0152. The timeline holds the transport, and the bench stands still

Status: Accepted. Decided with the owner, on the studio's design canvas, where each change was drawn before
it was built. Builds on ADR 0146, ADR 0147, ADR 0148, ADR 0149, ADR 0153 and ADR 0151. Narrows ADR 0138 and
ADR 0141: the transport is no bar of its own, and it has no hint. The words are in `packages/studio/CONTEXT.md`.

## Context

The bench had grown a bar at a time. Under the board stood a line of text, then the transport's pill, then
the timeline, and a switch over it all. The line appeared and went, and moved the board when it did. The
transport and the timeline were two bars doing one job. The switch and the timeline moved whenever the face
between them changed height. Buttons were words in some places and marks in others, and a bar that ran out
of room wrapped onto a second line.

## Decision

1. **The studio's design is drawn first.** A change to how the studio looks or is laid out is mocked up on
   its design canvas and agreed there before it is built.
2. **The transport stands in the timeline's bar.** The stage, the seed, a new round, the same round again,
   a clock's hold, step and speed, and a still take's pace are controls of the one bar under the board.
   Their keys are as they were.
3. **The transport has no hint.** The button and its key are gone. The puzzle's own hint is still what
   records a witness round (ADR 0151 decision 6).
4. **The bar is one line at any width.** Where it is short of room the transport, the pace, the scenarios
   and Loop fold behind one More button, and the playhead's buttons, Pin and Branch stay in sight. A bar
   with a clock or a ladder of stages folds sooner.
5. **Every control of the bar and of a pin's card is a mark.** Branch, Accept, Save as scenario and Remove
   this pin say what they do as a label and a tip, as ADR 0151 decision 9 has it for Checks. Branch wears a
   line that forks.
6. **Nothing is written under the board.** A board that is reviewed says so in a badge on its own edge,
   which moves nothing, and where the rules now refuse a move the badge says which. What the round last
   said is still spoken to a reader of the screen, and is drawn nowhere.
7. **The switch stands at the top of the stage and the timeline at its foot.** The board, Measure or
   Checks is centred in the room between them, so a change of face moves neither. The timeline stands
   under every face.
8. **Where the edits stand is a mark in the top bar,** left of Play, with its words as its tip. Discard
   wears an arrow turned back, not a bin: it puts the project back, and deletes no project.
9. **Checks is read at a glance.** Three tiles head it: the project, its scenarios and its witness rounds,
   each with the mark of the worst in it and how many hold. Each row under them is one line, a name and a
   few words, and what a line leaves out is its tip.
10. **Measure keeps to one line where it is narrow.** The button that sets the tier starts says only that,
    tinted where they differ from the run, and each bot's mean is the tip of its row on the strip.

## Consequences

- `ProjectTransport` renders a group for the timeline's bar and no bar of its own. `Timeline` takes it as
  `deal`, and `rich` where it is long.
- The device gives up less of the stage's height: the line under the board and the transport's bar are gone.
- A test that looked for the transport away from the timeline looks for it inside it.
