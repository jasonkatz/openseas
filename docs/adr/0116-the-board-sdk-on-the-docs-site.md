# 0116. The board SDK on the docs site

Status: Accepted. Adds to ADR 0101, which made Reference only the three documents and the rules SDK. Builds on
ADR 0109 and ADR 0110.

## Context

Six puzzles are drawn by a board file on the board SDK, and the next are being written. What a board file may
call was in the SDK's source and two decision records, and nowhere a reader of the docs site could find it.
The rules SDK is on the site as data held to a declarations file. That file is written by hand, because the
engine it describes is still being built to it. The board SDK is built, so its declarations need no second
copy that could drift.

## Decision

1. **Reference gains the board SDK, as three pages.** A board part (`/reference/board`), a part's context
   (`/reference/board-context`), and its types and functions (`/reference/board-sdk`). They are data, in
   `packages/docs/src/api/board/index.ts`, drawn by the page that draws the rules SDK. A name in a signature
   leads to the board SDK's own definition of it, never the rules SDK's.
2. **What a hook is handed is defined in the hook's section.** The sheet is in `arrange`, the playback in
   `play` and the moves in `touch`, as an event's builder is in `emit`.
3. **The declarations are cut from the SDK's source.** `scripts/board-dts.mjs` writes
   `content/api/sdk/board.d.ts` from `packages/board/src/types.ts` and the few shapes of the puzzle engine a
   board reads. The functions and two shapes are written in the script by hand: a constant's type, and the
   whole puzzle document, which the puzzle object's page already defines. The site's test fails while the file
   is behind the source.
4. **The test holds the pages to the declarations, and the declarations to the game.** Every member, type and
   function declared is documented and nothing else is. Every signature, parameter and return type is as
   declared. Every board file in `puzzles/` compiles against the declarations, and so does every example, as
   the board file it would stand in.
5. **Guides gains one page, Drawing the board,** after Writing rules: the stock board, the one line, a part of
   one's own, and each hook by an example. The front pages of Guides and Reference say a puzzle may bring a
   board file.
6. **A page written after the API area was split has no older address.** `/api/board` leads nowhere, in the
   page and on the host.
7. **`touch` names what it is handed `moves`,** as ADR 0110 decision 3 does. The SDK's type called it `hand`.

## Consequences

- A change to the SDK's types is a change to the docs: the declarations are cut again, and a new member gets
  its entry. CLAUDE.md says so.
- What a host does with a board (`mount`, the painter) is not on the site. It is the game's and the studio's,
  and a puzzle author never calls it.
- The site still names no decision record and no file of the repository in its prose.
