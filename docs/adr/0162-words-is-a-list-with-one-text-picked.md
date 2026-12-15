# 0162. Words is a list with one text picked

Status: Accepted. Follows the studio's design canvas: its artboards "Skin, on Words", wide and as a
sidebar. Decisions 5 and 6 were made while building and are the owner's to review. The second part of
milestone 5, Skin as the canvas draws it. Builds on ADR 0140 and ADR 0156.

## Context

Words drew every text key as a row with its own field, its description under it: a form as long as the
document's texts, the same in a sidebar and wide. The canvas draws a list of keys with one picked, and
the room goes to the picked text and what is known of it.

## Decision

1. **Words is a list of every text key by its kind, with one picked.** A row is the key, a glyph for
   its form, its text on one line, and a dot where it differs from what is merged. A key with no text
   says so in amber.
2. **The picked text is typed as a player reads it.** A line is one line and holds no break. Prose has
   room to wrap. Two arrows step to the text before and after in the list's order.
3. **Under it: its form, its length in characters, and whether it is changed.** Then where it is read,
   which is the key's description, the rule its form keeps, and the values it may show in braces.
4. **A changed text shows what it was when merged,** with a button that puts it back.
5. **A value in braces the key does not declare is refused in words** under the field, as Checks would
   count it.
6. **In a sidebar the picked text stands above the list. Wide, the list is on the left** and the picked
   text on the right. The search stays in the chapter's head, as every chapter's does, and the picked
   text follows what it finds.

## Consequences

- One text is on the page at a time. The older row's field for every key is gone, and with it the wide
  card.
- Not here yet: the words added or taken out marked in the merged text, which the canvas draws.

## Alternatives considered

- **Keep a field in every row.** The list could not show a prose text whole, and the description of
  every key at once is what made the page long.
