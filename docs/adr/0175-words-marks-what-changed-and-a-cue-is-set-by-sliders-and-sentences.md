# 0175. Words marks what changed in a text, and a cue is set by sliders and sentences

Status: Accepted. Follows the studio's design canvas: its artboards "Skin, on Words" and "Skin, on
Sounds". Decisions 2, 3 and 5 were made while building and are the owner's to review. Finishes two
things ADR 0162 and ADR 0164 left for later. Builds on ADR 0136 and ADR 0140.

## Context

Two parts of Skin stopped short of the canvas. Words said that a text was changed and showed the old
text whole, so what had changed in a paragraph was found by reading both. Sounds kept the older editor's
fields under the roll: a voice's times typed in seconds, its note picked from a list of sixteen, and a
rule a row of labelled numbers that did not read as what the rule does.

## Decision

1. **Words marks what was added since the merge where it is typed.** The text is read against the merged
   one word by word, and each run that is new is marked in amber under the field, set exactly as the
   field sets it, so the marks follow the words as they wrap and scroll.
2. **What was taken out is struck through in the text as merged,** and one line under it says what the
   two marks mean. Put back is as it was.
3. **A space between two added words is added with them,** so a sentence is one mark. Past six hundred
   words on a side the two texts are compared by their ends alone.
4. **A voice's start, rise and fall are in milliseconds, each on a slider with the number typed beside
   it,** and its level the same. The cue's level and cutoff are too. The file still holds seconds.
5. **A slider's drag is one step.** While it is dragged the roll shows it; let go, it is written and
   heard, so Undo takes back the whole drag.
6. **A tone's note is stepped along the scale by two arrows,** between them its name and its pitch.
7. **A rule is a sentence with its values set in it:** when a voice plays, how it repeats, what air
   sweeps through, whether it climbs with the cue, and how the whole cue climbs, swells or takes
   another level. A rule that is not there is a button that adds it, and one that is has a button that
   takes it out. Where the climb starts is said as the count it starts past, which the file holds as
   an offset.
8. **The older page keeps its fields.** These are the project page's, as ADR 0164's layout is.

## Consequences

- `words.ts` holds the comparison, pure and tested: its runs always read back as both texts whole.
- The sentences are message keys with a name in braces for each value, so they are reworded in one
  place and their controls follow.
- A time is rounded to a millisecond when it is typed or dragged, which the cue's shape already held.
- How a climb rounds, down or to the nearest, is still only in the file.

## Alternatives considered

- **Mark the text in a rich field.** A field that holds markup has its own caret, paste and undo to
  get right. A plain field over its marks is still the browser's own.
- **Write a drag as it moves.** Every pixel would be a step of Undo.
