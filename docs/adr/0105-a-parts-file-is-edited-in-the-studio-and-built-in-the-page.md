# 0105. A parts file is edited in the studio, typed against the engine, and built in the page

Status: Accepted. Builds on ADR 0102 (decision 8, and its open point on how changed parts reach an open
board), ADR 0103 and ADR 0104.

## Context

ADR 0102 left the parts file, the one file of a project that is code, to the agent or the author's own
editor, and said a code editor scoped to it would follow. It also left open how a parts file changed in a
working copy reaches the board: the studio played only parts files whose text it had built, and showed any
other as not built.

Two ways were open for the second: the service builds a changed file and the page loads what it built, or
the page builds it. A service build needs a bundler on the service, a place to serve what it built, and a
round trip on every pause in typing. A parts file is small, imports only the puzzle engine and its own
document, and the page already holds the engine.

## Decision

1. **Code is a mode of a project's page.** It holds one editor, over `parts.ts` and nothing else, beside
   the board. It opens on an invalid project too, as Rules and Ready do, since that is where an invalid
   project is put right.
2. **The editor is typed against the engine that runs the file.** The puzzle engine's own source, as built
   into the studio, is the editor's library, and the document beside the file is typed as itself. The
   browser's own types are left out, so a rule that reaches for the page is an error as it is typed. Type
   errors are shown and listed; they do not stop a build.
3. **The page builds the file.** When typing rests, the text is checked against what a parts file may
   name, its types are stripped, and it is run once with only its two imports in reach:
   `@openseas/puzzle` and `./puzzle.json`, the working copy's document. Its default export must be what
   `rules()` returns. A file that names a clock, chance of its own, a timer or the host, imports anything
   else, does not parse, throws or exports something else builds nothing, and the project is invalid with
   that reason. A file whose text the studio built plays on the built parts, as before.
4. **What is typed is an edit like any other.** It is written to the working copy as one commit once it
   settles, and Save takes it to the pull request. The workspace now writes the parts file, so the files it
   writes are the data files and `parts.ts`.
5. **Nothing built in a page reaches a server.** A round played on it is a studio round. A parts file
   reaches a host only merged, built with the host, after the one test holds it to the same check of what it
   may name and to building in the page to the same parts.

## Consequences

- The open point on changed parts is met: there is no service build and no reload. The studio's bundle
  grows by an editor that loads only when Code is opened.
- The check of what a parts file may name is a list of words, as the engine's own purity lint is. It keeps
  an honest author honest; it is no sandbox, and the page runs only the signed-in owner's own working copy.
- Sprites, Sounds and the chat's agent on a project page are still to come.
