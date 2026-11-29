# 0101. The studio is a workspace of projects: a puzzle is one folder, and the studio names none

Status: Accepted. The first slice is built: the workspace with Swap as its only project. It begins the
end of ADR 0036's prototypes as a kind, ADR 0042's page per puzzle, ADR 0097 and ADR 0100's mirrors, and
the hand-built board per puzzle, each of which ends puzzle by puzzle in the change that moves that
puzzle, with its own superseding record there. ADR 0102 and ADR 0103 land with this one.

## Context

The studio knows every puzzle in its own code: a page each, a tuning groups file each, presets each, a
hand-built board each in `boards`, a mirror each for the new engine, and a wire schema each in
`protocol`. A puzzle's numbers, drawings, cues, words and design file sit in five places. Adding a
puzzle, or a setting to one, is a change in most of them. A person cannot start a new puzzle in the
studio at all.

The owner asked for the studio to be a generic workspace for any puzzle on the engine, like a document
editor for documents, in which today's puzzles are projects like any other. The design was settled in a
grilling of 24 questions and written up as one standalone document, "The puzzle workspace". This record
keeps its decisions.

## Decision

1. **A project is one puzzle in one folder, `puzzles/<id>/`.** The folder's name is its id and its
   address in the workspace, `/projects/<id>`. It holds the puzzle document (`puzzle.json`), the parts
   file (`parts.ts`), the skin (`skin.json`), the words (`words.json`), its witness rounds
   (`witness.json`, once recorded) and its design file (`design.md`); a guide joins when the docs site
   reads projects. Nothing about a puzzle is kept anywhere else. The test of the design: adding, copying,
   renaming or deleting a puzzle changes nothing outside its folder.
2. **A project holds no board code and no test code.** One board draws every project from its events,
   its document and its skin (`GridBoard` in `boards`, grids today). One test runs over every folder
   (`packages/projects/test/projects.test.ts`): the folder holds only project files, the project is
   valid, the same seed and moves give the same round at every stage, a round replays from its log, the
   deal passes its check, the board drawn from events is the board the round holds, every witness round
   still gives its result, and every kind of piece has a silhouette of its own. A puzzle that seems to
   need a test of its own shows the engine or the domain is missing something. When a puzzle needs
   something the board cannot draw, the board or the skin document grows for every project.
3. **A project is valid or ready, and "prototype" is not a kind.** Valid: its document and parts compose,
   its settings keep their bounds, and a round starts. Ready: it also passes the engine's `ready` and has a
   drawing for every piece its document needs and words for every text key. Every project is listed
   alike, marked with its state. Being dealt is a host's fact: a role in the game's content that names a
   ready project, which lands when the game first deals a project. Nothing in the folder changes.
4. **A new project is always a copy**: of the stock starter (`packages/projects/starter`, a grid, a few
   pieces, a move and an ending, in the stock skin) or of any project, under a new id. The copy's document
   takes the new id and keeps no witness rounds. There is no empty project.
5. **The workspace is for its owner and the logins they allow.** A project's code is trusted: it runs in
   the browser and on the service without a sandbox. Opening the workspace to strangers is a later
   decision.
6. **The workspace's home is the list of projects found by reading the folders.** The studio's build
   bundles every merged project (an `import.meta.glob` over `puzzles/`), so the home list, playing and
   reading work with the service down. Editing and Save need the service.
7. **A project's page keeps the board in the middle in every mode.** The modes are Play, Setup, Tuning,
   Scoring, Text, Rules and Ready. Setup, Tuning and Scoring are built from the document alone (ADR
   0102). Text edits the words. Rules shows the parts, which part answers each hook, and the parts file,
   read-only. Ready shows what the project lacks and records witness rounds. Sprites, Sounds and the chat's
   agent join the page when they are made generic; the old pages keep them until then. On a phone the page
   is the board alone.
8. **Controls write data; a rule of the author's own is code.** Composing stock parts and tuning data is
   done with controls. The parts file is written by the agent or in the author's own editor. A code editor
   scoped to the parts file, typed against the rules SDK, follows this slice.
9. **Tools take a project by id.** `pnpm --filter @openseas/projects ready <id>` and `witness <id>` work
   on any folder and name no puzzle. The bot runner and the docs site's guides and captures move to ids as
   the puzzles they serve become projects.
10. **The order of the work.** First the workspace with Swap as its only project: this record. Then
    Cooling becomes a project and the game deals it, then the game's other five solo puzzles, then the
    thirteen solo prototypes grouped by what they need from the board, each move one change that records
    witness rounds from the old engine, makes the folder, has the host deal it, and deletes the puzzle's
    whole old stack. The four puzzles with more than one seat keep their old stack until the engine has
    seats. Nothing old is deleted in this slice.

### Open points met in this slice

- **How changed parts reach an open board.** Settled for now as far as this slice needs: the studio
  bundles every merged parts file, and a working copy plays on the built parts whose file is the same
  text as its own. A new project copied from another is such a copy until its parts file changes. A
  working copy whose parts file differs from every built one is shown invalid, saying its parts are not
  built. The service building a changed parts file and the board reloading it is still open, and lands
  with the code editor.
- **Witness rounds where the engines differ**, **which version a stored round belongs to**, and **how far
  the plainer look is acceptable** are not met by Swap, and stay open for the step that meets them.

## Consequences

- `puzzles/` is a pnpm workspace package (`@openseas/puzzles`) only so its parts files resolve
  `@openseas/puzzle`; it holds nothing but project folders, a README and its package files.
- `packages/projects` is new: opening a project, its panels, the starter, the one test and the commands.
- `boards` gains the one board, and depends on `@openseas/puzzle` for its events.
- Swap now exists twice: as the project, and as the seven lines in `packages/puzzle/examples` that teach
  the engine and the docs site. The page at `/rungs/swap` stays until the old stack goes.
- The service keeps working copies (ADR 0103) beside drafts, in the same clone.
