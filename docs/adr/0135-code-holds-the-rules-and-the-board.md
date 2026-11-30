# 0135. Code holds the rules and the board in one editor that is kept, and a page stands while its code is built

Status: Accepted. Supersedes ADR 0109 decision 10 for where the board file is edited, and ADR 0105 decision 1
where it says Code holds one file. Builds on ADR 0105, ADR 0108, ADR 0109 and ADR 0110. Its number leaves room
for the records of the project moves still open when it was written.

## Context

ADR 0105 made Code a mode of a project's page: one editor over `parts.ts`. ADR 0109 gave a project a second file
of code, `board.ts`, and said the studio would gain a Board section beside Rules, holding it in the same editor.

The editor as built was slow in three ways, and plain in one. It was loaded when Code was first opened, so the
first opening waited on it. It was made again every time Code was opened, so a file never came back where it was
left. And a project's page emptied for a moment on every build of what was typed, since the project is null
while its code is built: the editor was thrown away and made again under the hand that was typing, which closed
its list of completions and lost its place. It was plain in that it loaded only the editor's core, with no
hover, no completion list and no search, and showed a build's refusal only on the board's side of the page.

A second rail mode holding a second editor would have doubled all of this, and put two modes on the rail whose
panels are the same thing.

## Decision

1. **Code holds both files, each in a tab.** The tabs are `parts.ts`, called Rules, and `board.ts`, called
   Board, drawn as the tabs of the Sounds panel are. There is no Board mode on the rail. Rules, the mode,
   stays what it is: the parts and their hooks, read-only.
2. **A project with no board file is offered one.** Its Board tab says the stock board draws it, and offers
   the stock board written out as a board file: the grid, and the stock gesture the document's first move
   takes. It builds to the same parts as the stock board, so the puzzle plays as it did, and it is an edit
   like any other. The workspace does not delete a board file: Discard does.
3. **One editor, kept for as long as the page lives.** It holds a model for each file, each with its own
   place, selection and undo. Opening Code stands it in the panel, leaving Code takes it out, and neither
   makes it again. Each file comes back where it was left, and Code opens on the tab last open.
4. **It is made ready before it is asked for.** Once a project's page is idle it loads the editor and gives
   it the files, so the checker has read them before they are shown. Until it arrives, the file stands
   plain in its place. The editor is still its own part of the bundle, and a phone never loads it.
5. **The board file is typed against the board SDK,** as the rules file is against the engine: the SDK's own
   source, as built into the studio, is its library. Both files are checked whichever is shown, and each
   tab counts what is wrong in its file.
6. **A page stands while its code is built.** `useProject` hands back the project as it last stood until the
   one being built arrives, and the files as they stand now beside it. The editor takes its text from the
   files, so what is typed is never undone by a build that started before it. Text that comes from
   elsewhere, a discard or the agent, replaces what a file shows as one step that can be undone.
7. **A build's refusal is shown where it is.** One that names a line is marked on that line with the
   checker's own marks; one that names none heads the list. The foot of the editor says whether the file
   is built and what the board does meanwhile: a rules file that is refused stops the round, and a board
   file that is refused leaves the stock board drawing it.
8. **Typing rests for 280 ms before a build,** and Save's keys build at once. The write to the working copy
   still settles as every edit does (ADR 0102).
9. **The edge between the code and the board is dragged,** or moved by the arrow keys, and two presses put it
   back. The width is kept in the browser. The board always keeps room to be played.
10. **The editor wears the studio's look.** Its colours are read from the studio's own variables where it is
    made, so it cannot drift from the panel it is in, and its lists, hovers and search take the studio's
    shape and type.

## Consequences

- ADR 0109 decision 10 is met, in a tab where it said a section. A project's two files of code are edited
  the same way, in one place.
- The studio's bundle holds the whole editor, with its hover, completions, search and menu, where it held
  the core alone. It is still loaded apart from the page, now a moment after a project's page opens.
- A project's page no longer empties while code is built, in any mode: the board plays the last rules that
  built until the new ones do.
- The file a project is offered is text the studio writes. It is held to a board file's rules and to
  building to the stock board's parts for every project, in the studio's tests.
- The checker's options are one set for both files. Neither is given the browser's types, which the board
  SDK's pen makes unnecessary (ADR 0110).
