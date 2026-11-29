# 0108. The studio opens on the workspace, and a project's page is drawn as the older page is

Status: Accepted. Supersedes ADR 0102 decision 6 for where the workspace's home is, and ADR 0042's home
list as the studio's home. Numbered after 0106 and 0107, which land with Cooling's move into a project.

## Context

ADR 0102 put the workspace beside the studio: its list of projects at `/projects`, a tile away from a home
page that listed the older page of every puzzle. A project's page had the right parts, a rail of modes, a
panel and the board, but was drawn by styles of its own, plainer than the page ADR 0056 and ADR 0058 gave a
puzzle. The owner found the workspace looked worse than what it replaces, and asked for two things before
any more puzzles move: the studio's home to be the list of projects, with the older list a link away, and a
project's page to look as the older page does.

## Decision

1. **The studio's home is the workspace's home.** `/` is the list of projects, found by reading the
   folders, drawn as the older list was: one row a project with a picture of its board, its name, its
   state and whether you have a working copy, and a way to duplicate it. `/projects` is the same page. A
   project's page stays at `/projects/<id>`.
2. **The older list is at `/legacy`**, as it was: every puzzle that has a page of its own, the mirrors and
   the voyage bench. Home links to it, and to the voyage bench. The older pages lead back to it. It goes
   when the last puzzle has moved.
3. **A project's page is laid out and drawn by the older page's own styles.** The bar across the top: the
   way home, the project's name with a menu of every project, its state, and on the right where its edits
   stand, its pull request, Discard and Save. A rail of marks down the left edge, one a mode. The mode's
   panel beside it, its settings drawn as the older page draws a number, a whole number with a stepper.
   The board in the middle in a device, under the game's one bar of HUD, with a card when the round is
   over and the transport under it: a new round, the same round again, a hint. A status line under it all.
   The workspace keeps styles only for what the older page has no word for.
4. **The device is as tall as its board.** A project's board has its own shape, so the device takes the
   width at which the whole board fits the room, and nothing stands empty over or under it.
5. **Code opens its panel wide**, with the board beside it, and its editor wears the studio's look at every
   hour.
6. **There is no chat column yet.** The older page's right-hand column holds the chat. A project's page
   leaves it out until the chat's agent is made generic (ADR 0102 decision 7), and the board takes the room.

## Consequences

- The workspace's chunk is loaded at home. The older pages still never load it.
- A project is no longer marked "dealt nowhere" on the list: being dealt is a host's fact (ADR 0102
  decision 3), and the list will say it when it can read which host deals which project.
- The smoke reaches the older pages through `/legacy`.
