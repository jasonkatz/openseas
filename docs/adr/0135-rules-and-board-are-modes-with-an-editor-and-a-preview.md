# 0135. Rules and Board are modes, each an editor with a preview, built when the file is saved

Status: Accepted. Supersedes ADR 0105 decision 1, where Code is a mode holding one file, and decisions 3 and 4
for when what is typed is built and written: when the file is saved, not when the typing rests. Supersedes
ADR 0102's Rules mode as a read-only panel. Meets ADR 0109 decision 10. Builds on ADR 0108 and ADR 0110. Its
number leaves room for the records of the project moves still open when it was written.

## Context

ADR 0105 made Code a mode of a project's page: one editor over `parts.ts`, built in the page when the typing
rested. Beside it stood Rules, a read-only mode that listed the parts, said which part answers each hook, and
showed the parts file a second time. ADR 0109 gave a project a second file of code, `board.ts`, and said the
studio would gain a Board section beside Rules.

The owner judged three things of this. A board that deals again under a hand that is still typing is in the
way: a file half typed is refused, the round stops, and it starts over at every pause. Rules as a read-only
page reads oddly beside an editor over the same file. And a puzzle's two files of code are two things to work
on, each wanting its own place on the rail.

The editor as built was also slow and plain. It was loaded when Code was first opened and made again every time
after. A project's page emptied for a moment on every build, since the project is null while its code is built,
which threw the editor away under the hand typing. And only the editor's core was loaded: no hover, no list of
completions, no search.

## Decision

1. **Rules and Board are two modes, and Code is gone.** Rules holds `parts.ts` and Board holds `board.ts`. Each
   opens its panel over the middle with the board beside it, and opens on an invalid project too, since that
   is where one is put right.
2. **Each mode is an editor and a preview.** The preview stands beside the editor, or under it in a narrow
   panel, and can be put away. It says what the file makes, read from the project as it was last built:
   - for the rules, the parts in order with the rule each says it is, and which part answers each hook, with
     how their answers are joined: what the read-only Rules mode showed, without the file a second time;
   - for the board, its parts in the order they are asked with which of the four hooks each has, and the scene
     it lays out for a first deal: the sheet, the field, the pieces, and its zones, canvases, readouts and
     marks by name.
   A name in the preview finds itself in the file. The preview says when it is of an older build than the
   text beside it. The board itself is the other preview, and is already on the page.
3. **A file is built when it is saved.** What is typed is checked as it is typed, against the engine or the
   board SDK, and its problems are shown and counted. Nothing typed reaches the board, the preview or the
   working copy until the file is saved, by the keys every editor saves by or by the button on the editor's
   bar. A saved file is one edit, written as every edit is (ADR 0102). The foot of the editor says which of
   four things holds: not saved, building, built, or not built and why.
4. **What is typed and not saved is kept by the editor,** through a change of mode and for as long as the page
   lives, and marked on the file's name. It is not kept through a reload.
5. **A project with no board file is offered one.** Board says the stock board draws it, shows the stock
   board's parts in its preview, and offers the stock board written out as a board file: the grid, and the
   stock gesture the document's first move takes. It builds to the same parts, so the puzzle plays as it did.
   The workspace does not delete a board file: Discard does.
6. **One editor, kept for as long as the page lives.** It holds a model for each file, each with its own place,
   selection and undo. A mode stands it in its panel and takes it out, and neither makes it again.
7. **It is made ready before it is asked for.** Once a project's page is idle it loads the editor and gives it
   the files, so the checker has read them before they are shown. Until it arrives the file stands plain in
   its place. The editor is still its own part of the bundle, and a phone never loads it.
8. **A page stands while its code is built.** `useProject` hands back the project as it last stood until the
   one being built arrives, and the files as they stand now beside it. Text that comes from elsewhere, a
   discard or the agent, replaces what a file shows as one step that can be undone.
9. **A build's refusal is shown where it is.** One that names a line is marked on that line with the checker's
   own marks; one that names none heads the list. A rules file that is refused stops the round, and a board
   file that is refused leaves the stock board drawing it.
10. **The edge between the code and the board is dragged,** or moved by the arrow keys, and two presses put it
    back. The width is kept in the browser. The board always keeps room to be played.
11. **The editor wears the studio's look.** Its colours are read from the studio's own variables where it is
    made, so it cannot drift from the panel it is in, and its lists, hovers and search take the studio's shape
    and type.

## Consequences

- ADR 0109 decision 10 is met as it was written: a Board section beside Rules, in the editor of ADR 0105.
- The board plays the last file that was saved. A round is never dealt again by a pause in typing, and a file
  half typed is never refused.
- The read-only view of the rules is no longer a page of its own, and the parts file is shown once.
- The studio's bundle holds the whole editor, with its hover, completions, search and menu. It is loaded apart
  from the page, a moment after a project's page opens.
- A project's page no longer empties while code is built, in any mode.
- The preview's two outlines are data read from a project, and the file a project is offered is text the
  studio writes. Both are held by the studio's tests, for every project.
- The checker's options are one set for both files. Neither is given the browser's types, which the board
  SDK's pen makes unnecessary (ADR 0110).
