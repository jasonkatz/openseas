# Architecture Decision Records

One file per decision, numbered in the order made. Status is one of Proposed, Accepted,
Superseded (with a link to the successor). Never edit an accepted ADR's decision; write a new one
that supersedes it.

| # | Title |
|---|---|
| [0001](./0001-spiritual-successor.md) | Spiritual successor, not a clone |
| [0002](./0002-typescript-monorepo.md) | TypeScript end to end in a pnpm monorepo |
| [0003](./0003-pure-engine-replay-verification.md) | Pure deterministic engine with server replay verification |
| [0004](./0004-pixi-react-client.md) | PixiJS for game surfaces, React for UI |
| [0005](./0005-node-ws-realtime.md) | Node with plain `ws` for realtime, no game framework |
| [0006](./0006-postgres-drizzle.md) | Postgres via Drizzle ORM |
| [0007](./0007-better-auth-guest-first.md) | Better Auth with guest-first anonymous accounts |
| [0008](./0008-railway-vercel-hosting.md) | Railway for server and database, Vercel for client |
| [0009](./0009-world-content-as-files.md) | World content as versioned JSON files, not database rows |
| [0010](./0010-single-ship-acquisition-path.md) | One ship acquisition path to make gating a config change |
| [0011](./0011-puzzles-first-build-order.md) | Puzzles first, each on a solo practice page |
| [0012](./0012-source-exports-tsx-runtime.md) | Workspace packages export TypeScript source; the server runs on tsx |
| [0013](./0013-cd-platform-git-integrations.md) | Continuous deployment through the hosts' Git integrations, verified from CI |
| [0014](./0014-cd-pipeline-in-actions.md) | One Actions pipeline deploys Railway, then Vercel |
| [0015](./0015-puzzle-registry.md) | One puzzle registry drives every engine; timed engines carry their clock in the move log |
| [0016](./0016-ci-built-previews.md) | PR previews are built in CI and deployed to the production Vercel project |
| [0017](./0017-railway-environment-per-pull-request.md) | Every pull request gets its own Railway environment, created from CI |
| [0018](./0018-one-experience-and-a-puzzle-harness.md) | The game is one graphical experience; the puzzle practice pages become a separate harness |
| [0019](./0019-boards-package-and-harness-bench.md) | One `boards` package draws for both applications; the harness is a bench around it |
| [0020](./0020-three-js-world-with-boards-over-it.md) | The world is a three.js scene; the PixiJS boards open over it in one frame |
| [0021](./0021-sea-battle-as-the-captains-board.md) | Sea Battle is the captain's board: a turn-commit engine with the brigand inside it |
| [0022](./0022-swordfight-melee-routed-by-the-server.md) | Swordfighting is one board per pirate; the server routes a melee's attacks as vouched moves |
| [0023](./0023-deckhands-in-the-ship-reducer.md) | Deckhands: AI crew live inside the ship reducer and produce output, not play |
| [0024](./0024-ship-boards-handed-back-after-a-missing-move.md) | A ship's board is handed back after a missing move, not thrown out |
| [0025](./0025-crews-in-memory-over-postgres.md) | Crews: a lasting band with a flag, held in memory over Postgres |
| [0026](./0026-linking-keeps-the-accounts-pirate.md) | Linking a guest: a returning account keeps its own pirate, and we retire the guest |
| [0027](./0027-voyage-bench-sails-the-engines-as-the-server-does.md) | The voyage bench sails a ship through the engine's reducers, wired as the server wires them |
| [0028](./0028-standing-is-earned-in-the-game.md) | Standing is earned in the game; the harness records rounds and rates each one's performance |
| [0029](./0029-harness-bilging-plays-a-lone-ships-bilge.md) | The harness plays Bilging against a lone ship's bilge, and a bilge never reads dry |
| [0030](./0030-booty-weighs-what-the-ship-received.md) | Booty weighs what the ship received, and each station has its own turn cap |
| [0031](./0031-shared-puzzle-sprite-atlases.md) | Shared sprite atlases with code-drawn geometry, marks and procedural fallback |
| [0032](./0032-walking-is-cosmetic-and-relayed.md) | Walking is cosmetic: each client paths the same grid, and the server only relays where a pirate walks to |
| [0033](./0033-pirate-look-and-earned-titles.md) | A pirate's look and titles: content ids on the pirate, titles earned once and kept |
| [0034](./0034-space-setting.md) | The game moves to space: a reskin with the mechanics frozen |
| [0035](./0035-no-island-no-boat.md) | No island and no boat: a cratered rock, and a hull that is cut away aboard |
| [0036](./0036-prototype-puzzles.md) | Prototype puzzles: whole engines the server verifies, dealt only on the harness |
| [0037](./0037-prototype-sprite-atlases.md) | Prototype boards draw from sprite atlases through the kit, with the code-drawn art as fallback |
| [0038](./0038-puzzle-guides-site.md) | Puzzle guides: a static site with one guide per puzzle, its pictures captured from the real boards on the harness |
| [0039](./0039-five-tiers-and-a-live-pace.md) | Five tiers, and every board's HUD shows the tier being played at |
| [0040](./0040-generated-art-and-sound-from-briefs.md) | Puzzle sprites and sounds are generated from briefs in the repository; the owner picks every take |
| [0041](./0041-sampled-sounds-over-synthesized-cues.md) | A board plays its puzzle's picked samples, with the synthesized cues as the fallback |
| [0042](./0042-the-harness-becomes-the-puzzle-studio.md) | The harness becomes the puzzle studio: live tuning, an agent on a worktree, and tester links |
| [0043](./0043-the-studio-service-starts-with-tester-links.md) | The studio's service starts with tester links: a signed cookie, a schema of its own, and no agent yet |
| [0044](./0044-the-studio-lives-at-studio-openseas-online.md) | The studio lives at studio.openseas.online |
| [0045](./0045-drafts-are-kept-by-the-studio-service.md) | Drafts are kept by the studio's service, and an address's numbers are never saved unasked |
| [0046](./0046-save-writes-a-drafts-numbers-to-a-pull-request.md) | Save writes a draft's numbers to a branch and a draft pull request, with no agent |
| [0047](./0047-the-chat-runs-an-agent-the-service-holds-to-the-puzzle.md) | The chat runs an agent as its own user, behind the service's proxy, under one spend cap |
| [0048](./0048-services-run-under-tini-and-shut-down-within-a-deadline.md) | The services run under tini, and shut down within a deadline |
| [0049](./0049-save-ends-at-the-draft-pull-request.md) | Save ends at the draft pull request: the checklist is a developer's to finish |
| [0050](./0050-a-frame-or-a-cue-can-be-swapped-on-a-running-board.md) | A frame or a cue can be swapped on a running board, and the studio lists every one |
| [0051](./0051-takes-are-kept-in-a-railway-bucket-by-their-hash.md) | Takes are kept in a Railway bucket under their hash, in the form they would be committed in |
| [0052](./0052-a-pick-is-the-drafts-and-a-tester-link-carries-it.md) | A pick is the draft's: kept with its numbers, frozen in a tester link, and loaded by `/play` |
| [0053](./0053-a-picked-frame-ships-as-its-own-image-and-save-places-picks.md) | A picked frame ships as its own image over the atlas, and Save places a draft's picks as their takes' bytes |
| [0054](./0054-each-frame-is-a-file-and-the-build-packs-the-atlas.md) | Each frame is a file of its own, and the build packs every puzzle's atlas |
| [0055](./0055-the-chat-is-told-as-it-happens.md) | The chat is told as it happens: a stream over the rows, replies read as markdown, and a turn that fails says why |
| [0056](./0056-the-studio-is-laid-out-as-a-design-tool.md) | The studio's page is laid out as a design tool: a top bar, a rail of modes, one panel |
| [0057](./0057-a-draft-rewrites-its-puzzles-strings.md) | The studio's Text mode: a draft rewrites its puzzle's strings, and a puzzle has a category |
| [0058](./0058-the-studios-chrome-has-a-look-of-its-own.md) | The studio's chrome has a look of its own: floating panels, teal for what acts, amber for what changed |
| [0059](./0059-the-meter-counts-what-each-api-billed.md) | The meter counts what each API says it billed, and the generation scripts go through the proxy |
| [0060](./0060-a-draft-has-many-chats-and-a-chat-outlasts-its-draft.md) | A draft has many chats, a chat outlasts its draft, and the page lists them |
| [0061](./0061-the-game-looks-lo-fi-and-minimalist-by-a-brand-book.md) | The game looks lo-fi and minimalist, by a brand book: one palette, one typeface, no frame, no marks |
| [0062](./0062-pieces-are-drawn-in-code-and-cues-stay-synthesized.md) | Pieces are drawn in code and cues stay synthesized: the generated sprites and sounds retire |
| [0063](./0063-stored-sprite-picks-and-takes-are-read-and-ignored.md) | Stored sprite picks and sprite takes are kept, read and ignored |
| [0064](./0064-stored-sound-picks-and-takes-are-read-and-ignored-and-the-beats-sound-stands-alone.md) | Stored sound picks and takes are kept, read and ignored, and the beat's sound stands alone |
| [0065](./0065-pieces-and-cues-are-data-the-studio-edits.md) | Pieces and cues are data the studio edits: a Sprites editor, a Sounds editor, and Save writes both |
| [0066](./0066-a-puzzle-is-learned-on-a-ladder-of-stages.md) | A puzzle is learned on a ladder of stages, forward only, and only the whole puzzle counts |
| [0067](./0067-the-bots-live-in-the-repository.md) | The bots live in the repository and play any prototype through one seam, printing its ladder table |
| [0068](./0068-the-board-plays-from-every-mode-and-a-panel-can-open-wide.md) | The board plays from every mode on a transport bar, and a mode's panel can open wide over the middle |
| [0069](./0069-rating-is-a-mode-of-its-own.md) | Rating is a mode of its own, beside Scoring |
| [0070](./0070-each-puzzle-has-its-own-copy-of-its-cues.md) | Each puzzle has its own copy of its cues; the beat stays the game's alone |
| [0071](./0071-the-beat-is-each-puzzles-own-too.md) | The beat is each puzzle's own too; its pulse stays the same on every board |
| [0072](./0072-a-round-keeps-one-difficulty-and-the-stage-sets-it.md) | A round keeps one difficulty, and the stage sets it: no ramp within a round |
| [0073](./0073-motion-is-the-skins-and-the-puzzle-names-its-moment.md) | Motion is the skin's, and the puzzle names its moment: events carry board changes, and the board settles before the next touch |
| [0074](./0074-a-stage-only-switches-layers.md) | A stage only switches layers: its round length, settings and tier starts are the whole puzzle's |
| [0075](./0075-a-puzzle-declares-its-deal.md) | A puzzle declares its deal: draws on streams of their own, checks that always pass, and secrets |
| [0076](./0076-stand-ins-are-four-types-on-two-dials.md) | Stand-ins are four types on two dials, the same for every puzzle |
| [0077](./0077-a-theme-is-a-document-its-skins-read.md) | A theme is a document its skins read: a palette and type they name, and the cues and motion they copy |
| [0078](./0078-treasure-hauls-successor-starts-as-a-prototype.md) | Treasure Haul's successor starts as a prototype: Tractor, dealt only in the studio |
| [0079](./0079-a-puzzle-has-a-version-and-a-judged-round-is-final.md) | A puzzle has a version, `major.minor`, and a judged round is final: the major marks a change to how a round replays |
| [0080](./0080-distillings-successor-starts-as-a-prototype.md) | Distilling's successor starts as a prototype: Refining, dealt only in the studio |
| [0081](./0081-treasure-drops-successor-starts-as-a-prototype.md) | Treasure Drop's successor starts as a prototype: Freefall, dealt only in the studio, against a rival in the engine |
| [0082](./0082-pokers-successor-starts-as-a-prototype.md) | Poker's successor starts as a prototype: Showdown, dealt only in the studio, against rivals in the engine at a fixed limit |
| [0083](./0083-blacksmithings-successor-starts-as-a-prototype.md) | Blacksmithing's successor starts as a prototype: Forging, dealt only in the studio |
| [0084](./0084-shipwrightrys-successor-starts-as-a-prototype.md) | Shipwrightry's successor starts as a prototype: Assembly, dealt only in the studio |
| [0085](./0085-drinkings-successor-starts-as-a-prototype.md) | Drinking's successor starts as a prototype: Pouring, with its rivals in the engine |
| [0087](./0087-spades-successor-starts-as-a-prototype.md) | Spades' successor starts as a prototype: Pact, dealt only in the studio, with a partner and two rivals the engine plays, a hand never scoring below zero |
| [0088](./0088-a-puzzles-rules-are-hooks-on-one-round-loop.md) | A puzzle's rules are hooks on one round loop: three required, a default for every other, and the engine plays the seats no player holds |
| [0090](./0090-the-engine-keeps-the-table.md) | The engine keeps the table: holders, the wait, phases, places and sight, accounts and the placing are declared in the document and kept by the engine, on ADR 0088's loop |
| [0091](./0091-the-docs-site-covers-the-domain-the-api-and-the-guides.md) | The docs site covers the domain, the API and the guides: three areas on one static site that stands on its own, the domain pages cut from the one guide, a guide now at `/guides/<id>` |
| [0092](./0092-a-puzzle-is-written-in-rungs.md) | A puzzle is written in rungs: every key of the document has a default, a puzzle is built from parts merged into one document and one set of hooks before a round starts, and nothing is hidden (`expand`, `explain`). Valid (plays in the studio) is split from ready (may be promoted); the loop holds the deal's check and `onFallback` is a hook; the new engine is a new package, `@openseas/puzzle`; a new reducer is its own ADR |
| [0093](./0093-the-loop-pays-from-data-and-banks-once-a-move.md) | The loop pays from data and banks once a move: a condition is one comparison, points are kept exact and rounded down once at Close, a hook reads the score, the streak, the step and what is pending, state is what a hook gives back, and time is in the log |
| [0094](./0094-depth-is-said-on-events.md) | Depth is said on events: a part in a stage is a layer, a hook may ask whether a layer is on, a gauge, a stat and a task are set, opened and finished on an event, and a check during play hands the rules the board as it stands. Paths plays beside Salvage at every stage | Accepted |
| [0095](./0095-a-ticking-puzzle-runs-its-ticks-from-the-log.md) | A ticking puzzle runs its ticks from the log: ticks are counted from 1 and never logged, a move follows every tick due by its time, terrain is changed and a map laid on an event, the loop keeps a bag, and a streak may count events | Accepted |
| [0096](./0096-promotion-is-one-command.md) | Promotion is one command: `ready` says what a puzzle lacks, a puzzle keeps witness rounds beside its source, `promote` writes the document once, and `rules(document, parts)` is a promoted puzzle with nowhere to write a number | Accepted |
| [0097](./0097-a-shipped-board-plays-on-the-new-engine-through-a-mirror.md) | A shipped board plays on the new engine through a mirror: a `PuzzleDef` whose round is the new engine's and whose state is the shape the shipped board draws, so Cooling, Paths and Gunnery play on their shipped pages, held state for state to the shipped engines | Accepted |
| [0098](./0098-every-solo-puzzle-is-written-on-the-new-engine.md) | Every solo puzzle is written on the new engine: Plating, Engines and Navigation join, each held to its shipped engine; the engine gains a ring board and signals in, and Cooling takes the ship's heat as the signal `level` | Accepted |
| [0099](./0099-the-prototypes-are-written-on-the-new-engine.md) | The prototypes are written on the new engine: thirteen join, each held to its own engine, two with computer rivals played inside the move; a multiplier's table may be read at a field of the event | Accepted |
| [0100](./0100-every-solo-puzzle-plays-on-the-new-engine-through-a-mirror.md) | Every solo puzzle plays on the new engine through a mirror: Engines, Plating, Navigation and thirteen prototypes at `/rungs/<id>`, each held to its own engine state for state | Accepted |
| [0101](./0101-the-docs-site-has-four-areas.md) | The docs site has four areas: Domain, Guides for the how-tos, Reference for only the documents and the rules SDK, and Puzzles for a page per puzzle; every old address still arrives | Accepted |
| [0102](./0102-the-studio-is-a-workspace-of-projects.md) | The studio is a workspace of projects: a puzzle is one folder, `puzzles/<id>/`, drawn by one board and checked by one test; a project is valid or ready; a new one is a copy; the first slice is the workspace with Swap as its only project | Accepted |
| [0103](./0103-a-projects-numbers-are-in-its-document-from-the-first-day.md) | A project's numbers are in its document from the first day, and each setting describes itself: the panels are built from the document, and a project has no wire schema or tuning groups. Supersedes ADR 0092 decision 4 for projects | Accepted |
| [0104](./0104-a-working-copy-replaces-the-draft-for-a-project.md) | A working copy replaces the draft for a project: a branch from the first change, each edit one commit, Save to a draft pull request. Supersedes ADR 0045's draft and ADR 0046's Save for projects | Accepted |
| [0105](./0105-a-parts-file-is-edited-in-the-studio-and-built-in-the-page.md) | A parts file is edited in the studio, typed against the engine, and built in the page: Code is a mode of a project's page, a rule may import only the engine and its document, and nothing built in a page reaches a server | Accepted |
| [0106](./0106-the-game-deals-a-project-from-its-folder.md) | The game deals a project from its folder: Cooling is the first, replayed by the server with its document, its heat the signal `level`, drawn aboard ship on the one board, and its old engine, board, content numbers and studio page gone | Accepted |
| [0107](./0107-the-one-board-draws-terrain-from-the-skin.md) | The one board draws terrain from the skin, each terrain a tint and an edge so it reads without colour, and Cooling's heat line is the terrain `hot` | Accepted |
| [0108](./0108-the-studio-opens-on-the-workspace.md) | The studio opens on the workspace, and a project's page is drawn as the older page is: `/` is the list of projects, the older list of puzzles is at `/legacy`, and a project's page wears the older page's bar, rail, panel, device and transport. Supersedes ADR 0102 decision 6 for where the workspace's home is | Accepted |
| [0109](./0109-a-project-may-bring-its-own-board.md) | A project may bring its own board, written on a board SDK: events in and moves out, a scene the SDK paints, four hooks a part, one test for every board, and Cooling the pilot | Accepted |
| [0110](./0110-the-board-sdk-as-built.md) | The board SDK, as built: the package `board` and a project's `board.ts`, a part's four hooks and what each is handed, five gestures the keys make too, three stock parts and the stock board, the skin's `motion.lengths`, a preview that stops where luck comes in, and Cooling's board as the pilot | Accepted |
| [0111](./0111-gunnery-dealt-from-its-folder-on-a-ticking-tempo.md) | Gunnery is dealt from its folder, the first project on a ticking tempo: time passing alone is a log entry, a terrain look may be a drawing with one for each state, its board file lays arrows on the board SDK, and its old engine, board, content numbers and studio page are gone | Accepted |
| [0112](./0112-overload-as-a-project-a-stock-gauge-and-counted-drawings.md) | Overload as a project beside its prototype, held to its example: a drawing may show a count by a mark, `gauge(id)` is a stock part, and a length a part asks for holds on a tick | Accepted |
| [0113](./0113-reactor-as-a-project-and-an-arrow-key-as-a-swipe.md) | Reactor as a project beside its prototype, held to its example, its ports painted on a canvas round the grid; and an arrow key no part takes as a point is a swipe that way, so a move that names no place is made by keys | Accepted |
| [0114](./0114-forging-as-a-project-and-a-strike-that-says-its-reach.md) | Forging as a project beside its prototype, held to its example: its strike reports where the press may land next, so its board rings those spots without working the rules out again | Accepted |
| [0115](./0115-tractor-as-a-project-and-a-drawing-by-kind-and-state.md) | Tractor as a project beside its prototype, held to its example, its swap made a pair at a time up and down; and a piece of a family that has named states wears a drawing for each kind in each state | Accepted |
| [0116](./0116-the-board-sdk-on-the-docs-site.md) | The board SDK on the docs site: a reference of three pages drawn as the rules SDK's are, its declarations cut from the SDK's own source and every board file compiled against them, and a guide, Drawing the board | Accepted |
| [0117](./0117-scanner-as-a-project-and-a-press-held-as-a-gesture.md) | Scanner as a project beside its prototype, held to its example, its fog worked out by its board from the numbers on it; a press held on a place is a gesture, `hold`, Shift with Enter by the keys; and a canvas writes in the theme's type | Accepted |
| [0118](./0118-freefall-as-a-project-and-a-board-that-paints-its-own-pieces.md) | Freefall as a project beside its prototype, held to its example, its drop reporting the way down; a field placed with `pieces: false` is painted by its board, and a canvas paints the skin's drawings with `frame.draw`, sized, turned or mirrored | Accepted |
| [0119](./0119-a-run-of-one-event-plays-together-and-a-change-waits-its-turn.md) | A run of one event in a move's entry plays together, so a board dealt a cell at a time comes in as one; `playback.changes({ after })` holds a change back by its place, and Overload's chain says its order and bursts one at a time; the studio's list keeps the projects it has opened | Accepted |
| [0120](./0120-pouring-as-a-project-and-a-hand-as-a-zone-that-takes-touches.md) | Pouring as a project beside its prototype, held to its example, its hand said by an event; a zone takes touches as two gestures, `pick` and `carry`; and `rest` is handed the moves, so a board marks where a piece in hand may go before any touch | Accepted |
| [0121](./0121-assembly-as-a-project-and-a-blueprint-that-says-its-parts.md) | Assembly as a project beside its prototype, held to its example: a blueprint that comes into the tray says where it wants each kind of part, its tray is a zone, and its board asks the rules whether a blueprint fits | Accepted |
| [0122](./0122-refining-as-a-project-and-a-field-whose-columns-drop.md) | Refining as a project beside its prototype, held to its example tick for tick; a field's columns may drop, so a honeycomb is drawn and touched by the SDK, and where a piece travels to is read when its changes are asked for | Accepted |
| [0123](./0123-racks-as-a-project-and-a-crate-that-says-its-cells.md) | Racks as a project beside its prototype, held to its example: a crate that is hung says its cells an event each, the folder lists its moves and hints, its crate is a zone that moves with it, and the keys test tries a move that names no place from the top row | Accepted |
| [0124](./0124-cutting-as-a-project-and-a-piece-that-says-its-corners.md) | Cutting as a project beside its prototype, held to its example: a mixed piece that comes onto the table says its number and its corners, and a cut is said by the two cells it runs between | Accepted |
| [0125](./0125-deflectors-as-a-project-and-a-shot-that-says-its-rays.md) | Deflectors as a project beside its prototype, held to its example tick for tick: an emitter and a target say where they stand, a shot says the way each beam went a ray each, the board draws the shot it asks the rules for, and the keys test walks an arrow to the edge | Accepted |
| [0126](./0126-tug-as-a-project-and-a-flick-the-board-asks-about.md) | Tug as a project beside its prototype, held to its example: the SDK draws its pods, blocks and clamp, a skin's key may hold an underscore, the board asks the rules where a flick ends, and the keys test tries Enter on a cell and then an arrow | Accepted |
| [0127](./0127-salvage-as-a-project-and-a-press-that-crosses.md) | Salvage as a project beside its prototype, held to its example, the first folder in layers: the SDK says `cross` each time a press comes onto the middle of another place, so a board reads a line a place at a time, and the board asks the rules whether a line may close | Accepted |
| [0128](./0128-engines-as-a-project-beside-the-game.md) | Engines as a project beside the game's own engine and board, held to its example and not yet dealt by the game: the rules say which pairs wait, the board aims a pair at a cell and asks the rules whether it may rest there, and the keys test may turn what is in hand first | Accepted |
| [0129](./0129-navigation-as-a-project-and-a-ring-board-unrolled.md) | Navigation as a project beside the game's own, held to its example: a board of rings is drawn unrolled, a ring a row, the board turns the rows over itself so stars fall down, the rules say which star falls, and the keys test may walk the cursor to a cell and then press an arrow | Accepted |
| [0130](./0130-plating-as-a-project-and-a-tray-the-rules-describe.md) | Plating as a project beside the game's own, held to its example: the rules describe each plate dealt to the tray, cells and all, so the board keeps no shapes, a weld says which way its plate was brushed, the rules list the welds that waste nothing, and the keys test tries the first few moves listed | Accepted |
| [0135](./0135-rules-and-board-are-modes-with-an-editor-and-a-preview.md) | Rules and Board are modes, each an editor with a preview, built when the file is saved: `parts.ts` and `board.ts` each in a mode of its own, a preview of the parts and hooks or of the board's parts and scene, nothing typed reaching the board before a save, one editor kept and made ready ahead, and a page that stands while its code is built. Supersedes ADR 0105 decision 1 and its building as the typing rests | Accepted |
| [0136](./0136-sprites-and-sounds-edit-a-projects-skin.md) | Sprites and Sounds edit a project's skin, and a skin's cues are heard: the older page's two editors on a project's page, writing `skin.json`, which gains `cues` and `events`; a cue is copied from the theme, reads `step` and `size`, and the page plays it as its event is seen | Accepted |
| [0137](./0137-the-chats-agent-works-on-a-projects-working-copy.md) | The chat's agent works on a project's working copy: a row of its own kind is its chats' home, a turn runs in the worktree the workspace writes to and is held to the project's folder, an edit waits while one runs, and the older page's chat is seated on a project's page. Supersedes ADR 0108 decision 6 | Accepted |
| [0138](./0138-a-projects-page-opens-wide-and-drives-its-rounds-clock.md) | A project's page opens every panel wide, drives its round's clock, and marks what is changed: every mode but Play and Ready opens over the middle by the older page's switch, key and motion, at one width with one edge to drag, shared with Rules and Board, so the board stands still as the rail is turned; a ticking round's clock is held, stepped and sped from the transport bar, under the older page's veil; a setting or a word changed from merged is marked on its row, put back by a button and dotted on the rail; Setup, Tuning, Scoring and Text have a search | Accepted |
| [0139](./0139-a-projects-page-rates-in-a-mode-of-its-own-and-scoring-is-what-pays.md) | A project's page rates in a mode of its own, and Scoring is what pays: Rating follows Scoring on the rail with the tier starts on a scale; every folder's settings are regrouped by what they decide; a panel cuts tempo into the round's length, in Setup, and its pace, in Tuning, by what an ending reads; and Scoring stands each payout, multiplier and the streak with the settings that size it. Supersedes ADR 0102 decision 7's list of modes | Accepted |
