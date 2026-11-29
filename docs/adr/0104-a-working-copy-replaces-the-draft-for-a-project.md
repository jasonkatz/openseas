# 0104. A working copy replaces the draft for a project: a branch from the first change, written as you edit

Status: Accepted. Supersedes, for projects, ADR 0045's draft as a row of overridden numbers and ADR
0046's Save that writes those numbers into a content file. The old pages keep their drafts, links and
Save until each puzzle moves (ADR 0102). Builds on ADR 0102 and ADR 0103.

## Context

A studio draft is a row in the service's database: numbers laid over a puzzle's shipped ones, written
into its content file only when Save runs, on a branch made then. That overlay exists because the studio
could not write the puzzle's source. Under ADR 0103 every control writes a data file of the project, so
the overlay has nothing left to do.

## Decision

1. **A person's work on a project is a working copy: a branch that is theirs for that project**,
   `workspace/<login>/<project>`, cut from the base branch at their first change. There is one per person
   per project. A project they have not changed opens on what is merged, exactly as it stands.
2. **Every edit is written to it as it is made.** The page waits a moment for the next edit, so a value
   typed digit by digit is one write, then sends the file's whole new text with a line saying what
   changed. The service writes it and commits it at once, one commit an edit. Only the files the controls
   own are written: the document, the skin, the words and the witness rounds. The parts file is never
   written by a control.
3. **History is the branch's commits.** Nothing else keeps a draft: no row, no overlay. The service's
   database holds nothing for the workspace.
4. **Save pushes the branch and opens its draft pull request, or brings the open one up to date.** The
   workspace never marks one ready and never merges. Merging publishes: after it, everyone opens the new
   version. Discard closes the pull request and deletes the branch.
5. **New is a working copy too.** A copy under a new id is a new folder on the person's branch for that id,
   committed as its first commit. Until it merges, only they see it, in their home list.
6. **Without a service, or signed out, edits are kept in the browser** and say so. They are written to the
   working copy once one can be made.
7. **Two people do not share a working copy.** Each has their own, and they meet in the repository.
   Sharing a frozen revision as a play link follows this slice.

## Consequences

- The service's routes gain `/workspace` (list and open), `/workspace/:project/files/:file`,
  `/workspace/:project/save` and `DELETE /workspace/:project`, on Save's clone and GitHub App.
- A working copy's clone lives on the service's volume; one lost before a Save loses its unsaved commits.
  Pushing every commit would close that gap at the cost of a push an edit, and is not done yet.
- `StudioMe` says whether the service keeps working copies (`workspace`).
