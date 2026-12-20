# openseas

Browser-native, touch-first space pirate puzzle MMO. Spiritual successor to Puzzle Pirates: faithful
mechanics, original everything else. `openseas` is a codename. The game moved from the sea to space
in milestone M7 (ADR 0034): its words, its code, its three.js world and its puzzle boards (pieces
drawn in code, and sounds) are space. ADRs 0001 to 0033 keep the nautical words they were
written in.

## Read first

- `docs/DESIGN.md` is the source of truth for scope and product decisions. Read it before any
  feature work. If code and the design doc disagree, fix one in the same PR.
- `docs/adr/` holds the rationale for every architecture choice. Read the index. Never edit an
  accepted ADR's decision; add a superseding one.
- `docs/BRAND.md` is the brand book: the game's palette, type, shapes, motion, sound and voice
  (ADR 0061, ADR 0062). Read it before drawing, styling or wording anything a player sees. Every
  board, the chrome, the world and the sounds follow it.
- `docs/GLOSSARY.md` holds the game's words and the nautical words they replaced, with the
  identifier for each. Name new things by it, and read older ADRs through it.
- `docs/puzzles/DOMAIN.md` is the puzzle domain guide, the source of truth for what a puzzle is apart
  from any world: its round, depth, judgement, sides and skin, and the two documents that define one.
  Its words are in `docs/puzzles/CONTEXT.md`, and `CONTEXT-MAP.md` says how they meet the game's. Read
  it before shaping or naming anything about a puzzle. It is the target: where the code differs, a
  change to either is made in step with the other.
- `docs/puzzles/` holds a design file for each puzzle the game deals: its role, its rules and scoring,
  its luck and its skills. It changes in the same commit as the puzzle's rules or numbers.
- `docs/prototypes/` holds the prototype puzzles (ADR 0036): sixteen puzzles in the studio, none in
  the game yet (eight of the game's own, and eight early successors: Tractor to Treasure Haul, ADR 0078,
  Refining to Distilling, ADR 0080, Freefall to Treasure Drop, ADR 0081, Showdown to Poker, ADR 0082, Forging to Blacksmithing, ADR 0083, Assembly to Shipwrightry, ADR 0084, Pact to Spades, ADR 0087, and Pouring to Drinking, ADR 0085). Its README says what a prototype is made of and the rules it keeps; each puzzle has
  a design file there that changes in the same commit as its rules or numbers.
- `packages/docs/README.md` says how a puzzle guide is written and how its pictures are captured
  (ADR 0038).

## Non-negotiable rules

1. **The `engine` package is pure.** Zero runtime dependencies. No I/O, timers, `Date`, `Math.random`,
   or global state. All randomness comes from an injected seeded PRNG. Same seed plus same move log
   must always produce the same state. Impurity is a correctness bug (ADR 0003).
2. **The server is the only authority.** The client simulates for feel and streams move logs; the
   server replays with the same engine and derives every score. Never trust a client-reported score.
3. **Nothing is copied from Puzzle Pirates.** No names the original coined, no art, no text, no
   audio. Generic puzzle names are fine (ADR 0001, ADR 0034).
4. **World content is files, not rows.** Outposts, lanes, raider tiers, ship classes live in
   `content` as JSON validated at startup (ADR 0009). Player state lives in Postgres.
5. **Every player-facing string goes through the message table.** English only, but never
   hardcode UI text.
6. **Every piece type is distinguishable without color.** Each kind on a board has a silhouette of its own and is
   told from every other by that alone (`docs/BRAND.md` section 3). Accessibility is not retrofitted.

## Stack

TypeScript, pnpm monorepo, Node 22. Packages: `engine`, `puzzle` (the puzzle engine written in rungs, ADR 0092 to ADR 0096: one loop that runs a whole puzzle document and a flat set of hooks and pays every event from the document, `puzzle()` with a default for every key, numbers as data, parts and `expand`; pure like `engine`, with its own purity lint, and built a rung at a time beside the hand-written engines, which move to it one by one; every solo puzzle the game ships is written on it, held to its shipped engine, ADR 0098, and so is every solo prototype, held to its own, ADR 0099, and the studio plays every one of them on it at `/rungs/<id>`, each on its own page through a mirror, ADR 0097 and ADR 0100), `protocol` (Zod schemas), `content`, `board` (the board SDK a project's board file is written on, ADR 0109 and ADR 0110: `board(document, [parts])`, a part's four hooks `arrange`, `play`, `touch` and `rest`, a scene it paints, the stock parts and the stock board that draws every project with no `board.ts`; no runtime dependency and no clock, timer or chance, with its own purity lint; `mount` runs a board with no screen),
`boards` (the PixiJS boards, each painting its pieces in code from drawings in `boards/data/pieces`, each puzzle's own cues in `boards/data/cues/<puzzle>.json` and the game's in `boards/data/cues.json`, the round runner and server connection both front ends share, ADR 0019, ADR 0062, ADR 0065),
`server` (ws, Drizzle, Better Auth), `client` (the game: Vite, React, the three.js world, ADR 0020), `projects` (a project is a folder `puzzles/<id>/` holding one puzzle whole, its document, rules, skin, words, witness rounds and, where it brings one, its board file, found by reading the folders; this package opens one, holds every folder to valid in one test, and keeps the stock starter a new project is copied from, ADR 0102 to ADR 0104; it also makes a project a puzzle the game deals, Cooling the first, replayed by the server from its document and drawn aboard ship by its own board through `ProjectBoard`, the React wrapper in `boards`, ADR 0106 and ADR 0110, and Gunnery the second, the first on a ticking tempo, ADR 0111), `studio` (the puzzle studio at studio.openseas.online, once the harness, built step by step, ADR 0042: a page a puzzle with its board and a tuning panel built from
`content` and the wire schema, each puzzle alone at `/play/<id>`, every round local, the workspace at home, `/`, a list of every project beside the one picked (ADR 0172), with a page a project at `/projects/<id>`, drawn as the older page for a puzzle is (ADR 0108; the older list of puzzles is at `/legacy`), where every project is played, tuned and edited in a working copy that Save turns into a pull request, on a rail of seven chapters, Round, Board, Deal, Scoring, Judgement, Skin and Code (and under them Files, every file of the project read and never edited, ADR 0169), each drawing what the document declares of its concern with every number under the declaration that reads it, ADR 0146 and ADR 0156, its parts file and its board file each whole in Code, a code editor with a preview that builds the file in the page when it is saved, ADR 0102, ADR 0105 and ADR 0135, its words in Skin by text keys that each say what they are for and whether they are a line or prose, ADR 0140, its skin drawn and voiced there in the older page's Sprites and Sounds editors, ADR 0136, and the chat's agent at work in that working copy, ADR 0137, and the voyage bench for ships and crews, ADR 0027), `studio-server` (the studio's own small service: tester links by id,
the owner's GitHub sign-in, the owner's drafts, Save for their numbers, words and look as a draft pull request, and the chat's agent on a draft's worktree or a project's working copy, ADR 0043, ADR 0045 to 0047, ADR 0049, ADR 0055, ADR 0057, ADR 0059, ADR 0060, ADR 0065 and ADR 0137; the studio works without it), `bots` (the bot runner: bots that play any prototype engine and print its ladder table, `pnpm --filter @openseas/bots ladder <puzzle>`, and that play any project from its document and rules alone and set where its tiers start, `pnpm --filter @openseas/bots starts <id> --write`, a tool the game and the server never load, whose project runner the studio's Measure plays with, ADR 0067, ADR 0144 and ADR 0153), `docs` (the docs site at docs.openseas.online: a static site in four areas, ADR 0101: Domain, the puzzle domain cut into pages from `docs/puzzles/DOMAIN.md`; Guides, the how-tos for writing a puzzle in `packages/docs/content/api`; Reference, only the puzzle, skin and theme documents as typed data in `packages/docs/src/api/schema` and the rules SDK, declared in `packages/docs/content/api/sdk/engine.d.ts` and described in `packages/docs/src/api/sdk`, and the board SDK, its declarations cut from the SDK's own source into `packages/docs/content/api/sdk/board.d.ts` and described in `packages/docs/src/api/board`, with its guide, Drawing the board, among the how-tos (ADR 0116); and Puzzles, one guide per puzzle, its
pictures captured from the real boards in the studio, ADR 0038, ADR 0091).
Postgres. Railway for server, the studio's service and database, Vercel for the game, the studio and the guides as three projects.
Vitest with property-based determinism tests on engines, Playwright smoke on all three front ends.

## Workflow

- Work on a branch, open a PR, the owner reviews and merges. CI must be green before review.
- Follow the milestone ladder in `docs/DESIGN.md` section 5.2. Do not start the next puzzle before
  the current one has shipped to its practice page.
- Property-based determinism tests are written before an engine is wired to the server.
- Record any new architecture decision as an ADR in the same PR.
- Record any deliberate divergence from the original in `docs/DESIGN.md` section 6.
- A prototype puzzle is a whole engine the server verifies, dealt only in the studio, in files of its
  own (ADR 0036). Promoting one into the game is its own ADR and milestone.
- A board change is proven in the studio: its smoke drives every board, on its `/play` page, and must stay green.
  The phone profile runs only tests tagged `@phone`: a board's own "plays alone" test carries the tag, so each
  board is also played at a phone's size. That test also calls `watchDrawn` (`studio/e2e/helpers.ts`): pieces
  drawn in code, no image asked for, and a resize survived. The
  studio is never linked from the game. `boards` is presentation and transport only: nothing in it
  may compute a score, and a studio round may never run on a config the server would refuse.
- A key added to a puzzle's `config` gets one line of description on its wire schema (`.describe()` in
  `protocol`) and a place in the puzzle's `studio/src/tuning/groups/<id>.ts`: the studio's tuning panel is
  built from them, and its tests fail without them.
- A change to a project's `puzzle.json` that is not wording raises its version's minor, and one that moves a kept
  witness round raises its major, each with a line in `history` (ADR 0079, ADR 0143):
  `pnpm --filter @openseas/projects versions origin/main` says what is owed, and CI fails without it.
- A text key added to a project's `puzzle.json` gets a `description`, what its text is and where a player reads it, and a
  `form`, `line` or `prose` (ADR 0140): Words, in Skin, is built from them, and the projects test fails without them.
- A string a puzzle says is keyed `<puzzle>.<name>` in the message table: the studio's Text mode offers every
  such key for rewriting (ADR 0057), and Save writes a draft's rewrites back to the table.
- Every puzzle's content file has a `category`. It is a label for the studio's grid and decides nothing else.
- A piece's drawing is data in `boards/data/pieces/<puzzle>.json`, a cue's voices in the puzzle's own copy,
  `boards/data/cues/<puzzle>.json` (ADR 0065, ADR 0070): the studio's Sprites and Sounds editors change them in a draft and Save writes them. A
  puzzle's `pieces.ts` keeps only what code must say (a footprint, a numeral) and composes the drawings.
- A cue a board newly plays gets its place in `studio/src/assets/cues.ts`: the studio's Sounds list
  shows a puzzle's cues from it (ADR 0062), and its test fails without it.
- Every cue is synthesized, from its definition in `boards/data/cues/<puzzle>.json` or the game's `boards/data/cues.json`, by `docs/BRAND.md` section 8:
  one scale, soft, short. `studio/test/sound.test.ts` and `studio/e2e/sound.spec.ts` fail on one that is not.
  There are no samples and nothing generated lands in the game (ADR 0062).
- Any puzzle work, a new puzzle or a change to one, starts with the `puzzles` skill
  (`.claude/skills/puzzles/SKILL.md`): the rules every puzzle is held to.
- A pull request saved from the studio is a draft holding numbers and the chat agent's edits (ADR 0049). Whoever
  takes it on finishes it by the `puzzles` skill's "Changing a puzzle" before marking it ready.
- A change to `docs/puzzles/DOMAIN.md` is also a change to the docs site: a new section is given a page in
  `packages/docs/src/domain/pages.ts`, and a key added to a document's shape is written once in `packages/puzzle/src/shape.ts`, where its types are read from (ADR 0145), and gets its typed field in the reference,
  `packages/docs/src/api/schema/`. A hook added to the guide's list gets its declaration and its section in the
  rules SDK. The site's tests fail without them.
- A change to the board SDK's types is also a change to the docs site: `pnpm --filter @openseas/docs board-dts` cuts its
  declarations again, and a member or a type added gets its entry in `packages/docs/src/api/board/index.ts`. The site's
  tests fail without them (ADR 0116).
- Every puzzle has a guide in `docs`. A change to a puzzle's rules, scoring or controls re-reads its
  guide in the same PR; a change to how its board looks re-runs its capture
  (`pnpm --filter @openseas/docs capture <id>`). A guide types no tuned number: it reads `content`.
