# 0176. The board SDK plays the rest of a skin's motion, and Motion edits it

Status: Accepted. Follows the studio's design canvas: its artboards "Skin, on Motion, with an event
picked" and "Skin, on Motion: a change of state, the stagger and the beat", which the owner chose to
build as drawn. Decisions 3, 6, 8 and 10 were made while building and are the owner's to review.
Finishes what ADR 0161 left for later. Builds on ADR 0109, ADR 0110 and ADR 0136. The skin's shape is
the one `docs/puzzles/DOMAIN.md` already gives it, "The skin's motion".

## Context

The domain guide says a skin's motion holds more than the board SDK played: the stagger between the
places of one event, each event's marks and the place its points rise from, and the beat's pulse on the
puzzle's moment. A change of state was always made at once. A board that wanted any of these wrote it by
hand: Refining timed and painted its own beat, in a colour its file typed. Motion in the studio edited
travel, arrive and leave, and said that a change of state had no motion.

## Decision

1. **A change of state takes a length.** Left to the theme it is made at once, as before. Given one, the
   piece swells into what it has become from four fifths of its size, over that length, by the change's
   own ease.
2. **A skin's motion has a `stagger`:** the wait between the places of one event, in the order the event
   names them. It applies where the skin's motion plays an event. A part that asks for its own order
   with `after` keeps it, and a tick's changes glide together.
3. **The theme's stagger is none in the SDK.** The domain's space theme writes 46ms, which a new skin
   would copy. The SDK reads a skin that leaves a key out as the theme, so a stagger of 46 there would
   have changed how every board plays. A skin that wants one writes it.
4. **A skin's motion has a `beat`: `ms`, `color` and, where it is not the theme's, `strength` from the
   smallest moment to the biggest.** The SDK plays it: one wash over every cell of the field, fading,
   when an event is the document's moment and meets its condition. Its size is the moment's `size` out
   of its `most`. Left out, it is the theme's, 420ms in amber from 0.14 to 0.3. It never holds the board,
   and it plays whether or not a part claims the event.
5. **Reduced motion keeps the beat as a still flash,** as `docs/BRAND.md` section 6 says: the wash
   stands at its strength for 160ms, or the beat's own length where that is shorter, and is gone. Nothing
   fades.
6. **The SDK reads the moment's condition itself,** in `packages/board/src/when.ts`. The board package
   takes no runtime dependency, so it cannot call the rules' reader of the same words. A condition it
   cannot read is not met: a board never stops a round over it.
7. **An event's entry in a skin may hold `marks` and `points`,** beside its cues. A mark is `{ "ring":
   field }` or `{ "line": field }`, with a `color` of the theme's where it is not amber. `points` names
   the place field the event's points rise from; left out they rise from the middle of everything the
   event touched, as before. The SDK draws the marks while the event's group plays, and for at least
   360ms where it plays in no time, without holding the board. An event made at once draws none.
8. **A mark's colour is new to the domain's shape.** The canvas draws a mark "in" a colour, and a ring
   that is always amber cannot be told from the stock board's pick. `DOMAIN.md` and the reference gain
   the key.
9. **A project lacks a mark or a rise that names no place of its event.** A ring names a `place` or
   `places` field, a line a `places` field, and `points` a place field of an event that carries points.
10. **Refining's beat is the skin's.** Its board file no longer keeps, times or paints one: the SDK
    pulses the board on its moment, a clear run of three or more. The pulse now washes the tower's cells
    over the pieces, where the board file washed its whole canvas under them. Salvage declares a moment
    and never played a beat; it now does.
11. **A callout's rank stays the board file's.** The domain's `callout` key is not read from the skin
    yet.
12. **Motion lists four changes, and `change` is picked like the others.** Its row says `at once` while
    it has no length.
13. **Motion has a section, Across an event, with two rows: `stagger` and `beat`.** Each is picked,
    played on the strip, set on a ruler with the theme's marked on it, and left to the theme again. The
    beat's colour is one of the theme's, and its panel says which event the moment is, or that the
    puzzle declares none. How strong the pulse is stays as the file has it: the panel does not edit it.
14. **Played on lists every event that moves a piece or carries a place, and each is picked.** Picked,
    it shows its marks, each a sentence with its shape, field and colour set in it, added and taken out,
    and where its points rise from. A line is offered only where the event has a field of several
    places, and a rise only where it carries points. An event's marks are chips on its row.
15. **An event left with no cue, no mark and no rise has no entry in the skin.**

## Consequences

- Nothing a board file plays by hand is needed for a beat, a stagger, a ring or a line: a new project's
  skin says them and the stock board plays them.
- Every board whose puzzle declares a moment now pulses on it. Only Refining and Salvage declare one.
- The board SDK's types gain `Beat`, `SkinMark` and `EventDress`, and `Motion` and `Skin` gain keys. The
  docs site's declarations and reference follow.
- The strip in Motion is still a sketch: the board on the bench plays the real thing.
- `reduced`, the domain's choice of what reduced motion does, is still not a key a board reads: reduced
  motion always cuts changes and keeps the beat as a still flash.
