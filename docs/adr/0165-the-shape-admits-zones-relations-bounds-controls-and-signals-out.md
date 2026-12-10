# 0165. The shape admits zones, relations, bounds, controls and signals out

Status: Accepted. Supersedes the third consequence of ADR 0145, which kept five lists of the document
empty. The owner decided on the studio's design canvas on 8 December that the studio edits them, and
that building them starts with the shape. Decisions 3 and 4 were made while building and are the
owner's to review. The first part of milestone 6.

## Context

ADR 0145 wrote the document's shape once and held `zones`, `relations`, `controls`, `deal.bounds` and
`signals.out` to an empty list, "so a document cannot declare what nothing will run". The domain guide
and the reference already say what each holds. The studio's canvas draws a control for each, and a
studio that edits the document cannot add what the shape refuses.

## Decision

1. **Each of the five has a shape, read from the reference.** A zone is an id, how many pieces it
   holds, whether a player watches it or takes from it, and optionally whose it is and who sees it. A
   relation is `at-most` or `below` between two settings, `fits` of a setting against the board, or
   `ascending` of one list. A bound is a setting and the draw it caps. A control is an id, the move it
   makes or `none` for a switch, and its letter. A signal out is shaped as a signal in.
2. **`documentProblem` holds what each names to the puzzle's own:** a relation's settings by their
   type, a bound's setting and draw, a control's move, which carries no place, and its letter, which is
   one letter the shared scheme does not use and no other control has. A zone seen by its seat is one a
   seat. No two zones, controls or signals share an id.
3. **Relations are run.** `relationProblem` holds a round's settings to them, and a project's
   `validateConfig` calls it after each setting's own bounds, so the studio and the server refuse the
   same settings. A project whose defaults break a relation is invalid.
4. **The other four are declared and not yet run.** No loop reads a zone, a bound, a control or a
   signal out. A document may now say them, as the guide does, ahead of the engine that will.

## Consequences

- ADR 0145's reason no longer holds for four of the five: a document can declare what nothing runs.
  The studio says so on each of those sections until the engine reads them.
- Not held yet: that a zone hiding its pieces is revealed by an event, since an event's `reveals` is
  not in the shape, and that a relation with a layer's setting holds only while the layer is on.
- No project's `puzzle.json` changes: each list is still empty there.
- The `none` shape stays for a key the guide gains before the engine does.

## Alternatives considered

- **Wait for the engine to run each before admitting it.** The studio's controls for them, which the
  owner asked for, would have nothing to write.
- **Let the studio keep them outside the document.** A second place for what the guide says is the
  document's.
