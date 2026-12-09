# 0160. Judgement's ladder is changed in place, and a layer is a part of the rules

Status: Accepted. Follows the studio's design canvas: its Judgement artboard and the Components page "The
ladder edited". Decisions 5 to 8 were made while building and are the owner's to review. The fourth part
of ADR 0146 decision 3, and the last of the document's five chapters. Builds on ADR 0143, ADR 0156,
ADR 0158 and ADR 0159.

## Context

ADR 0157 to ADR 0159 changed Round, Board, Deal and Scoring. Judgement still drew its layers and its
ladder read only. The two are not alike. A stage is a row of the document and nothing else. A layer is a
part of the rules by the same name, which `rules()` holds: a document that names a layer no part has is no puzzle,
and so is a part that is no layer of the document.

## Decision

1. **A stage is a row of the ladder, changed as any declaration is** (ADR 0158). It is added at the foot
   of the ladder by its id and goes in just before the last stage. It is renamed by typing over its id.
   It is removed by the button at its row's end, with a button that puts it back.
2. **The last stage is the whole puzzle and is called `full`.** It is not renamed or removed, and it has
   no bar, since nothing is past it.
3. **A layer is a chip in the stage that teaches it.** Pressed, it opens under the row: its rule, typed
   in place, what it brings, a link to its part in Code, and the stages as a choice. Pressing another
   stage moves the layer there. A layer is taught at exactly one stage.
4. **The page does not add or remove a layer.** A layer is added, renamed and removed in Code, where its
   part is. A layer added on the page would bring nothing the rules know.
5. **A stage's bar is what is measured and the number to reach.** What is measured is a closed choice of
   four, so each is a glyph: best round, average, wins, rounds played. The number is stepped or typed,
   never less than one, and says what it was when merged. A new stage is passed by a best round of one.
6. **A stage that teaches a layer stays.** Its remove is refused and the row names the layers. Once it
   teaches nothing it goes, and its two texts go with it.
7. **A rename follows what names a stage exactly:** its two texts, `stage.<id>` and `stage.<id>_intro`,
   their words, and the stage of every kept round and scenario. A text's description follows where it is
   the stock one. The layer of the same name is a part, not the stage, and keeps its name.
8. **A stage says what it still owes, in amber.** One that teaches nothing says to move a layer to it.
   One with no name or card links to its two texts in Skin's Words. A layer no stage teaches is listed
   under the ladder, since no round would switch it on.
9. **Where the rules are one layer there is one stage,** and the ladder says to cut the rules into parts
   in Code. The layer's rule is still worded there.

## Consequences

- A change to the ladder is not wording: the sheet shows the minor it owes (ADR 0159). A layer's rule
  and a stage's texts are wording.
- Moving a layer changes what the rounds kept at a stage replay to. Checks says which no longer hold,
  and recording them again there is the author's.
- A stage removed leaves its words in `words.json`. They are read by nothing and are put back to use
  when the stage is.
- The glyph test no longer excuses the bar's measure: it is drawn.

## Alternatives considered

- **Add a layer on the page, writing an empty part into the rules file.** The page never rewrites code
  (ADR 0158), and an empty part teaches nothing.
- **Drag a layer from one stage to another.** A press on the stage's name does the same on a phone and
  with a keyboard, and the canvas draws no drag anywhere else.
- **Hold a stage while a kept round is recorded at it.** Every stage has one once Checks records them,
  so no stage could be removed.
