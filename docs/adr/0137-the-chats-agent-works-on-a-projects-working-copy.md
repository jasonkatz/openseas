# 0137. The chat's agent works on a project's working copy

Status: Accepted. Builds on ADR 0102 decision 7 and supersedes ADR 0108 decision 6, which left the chat
off a project's page until its agent was made generic. The chat itself is ADR 0047, ADR 0055 and
ADR 0060's, unchanged. Numbered 0137: 0122 to 0135 are taken by pull requests open while this is written.

## Context

The older page for a puzzle has a chat in its right-hand column: an agent in a checkout of the
repository that is the draft's own, held to that puzzle's files, each turn a commit on the draft's branch
(ADR 0047). A chat belongs to a draft, a row the service keeps for a puzzle's numbers.

A project has no draft. A person's work on one is a working copy (ADR 0102): the branch
`workspace/<login>/<project>` and a checkout of it that every control on the project's page writes to, a
commit an edit. A project is one folder, `puzzles/<id>/`, so what an agent may write for it is simple to
say. The chat was the last of the older page's tools a project's page did not have.

## Decision

1. **A working copy has a row, and the row is its chats' home.** The `draft` table gains `kind`, `draft`
   or `copy`. A `copy` row stands for one owner's working copy of one project: it names the copy's
   branch, holds the paths the owner has allowed beyond the folder, and is what a chat on the copy names
   as its draft. It is made at the first message and dropped when the copy is discarded. One table, so
   the chat's own tables, its turns, its asks and its meter are as they were. The drafts' routes never
   reach a `copy` row, and an owner may have a draft and a working copy of the same name while a puzzle
   moves into its folder: each keeps its own chats, and a chat with no home is either page's to carry on.

2. **A turn runs in the worktree the workspace writes to.** Not in one of its own: the agent's commit and
   a control's commit are on the one branch, in the one checkout, and Save pushes both. A turn's commit
   is `Chat turn N on <project>`, and reverting a turn is a commit that undoes it, as on a draft.

3. **The worktree is one writer's at a time.** While a turn runs on a working copy, an edit, a Save and a
   discard are answered 409 `busy`. The page keeps an edit it could not write and sends it when the turn
   ends, over what the agent wrote to that file: the person's hand is the later one.

4. **The agent is held to the project's folder.** It may write `puzzles/<id>/` and what is under it, and a
   path the owner allows in the chat, as on a draft. What a command wrote elsewhere is put back when the
   turn ends and put to the owner. It is told it works on a project: the document is where the numbers
   are, so it has no tool for moving a draft's numbers, and edits `puzzle.json` as it edits any file.

5. **Two addresses, beside the workspace's own.** `GET /workspace/:project/chats` lists the owner's chats
   on a project with `home`, the working copy's row, or null. `POST /workspace/:project/chat` sends a
   message, making the working copy and its row if there is none. Everything else about a chat (its
   lines, its stream, stop, revert, allow, rename, delete) is at `/chats/:id`, as it was. A chat's summary
   names its `puzzle` as a string, a project's id among them.

6. **The page's chat is the older page's, sat elsewhere.** `ChatPanel` is cut into the panel and its seat:
   whose chats are listed, where a message goes, what the page knows that goes with it, and what follows
   a turn. The older page seats it on a draft; a project's page on its working copy. On a project's page
   a message carries why the project cannot be played, when it cannot; when a turn ends the page reads
   the working copy again, so the board and every panel show what the agent wrote. Where the chat says
   "draft" or "this puzzle's files" it has words of its own on a project's page, keyed
   `workspace.chat.*`.

7. **The column is the signed-in owner's.** It shows where the service runs a chat and keeps working
   copies, on the right as on the older page, and under the board when Code, Sprites or Sounds take the
   middle. Signed out, or on a service with no chat, a project's page is as it was, and the board has the
   room.

## Consequences

- An agent's edit to `parts.ts` or `board.ts` is built and played in the page as a hand's edit is, when
  the turn ends. Nothing has to be saved or previewed first, which the older page's chat cannot say.
- The page learns of the agent's writes when the turn ends, not as each is made. A long turn shows its
  steps in the chat and its result at the end.
- A message sent while an edit is on its way waits for the edit: the send button is off until it lands.
- `draft` now holds two kinds of row. A query on it that means a draft says so; `drafts.ts` is where they
  all are.
- The agent does not yet know the rounds played on a project's page, as it does on the older one.
