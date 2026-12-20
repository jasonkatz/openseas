# 0172. A project's menu is one small card, and home is a list beside the one picked

Status: Accepted. From the owner's pick on 16 December, option C of three for each, drawn first on
the design canvas. It supersedes the part of ADR 0159 that put the whole sheet and every project in
the menu on a project's name, and the part of ADR 0108 that drew home as the older list drew its
rows. The rest of both stands.

## Context

The menu on a project's name held too much: the mechanic in a field with a hint, the version and
what it owes with two more hints, the whole history, and under them every project. Home was a
masthead, a row a project with its blurb and a Duplicate button, two tiles and a footer. The owner
asked for both to be redrawn, as design software would: less at rest, and no list of projects in
the menu.

## Decision

1. **The menu is one card, read first.** The project's name, its id and its version stand on one
   line. Its mechanic is a line of text, and its pencil turns it into a field. The version a change
   owes, with the line the history keeps for it, shows only when one is owed. The history is folded
   under its count. Two hints that repeated their headings are gone.
2. **The menu lists no project.** Under the card are three ways out: Duplicate, Switch, and All
   projects.
3. **Another project is found by name.** Switch project, opened from the menu or by Ctrl K
   (Command K), is a field over the page and at most seven projects under it: the person's own
   first with nothing typed, then what the typing finds. The arrows pick and Enter opens.
4. **Home is a list beside the one picked.** The list holds every project by name with its version,
   the person's own first, and a field that narrows it. A press picks a project; a press on the one
   picked, or Open, opens it. Beside the list stands the one picked: its board, its mechanic, Open,
   Play and Duplicate, what there is to look at, and its last three versions.
5. **A project says only what is waiting on it.** An invalid project, edits not saved, something
   missing, or a scenario that no longer holds are each one line, and a dot on its row; a project
   with nothing waiting says nothing. Only the picked project's scenarios are replayed.
6. **New and Duplicate are a dialog,** one form for both, on home and from the menu.
7. **Play can be asked for by a link.** `?play` on a project's address opens it in Play.
8. **On a phone the list is the page,** and a press opens.
9. **Home opens with nothing picked.** Beside the list is one line that says to pick a project,
   until one is pressed. Nothing is remembered between visits.
10. **The picked project's board stands still.** The board, the name, the mechanic and the buttons
    are held at the top, the same place for every project, and what is waiting and the history
    scroll under them. A long history moves nothing.

## Consequences

- The legacy list and the voyage bench are two links under the list, and the build is a line
  under them.
- A project's working copy is no longer named on its row: its place under Yours says it.
- The switcher reads names from the files it already has, and opens no project.
