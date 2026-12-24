# openseas — Design Document

`openseas` is a working codename. The real name is decided when art direction lands.

This document records every product and architecture decision made before the first line of
code. It is the source of truth for scope. When code and this document disagree, fix one of them
in the same PR. Rationale for the major technical choices lives in [`adr/`](./adr/).

**The setting moved from the sea to space** in milestone M7 (5.2, ADR 0034), and this document
describes the space game throughout. Only history still shows the sea: it keeps its own words (ADRs 0001 to
0033, and the "Original" column of section 6). [`GLOSSARY.md`](./GLOSSARY.md) maps every former
word to its replacement.

## 1. Vision

A browser-native, touch-first space pirate puzzle MMO in the spirit of Puzzle Pirates. Crews of
pirates fly a ship together through one star system. Each pirate runs a duty puzzle whose output
drives the shared ship through a turn-based space battle against raiders; then the crew boards and
fights for plunder. The tone is a whimsical, scrappy frontier: duct-taped ships and cozy outposts.

**What it is**

- A spiritual successor. Mechanics are faithful where they are good. Names, art, text, and audio
  are original. Nothing is copied from the original game.
- Built for a small live community of friends first. Dozens to low hundreds of concurrent players
  is the design point.
- Strictly free. No currency purchases, no subscriptions. The architecture leaves room for
  cosmetics later but nothing is built for them now.

**What it is not**

- Not a rule-exact clone, and not a redesign. See "Default stance on rules" below.
- Not a persistent player economy in v1. Shoppes, commodities, and trade are a stated phase 3 goal.

## 2. Legal distance

Puzzle Pirates is a live trademarked product. The distance we keep:

- Original game name, original art, original text, original audio.
- Puzzle names are generic terms: Cooling, Engines, Plating, Gunnery, Navigation, Space Battle and
  Swordfighting (ADR 0034). Anything the original coined gets an original name.
- Special pieces and other coined terms are renamed.
- The space words also avoid terms coined by other well-known games and shows.
- Differences from the original are documented deliberately as they arise, in this document.

## 3. Scope

### 3.1 Puzzles in v1 (the pillage loop)

| Puzzle | Role | Rated against |
|---|---|---|
| Cooling | Duty: vents the ship's heat | The puzzle |
| Engines | Duty: generates movement tokens | The puzzle |
| Plating | Duty: repairs hull damage | The puzzle |
| Gunnery | Duty: loads turrets | The puzzle |
| Navigation | Duty: token bonuses and space battle advantages | The puzzle |
| Space Battle | Captain's game: ship versus ship on a grid | Head to head |
| Swordfighting | Boarding fight: team versus team | Head to head |

Explicitly later: Rigging, Treasure Haul, Rumble, all crafting puzzles, parlor games, Treasure Drop.
Treasure Haul's successor, Tractor, is built early as a prototype in the studio (ADR 0078); its role,
the haul after a won fight, stays later. Distilling's successor, Refining, is built early the same
way (ADR 0080); crafting, its role, stays later. Treasure Drop's successor, Freefall, is built early
the same way (ADR 0081), and so are Poker's, Showdown (ADR 0082), and Spades', Pact (ADR 0087); a
parlor game between people stays later. Blacksmithing's successor,
Forging, is built early the same way too (ADR 0083); crafting stays later for it as well.
Shipwrightry's successor, Assembly, is built early the same way (ADR 0084); its role, building a
ship in a shipyard, stays later with the other crafting puzzles.
Drinking's successor, Pouring, is built early the same way (ADR 0085); a game between pirates at an
outpost's bar, its role, stays later with the parlor games.

Eight puzzles of the game's own design are prototypes in the studio (3.12, ADR 0036). None is in
v1, and none has a role in the game until it is chosen for one.

### 3.2 Default stance on rules

Rule-faithful scoring and mechanics, with modern feedback, onboarding, and input affordances
layered on top. Redesign only when a puzzle is demonstrably broken in playtesting, decided case by
case. Gunnery is the puzzle most likely to invoke this clause.

### 3.3 Puzzle designs

Each puzzle below lists its faithful core and the quality-of-life additions agreed for v1. No duty
puzzle has undo. How each was built, how it scores and how it is played is in its design file in
[`puzzles/`](./puzzles/README.md), one file a puzzle, which changes in the same commit as its rules or
numbers.

**Cooling.** A 6 wide by 12 tall board of pieces. Swap two horizontally adjacent pieces. Matches of
3 or more clear; the pieces below rise and new pieces enter from the bottom. Combos and
multi-clears score higher. The heat line rises as
the ship runs hot. Special pieces (equivalents of the original's crab, pufferfish, and
jellyfish, renamed) ship in v1 because they define the skill ceiling. QoL: match preview on hover
or touch-hold, a combo meter, tap-then-tap or drag-swap on touch; on desktop a click swaps the
hovered pair outright.

Design as built: [`puzzles/cooling/design.md`](../puzzles/cooling/design.md), in its project folder (ADR 0106).

**Engines.** Falling pieces you steer and rotate into a board, clearing by forming groups and
chaining through the board's structure. Performance feeds movement tokens per turn. QoL: ghost
piece showing landing position, next-piece preview, swipe-to-move and tap-to-rotate on touch.

Design as built: [`puzzles/engines.md`](./puzzles/engines.md).

**Plating.** Polyomino pieces offered from a queue, placed to seal breaches in the hull plating. Tighter
fills with fewer gaps score higher and feed repair output. QoL: drag-and-drop with snap and a
rotate button, valid-placement highlight, swap between offered pieces.

Design as built: [`puzzles/plating.md`](./puzzles/plating.md).

**Gunnery.** Route cells, sabots and slugs through a column board into turrets in the
right order to load them. Correct loads feed turret readiness. QoL: per-turret load-order
indicator, highlight of which drop completes a load. Flagged for possible redesign after
playtesting.

Design as built: [`puzzles/gunnery/design.md`](../puzzles/gunnery/design.md), in its project folder (ADR 0111).

**Navigation.** Arrange and shift pieces to reproduce a target constellation. Completed patterns
grant token bonuses and space battle advantages. QoL: target overlay toggle, progress meter.

Design as built: [`puzzles/navigation.md`](./puzzles/navigation.md).

**Space Battle.** Square grid with asteroids and solar current arrows. Per-turn move token pool from Engines
(left, forward, right). Up to four moves queued per turn. Simultaneous resolution with collision
and current rules. Turret fire placed left or right per move segment. Damage from hits. The captain
plays it on a landscape board. Raider AI chooses moves from a scripted policy with difficulty
tiers. The ruleset is a pure reducer shared by server, client preview, and AI.

Design as built: [`puzzles/battle.md`](./puzzles/battle.md).

**Swordfighting.** Puyo-style falling colored pairs on each pirate's board. Groups clear; cleared
groups send breaker blocks to opponents' boards. Team mode distributes each side's attacks. QoL:
incoming-attack preview, swipe controls. Ships after the duty puzzles; the first playable pillage
resolves boarding with a stub.

Design as built: [`puzzles/swordfight.md`](./puzzles/swordfight.md).

### 3.4 Ship and voyage model

- **Turn clock.** The ship runs on a fixed turn, initially 10 seconds, tuned in playtests. Each
  turn: Engines output becomes movement tokens, Gunnery output loads turrets, Cooling output vents
  heat, Plating output repairs damage, Navigation output grants token bonuses and space battle
  advantages. Heat and damage degrade speed. The space battle board resolves once per turn.
- **Ownership.** Ships are owned by individual pirates. Crews are the social unit and the invite
  list. Every new pirate receives a starter skiff as a zero-cost grant through the single ship
  acquisition path (shipyard purchase). Future gating raises the grant's requirements or price via
  content config; it is never a code change.
- **Ship classes.** Skiff only in v1. Ship class is a content table.
- **Captaincy.** The owner is captain by default and can hand the helm to anyone aboard.
  Permissions for taking a ship out without its owner are a later feature.
- **Crew size.** A pirate can fly alone. Unstaffed stations produce nothing. Raider difficulty is
  a per-encounter tier, not scaled to crew size, in v1. The game is tuned for crews of 3 to 5.
- **Bots.** A ship that launches with fewer aboard than its class's `minCrew` (four on a
  skiff) boots up bots to make up the number: AI crew who take the open stations the class
  lists for them, in order (drive, heat sinks, patch bay, turrets; never the nav console). A bot plays
  no board: each turn its station's output is a passable roll between `botOutput.min` and `.max`
  percent of par from the ship's PRNG, so a replay reproduces it (ADR 0023). A pirate may take
  any bot's station at any time; the bot steps aside and, after `botRestTurns` turns so
  the pirate settles in, works the next open station it will, or waits on deck for one. The
  captain can also order a bot to any of those four stations, never the nav console, or
  stand it down; another bot there steps aside, a pirate there never does. A pirate
  boarding a full ship relieves a bot. Bots never have the helm, never drop, earn no
  plunder, and are powered down when the ship docks or the last pirate leaves. They are small
  maintenance robots with names of their own: a bot's name from `names.json` and a unit number
  ("Gasket-7"), which no pirate's name looks like. They are marked as bots wherever crew are
  shown: a chip in the crew list, the word on their station, and their own figure on deck (a
  round robot with one lamp eye and a tool arm, 3.11), so nobody mistakes one for a player.
- **Joining.** Ships in flight appear on the outpost notice board. Pirates can join mid-voyage and
  take a free station. The owner can set a ship to crew only: the owner and the owner's crew may
  board, nobody else (M6).
- **Disconnects.** A dropped pirate's station idles for a 2 minute grace period; their seat is
  held; their duty board is discarded, not resumed. The captain's space battle board and a melee
  board are handed back as the server holds them when the pirate reconnects, and also when one of
  their moves goes missing on the way (ADR 0024). If the captain drops, the ship holds position
  and any space battle pauses for the same grace period, then the longest-aboard pirate is offered
  the helm.
- **Encounters.** Raider encounters roll per lane leg with a content-defined probability. The
  captain is prompted to engage or evade. Evading always succeeds in v1. Engaging holds the ship
  in place for the fight; the stations keep producing, and what they make reaches the battle
  board every turn (M4).
- **Plunder and loss.** Winning a space battle and boarding yields currency split among everyone
  aboard, weighted by what each gave the ship during the fight, with an extra share for the
  captain: two base shares for the captain, one for everyone else, each scaled between half and
  full by the pirate's weight against the best aboard (ADR 0021, ADR 0030). The weight is the output
  the ship received from the pirate's station, turn by turn, in percent of par after that station's
  cap, so a pirate at par counts the same at any station; a melee counts as duty turns at the
  pirate's attack a minute against Swordfight's `parRatePerMinute`.
  Losing yields nothing. Damage is repaired free at the next dock. No permanent loss, cargo, or
  sinking in v1.

### 3.5 World

- One star system, the Lantern Reach. Three asteroid outposts on a fixed lane graph. Legs take roughly 3 to 5 minutes so a full
  pillage fits in 20 to 30 minutes.
- Each outpost is a tiny walkable top-down space: a dock (board ship, shipyard), a cantina (chat,
  crew), and a notice board (ships recruiting, ships in flight).
- Outposts, lanes, raider tiers, and ship classes are versioned JSON content files in the
  `content` package, validated against schemas at server start. Adding an outpost is a PR that adds
  a file. Only player-generated state lives in the database.
- AI raiders only in flight. No player-versus-player in flight in v1.

As built (M5, ADR 0032; redrawn for space in M7, ADR 0034, and again after it, ADR 0035): each
outpost is one small settlement bolted to an open-air rock with no dome. Nothing of an island is
left in it: no beach, no trees, no pier. The ground is a low-poly heightfield: a flat floor of
regolith pocked with craters, inside a raised crater rim that is darker than the floor and drops
sheer into the void, with the rock's underside hanging below to a ragged point. The rim is cut
through where the dock comes in. Laid out from the dock inland: the dock, an arm run out over the
void (a box girder with a deck on it, braced back to the rock, a gate at its root, lights down its
edges and clamps that reach out to hold a ship at the berth either side); the shipyard (the dock's
room: a flat-roofed workshop with a shutter, a hull in frame under its crane outside) and the
notice board (a pillar of bills and lit screens all round, so it reads from any side) at its foot;
a walkway of plate up to a round pad with a holo-globe turning over it, lamp posts and a noodle
stall; the cantina facing the pad under a barrel roof of tin, with round ports, its sign swinging
and its vent stack steaming; hab pods, each with a grow tunnel beside it, the only green on the
rock; and the landmark at the back on its own rise. Round the rim: light masts, dishes and solar
panels, a shuttle up on blocks, a solar sail folded over its rack with coils of cable, a telescope
on its tripod, space junk, survey rovers trundling along the edge, and warning lamps on the lip.
On the floor: the outpost's plant (tanks, cargo and vent stacks) and stands of crystal. Every
outpost is built from a PRNG seeded by its id and laid out the same way, mirrored or not, so they
are siblings that read apart by landmark and, a little, by ground. Every rock is the palette's
dark ground tones (M10, `BRAND.md` 7): a floor near `raised` inside a rim and over a face near
`line`. Tinwick's, under its beacon tower (a lattice mast), is plain; Echo Rock's, under its dish,
is warmed a breath with rust; Frostvent's, round its geyser, is cooled with ice inside a darker
rim. What is built on a rock is plate from `line` up to `slate`, with a muted colour on a few
props and amber for a lamp, a lit window and a beacon. The order the dice are rolled in is part of the
layout. ADR 0035's redraw rolled them afresh, so props stand in new places; the dock, the
buildings, their doors, the landmark and the berths' order are where they were. What is built
never depends on the renderer, so every client walks the same grid, and a unit test walks each
outpost: every door and both boarding tubes can be reached from where a pirate arrives. The pirate walks it: a tap
on the ground walks there along a path round whatever is in the way, a tap on a building or its
spot walks to its door and opens its room; at the cantina and the shipyard the door swings open and
the pirate steps in out of sight, and leaving the room (the card's back, or a tap outside) walks
them out to stand at the door. A building is entered if it has a door; the notice board is read
standing. A tap on a ship walks down the dock to her boarding tube and aboard, and on a keyboard
the arrows or WASD walk. Up close a ship answers only to taps on her hull, so the rim and the dock
around her stay walkable. The page under the game never zooms (a pinch is the world's own zoom),
and text fields are at least 16px so iOS does not zoom in on them. The camera walks with the
pirate, close enough that a pirate stands a thumb tall on a phone, and a scroll wheel or a pinch
zooms between a close view and the whole town. Everyone else on the outpost walks there too, named
over their heads, and a name is a way to their card.

### 3.6 Persistence

Per pirate: name, look, earned titles and the one worn, per-puzzle rating, crew membership and
rank, currency balance, voyage history, owned ships. No inventory, clothing items, or housing in
v1: a look is a free choice, not something owned.

- Currency is an append-only ledger from day one so a later economy has an auditable base.
- Ratings use Glicko-2 per puzzle. Duty puzzles are rated against performance thresholds
  calibrated from the tester pool. Swordfighting and Space Battle are rated head to head. Players
  see display tiers only; raw numbers are hidden. There are five (ADR 0039), each an
  adjective so it reads in a sentence ("a Sharp round"): Green, Steady, Sharp, Masterful and
  Legendary.
- Standing is earned in the game only (ADR 0028): the captain's space battle, a melee board and a
  duty board that ran its full clock move it; a studio round never does. Every scored round also
  carries its own performance rating, its score read off the line through the thresholds, with the
  tier that falls in. It is stored with the round and leads every result card, above the score,
  never fed into standing.
- A score means nothing from one puzzle to the next, so every board's HUD also shows the tier
  being played at right now (ADR 0039): the points of the last `paceSeconds` of the round (content,
  per puzzle; longer where a puzzle scores in lumps) read as a whole round at that pace. It is five
  rising pips and the tier's name, in the studio and at every station, the captain's board and the
  melee. It is display only.

**The pirate's sheet** (ADR 0033). The player's own page about themselves. It opens over the
scene from their name and likeness in the top bar, the same everywhere, and has three tabs.

- **Pirate: the look and the title.** A look is a jacket color and headgear, chosen from
  `pirates.json` at no cost and changed any time. A jacket names one of the palette's twelve player
  colours and holds no value of its own (ADR 0061): sky, brick, moss, plum, sand, slate, teal and
  olive, under the ids pirates already wear (`navy`, `crimson`, `forest`, `plum`, `ochre`, `slate`,
  `teal`, `pitch`). The likeness is flat fills from the same palette, with no outline or shading. A "surprise me" die rolls one. Until a pirate
  picks, they wear a look drawn from their id, so new crews still look mixed. The look shows as
  the pirate's likeness (head and shoulders) on their sheet, their card and the top bar, and
  their walking figure wears it on the outpost and the deck (3.11), so others see it. The
  headgear are a bubble helmet, goggles pushed up into spiked hair, a wide brim, a flight cap with
  ear flaps and a beanie with a bobble: each has its own silhouette and every jacket is named in
  the picker, so a look reads without color (rule 6). A bot is a robot and wears no look, so bots stay distinct (3.4). A captain's headgear
  carries a crest, a cream blade standing fore and aft, whatever its shape, and the player's own
  pirate still stands in the amber ring.
  The title is chosen from the ones the pirate has earned, or none, and shows under their name on
  their card.
- **Record: what they have done.** Pirate since, voyages flown, voyages as captain, raiders
  beaten, plunder earned, rated boards and ships. These come from the voyage tables and the
  ledger, never from a separate counter. Below that is their standing at each puzzle, as tiers
  with boards played.
- **Titles: what there is to earn.** Every title in content, with what it asks for and how far
  along the pirate is: a bar for counts, or their tier for standing titles. Titles ask for
  voyages flown, voyages as captain, raiders beaten, plunder, or Sharp standing at a puzzle.
  The first day brings "Dirtsider". A title is written down the first time the record meets
  it and is kept even if standing later falls. It arrives as a toast with a button to look.

### 3.7 Social

- Text chat with three channels: ship, crew, outpost-local. Voice is left to Discord.
- Moderation is mute and block only.

**Crews** (M6, ADR 0025). A crew is a lasting band of pirates with a name, a flag and ranks, the
social unit and the invite list; it is not the same thing as whoever is aboard a ship. A pirate is
in at most one crew.

- **Founding.** Any pirate in no crew founds one in the cantina: a name (3 to 24 letters, digits,
  spaces, apostrophes and hyphens; unique whatever the case) and a flag, for `foundingFee` credits
  through the ledger (150 to start, the economy's first sink). The founder is its commodore.
- **Flags.** A field color, an accent color, a pattern (plain, band, pale, cross, saltire,
  quarters, border, chevron) and an emblem (skull, rocket, ringed planet, satellite, star, crossed
  swords, crescent moon, gear, crown, flame), all content ids in `crews.json`. Field and accent must
  differ. A flag colour names a palette colour and holds no value of its own (ADR 0061): six of
  the player colours (brick, sand, sky, moss, plum, rust), and `cream` and `ground` for a light
  and a dark cloth, under the ids crews already fly (`crimson`, `gold`, `deep`, `moss`, `plum`,
  `rust`, `bone`, `pitch`). A flag is flat fills inside a `line` hairline, so a dark one still has
  an edge on the dark page. Every pattern and emblem is its own shape and the emblem is outlined in the field color,
  so flags tell apart without color (rule 6). A "surprise me" die rolls one.
- **Ranks.** Commodore, officer, spacer, each with its own mark. The commodore sets ranks, changes
  the flag, hands over command (staying on as an officer) and may put anyone out; officers invite
  and may put out spacers; spacers fly and chat. A commodore who leaves is succeeded by the next
  in rank, longest in the crew first; the last one out disbands the crew.
- **Invitations.** Officers and up invite by name, or from a pirate's card. An invitation waits
  until it is answered or withdrawn, online or not, and arrives as a toast with a button to look.
  Accepting while in another crew leaves it (the card asks first). A crew holds `maxMembers`
  and has at most `maxInvites` waiting.
- **What a crew does.** Crew chat reaches every member wherever they are. The crew card lists
  every member with where they are right now (on an outpost, aboard a ship and where it is
  bound, or off watch), with a button to board or join in flight when the viewer could. When
  crewmates launch the ones on an outpost are told, with a button to catch them in flight; when a ship
  with crewmates aboard beats a raider, the rest hear it. A crew-only ship takes the owner's crew.
  Ships carry their owner's crew flag painted on each slope of the roof and its emblem on the tail
  fin, on the chart and at the dock; the notice board, the deck and the cantina show the flag beside the name.
- **Tallies and the board of crews.** A crew counts voyages that docked with a member
  aboard, raiders beaten, and the credits paid to its members from those wins. The cantina's board
  of crews ranks every crew by plunder, then victories.
- **Pirates' cards.** A name in the cantina, the deck's crew list, the crew card or a chat line
  opens that pirate's card: their likeness and the title they wear, on watch or not, their crew
  and rank, voyages flown and raiders beaten, their standing tiers, and an invitation to the
  viewer's crew when the viewer may send one. A pirate's own card offers to open their sheet
  (3.6).

### 3.8 Accounts and access

- Guest-first. A new visitor gets an instant random pirate name with zero friction.
- Guests can upgrade in place to a Discord or Google account. Pirate, ledger, ratings, and ships
  carry across. No email/password auth exists.
- During alpha an invite code is required to create a pirate. This is a config flag.

As built (M6, ADR 0026): the menu's account section tells a guest plainly what they risk and
offers "keep this pirate with Discord / Google", one button per provider the server has keys for
(none on a preview, which says linking is not set up). The provider sends the player back to the
same place with a toast: "Linked to Discord" when the guest's pirate moved onto the account,
"Welcome back" when the account already had a pirate of its own, which wins (the guest stays
behind, nothing is deleted). A linked pirate sees what is linked and may add the other provider.
After a guest's first voyage docks, a toast offers to keep the pirate, once per browser.
A guest's sign-out asks twice, since it loses the pirate. A browser that has held a linked
account opens on a "welcome back" card after sign-out (sign in, or start fresh as a guest)
instead of making a new guest; the invite-gated landing offers sign-in to returning players too.

### 3.9 Platform

- Browser only, no install. Phones are first-class.
- Portrait for all duty puzzles. Landscape for Space Battle and the outpost.
- Every piece type is distinguishable without color: each kind on a board is told from every other
  by its outline, or by its one cut-out where the rules fix the outline (`BRAND.md` section 3, ADR
  0061). There is no marks setting, in the game or in the studio: the eight prototypes lost their
  toggle as M10 restyled them. Keyboard play for all puzzles on desktop. Screen-reader support for puzzle boards is out of scope.
- English only. All player-facing strings go through one message table.
- No music and no ambient bed. Sound effects via WebAudio, every one synthesized in code: there
  are no samples (ADR 0062 decision 5, `BRAND.md` section 8). A cue is a few soft voices, a sine,
  a triangle or a breath of filtered noise, through a low-pass, defined as data in
  `boards/data/cues/<puzzle>.json`, each puzzle's own copy, or `boards/data/cues.json`, the game's
  around the boards, and read by `boards/src/cues.ts` (ADR 0065, ADR 0070). Every pitched note is a step
  of one scale, G major pentatonic across three octaves, so any two cues that overlap sound well together. What rises steps up the scale (a
  cascade, a streak), what falls steps down (a streak lost), and a bad thing is low and soft: the
  heat alarm is two low notes. Every cue rises from nothing in at least 8ms, is over within 400ms
  and peaks within 3 dB of one target. The beat (`BRAND.md` section 6) has one sound on a board,
  each puzzle's own copy (ADR 0071), shipped as a low chord that rings for 700ms, asked for by the beat itself and heard alone,
  with no other cue of its moment laid over it. A unit test holds the definitions to those rules
  and the studio's smoke measures every cue as the browser renders it. On a phone the page may make sound only from inside the player's own touch, so the first touch, click or key press anywhere starts the audio (`boards/src/audio.ts`); a board's cues come a frame later and would otherwise never be heard. The game's sound obeys a phone's ring switch: on silent the game is silent, it mixes with music already playing, and the phone shows no "now playing" card for it (the owner chose this over sound that plays through the switch). The whole mix is lifted to carry on a small speaker, behind a limiter, and the audio sleeps whenever the page is hidden.

### 3.10 Art

**Art direction has landed: lo-fi minimalist space** (ADR 0061, ADR 0062). The look, its palette,
type, shapes, motion, sound and voice are in [`BRAND.md`](./BRAND.md), which is the source of truth
for them. In short: flat vector on one shared dark palette, pieces drawn in code as pictograms, no
frame round a board, one typeface, no marks setting, and the scrappy character carried by the
words. Milestone M10 (5.2) restyled the game to it in six steps, and all six have landed: the
chrome, the fifteen boards, the world and the sounds follow the book, and the tooling that
generated sprites and sounds is gone.

As built (M10's second to fifth steps). **The chrome:** the game's stylesheets read the palette's
tokens from `boards/src/look/tokens.ts`, in one typeface, with flat panels and no glass, gradient or
shadow, and the guides' stylesheet wears the same tokens. `boards/src/styles.css` still carries the
older variable names for the studio's own sheets, which read them (ADR 0058).

**The seven boards in the game** are drawn in code on the shared palette, each from a file of its
own beside its renderer. None loads an atlas, none has a frame, a grid or a marks setting, and each
keeps one amber pulse of the whole board, the beat, for its biggest moments. Where a kind can have
an outline of its own, that is what tells it apart; where the rules fix the outline, each kind
carries one cut-out no other has (`BRAND.md` section 3). Each puzzle's design file says what it draws:

- **Cooling**: machine parts, a toothed cog, a valve wheel, a hexagon bolt, a capsule fuse, a
  crystal, a coil and a chip, with a spark, a horseshoe and a lump for the specials. The heat is a
  flat tint under one red hairline.
- **Engines**: each pellet kind has a shape of its own (a flame, a plus, a ring, and a star for the
  lab's extra kind), and its target is that shape as an outline. The landing ghost is an amber
  outline that fills where a half would land in its own target.
- **Plating**: a plate is one slab cut to its footprint, and each metal has a cut-out that lies
  along its brushing: a slot for tin, a lozenge for copper, a window for steel, a bone for brass.
- **Gunnery**: a battery cell, a U-shaped sabot, a pointed slug and a frost crystal for coolant, on
  a deck of dots with turrets as ports in the rail.
- **Navigation**: a star's shape is its outline (a spark, a star, a comet) and its colour is also
  a cut-out (a hole, a band, a split), the same on every shape; a marker is the star hollow.
- **Swordfighting**: each colour has a cut-out; a fused slab is one rounded rectangle with one
  larger cut-out; a breaker is a square on its point; scrap is slate with clipped corners and pips.
- **Space Battle**: the captain's ship is an amber dart and a raider a broad two-pronged hull, so
  friend and foe differ by outline; asteroids are lumps, wells broken rings, currents chevrons, and
  every open cell has a dot because cells are counted.

Geometry, hit areas and scores stay in code as they were. The world is drawn in code from primitives
(3.11) and wears the same palette since M10's fourth step: its colours are tokens and flat tints
between them (`client/src/world/tones.ts`), and no file in the game's client types a colour.

**The eight prototypes** are restyled too (M10's fifth step). Each draws its pieces in code from a
`pieces.ts` beside its renderer, on the board kit (3.12): Salvage's wreckage, Overload's
capacitors with a hole for each charge, Deflectors' mirrors, emitters and targets, Reactor's rods with
their grade cut out as a numeral, Scanner's fog plates, Tug's pods and the clamps cut to them,
Racks' fuel cells and Cutting's ores. None loads an image and none has a marks toggle; each
prototype's design file says what it draws.

**The sprite tooling is removed** (ADR 0062 decision 3), in the same step. No board loads an
atlas, so everything that made, packed, loaded, showed, picked, saved or tested a sprite went with
the last frames: the frame files and their manifest, the Vite plugin and packer that built each
puzzle's atlas (ADR 0054), the atlas loader and the code-drawn fallback under it, the generation
script, its style brief and the `puzzle-sprites` skill (ADR 0040), the studio's Sprites mode with
its takes and picks of frames (ADR 0050, ADR 0052), and Save's placing of a picked frame (ADR
0053). Sprite picks and sprite takes kept before then stay stored and are read past (ADR 0063).

**The sound pass** (ADR 0062 decision 5), M10's sixth step. The cues are retuned to `BRAND.md`
section 8 and the beat has its sound (3.9). The sound half of the tooling went with it: the sound
briefs, `scripts/sounds.py`, the `puzzle-sounds` skill, sample playback in `boards`, and in the
studio the takes and picks of sounds, a file tried in a cue's place, and Save's placing of a
picked sound. The studio keeps its list of a puzzle's cues (3.14). Sound picks and sound takes
kept before then stay stored and are read past, as the sprites' are (ADR 0064).

### 3.11 One experience: the shell, navigation and embedded puzzles

The game is one continuous graphical experience, not a set of pages (ADR 0018). This section is
the desired approach; the parts marked open are decided as they are built.

- **The overworld is home.** A pirate opens the game and is on the star system's chart at their outpost,
  the isometric diorama: outposts with their buildings, lanes, ships at the docks and under
  way. Everything the pirate can do starts from something they can see and tap on it.
- **Outposts are places on the chart.** Tapping an outpost moves in on it; its buildings are the
  menus. The dock boards a ship or buys one at the shipyard. The notice board lists ships
  recruiting and ships in flight. The cantina is chat and crew. Leaving a building moves back out to
  the chart. The M5 walkable outpost grows out of this view rather than replacing it.
- **The ship is a view inside the same scene.** Boarding moves in on the ship: the hull, the
  stations, who is at each, the heat and the hull meters, the helm. The chart stays visible
  around it while under way, with the ship easing along its lane between turns. The captain picks
  a destination by tapping an outpost on the chart.
- **Puzzles play at the station.** Taking a station opens that puzzle's board inside the ship
  view, with a slim HUD that shows the ship (heat, hull, speed, the next turn) as well as the
  board, so a pirate venting sees the heat drop. Ending a board closes back into the ship. Space
  Battle (M4) is the captain's board in the same place; Swordfighting (M5) opens over the ship when
  boarding happens.
- **One menu, in the scene.** Settings, sound, account linking and
  leaving a ship live in a single menu that opens over the scene and looks the same everywhere.
  No page has a different frame, header or back button. The crew card (M6) opens the same way
  from a flag button in the top bar, which counts invitations and unread crew chat, and from the
  cantina's crew table; a pirate's card opens over either. The pirate's own sheet (3.6) opens the
  same way from their name and likeness at the left of the top bar.
- **Transitions are moves, not loads.** Moving in on an outpost, boarding, taking a station and
  opening a board animate within the scene; the pirate always knows where they are. A URL may
  deep-link to a place for sharing; opening it lands in the scene at that place.
- **Touch first, as everywhere.** Everything above is tappable at phone size; the boards keep the
  touch affordances built in M1 and M2.
- **In-world practice** (open): a cantina table where a pirate plays a duty puzzle alone, rated,
  may replace the studio as the public way to practice. Until it exists the studio is where
  testers practice and thresholds are calibrated.
- **Technical decisions**: the world is one three.js scene with the PixiJS boards opening in a
  layer over it (ADR 0020); the studio and the game share board code through `boards` (ADR 0019).

As built (M3; redrawn for space in M7, ADR 0034): the world is an isometric diorama of primitives
hanging in the void, filling the viewport from sign-in to sign-out. The void is the `ground`
colour with a sparse field of small `cream` stars (M10, `BRAND.md` 7), drawn behind everything:
one quad that covers the screen, so the stars stay round and far at every zoom, sliding a little
as the view moves and swings. There is no nebula, no gradient and no twinkle. Dust drifts over the chart and courier drones circle the
outposts. The three outposts each carry the landmark their content names (a beacon tower whose
beam sweeps, a radar dish that turns, an ice geyser that vents), a cantina, a dock with a lamp and
the notice board at its foot; lanes are dashed curves from rim to rim with a nav buoy turning at
the midpoint, so a leg's progress is progress across the gap; every ship with a crew is a skiff
model hovering at a dock or easing along its lane between turns, her engines lit under way: a
flat cream blade from each bell. The world is lit by an even fill and one soft key light, both
white: a face turned up to the key is its own colour and one turned away is about a fifth under,
enough to give a box its corners. Nothing casts a shadow but a figure, which stands on a flat
circle of the ground's colour so it does not float. There is no rim light, no tone mapping and
nothing drawn after the scene, so a colour reaches the screen as its token. The player's own ship,
and the one they are aboard, wear amber trim (the band round the hull, the nose, the bare flag
panel); nobody else's does. The view is
the game: it takes the screen, and the camera glides between three kinds of focus: the outpost the
pirate stands on (home, filling the frame), the deck of the ship they are aboard (the hull itself
filling the frame as its own little place, cut away so her one room shows, dust kept off it,
followed along its lane; the chart is where the ship's position in the system is seen), and the
whole star system (the chart, behind a map button, where outposts are tapped to look closer). Places are `/` (home), `/chart`, `/outpost/:id` (with `/dock`, `/cantina`,
`/notice`), `/ship`, `/ship/:station` and `/ship/helm`. The card for the place is folded to a
thin strip at the bottom of a phone (the right of a wide screen) that is the card's one header: the
place's name, where the pirate is, one line saying the obvious next thing to do (board the ship at
the dock, launch, take a station) and, aboard, heat, hull and turn-clock bars with their labels
and numbers; it unfolds on a tap or when a room or the helm needs it, and folds again on every move
so the view stays clear. The same actions hang on the geometry as spots: a pin at the thing with a
label beside it and a leader between (a building on its outpost; on the deck, each station with who
is at it and the helm, the labels standing in two columns either side of the hull so no leader
crosses another, the helm lit as the next thing to do when the captain can launch), so a tap in the
world or on the card does the same thing. A raider's hail floats over the view. The dock lists
the pirate's ships here and the shipyard (every class with its price, bought with the one
acquisition path, ADR 0010); the notice board lists ships recruiting here and ships in flight, each
joinable; the cantina lists who is on the outpost, carries the outpost chat channel and shows the pirate's
standing. Boarding moves in on the deck: vitals (heat, hull, speed, turrets), the turn clock, the
stations with who holds each and last turn's output, the crew as pegs on the deck and as a list,
the helm (the captain picks a destination on the chart and launches; a hail asks them to evade),
the ship chat and the ship's log. Taking a station opens its board in a layer over the dimmed
world; the board gets the screen, with one thin bar above it (the way back, the station's name,
the board's score and clock, and the ship as labeled heat and hull bars with the turn clock) that
unfolds on a tap into the full ship status and last turn's output, kept unfolded in a rail beside
the board on a wide screen; a station taken while docked says it is waiting for the ship to launch
and hands the captain the helm; boards are dealt back to back while the ship is in flight, a
station standing down or the ship docking cuts the board short, and the board returns to the
deck. Docked ships tie up alongside the dock, the first on its near side and the next on its far. One menu holds sound,
the account and sign-out. Toasts carry what happens aboard. A software renderer draws
the same world more cheaply (no antialiasing, a fixed budget of pixels whatever the
window's size) and a board one pixel per pixel; without WebGL the cards still carry every action.

As built (M5; redrawn for space in M7, ADR 0034): the outpost and the deck are walked, not only
tapped (3.5, ADR 0032). The pegs are figures: small jointed pirates that walk, idle and work, the
vent lever worked up and down at the heat sinks, a throttle in each hand at the drive console, a
welder run along a plate at the patch bay, a load rammed at a turret, the star chart traced, the
helm's yoke held. Each kind reads apart by shape before color, as rule 6 asks: the player's own
pirate stands in an amber ring drawn over everything (so they can be found behind a pod or a tail
fin), a pirate wears the jacket and headgear of their look (3.6), a captain's headgear carries the
crest, and a bot is not a person at all: a ball of a body on one wheel with a band of paint, one
lamp for an eye, an aerial and a tool arm, half a pirate's height. It rolls where a pirate walks,
works its station with the arm (the grip sparks when it welds) and blinks when it has nothing to
do. The skiff is larger and beamier in the world than the chart alone would need, so her deck is
roomy for a crew: about eleven pirates long and five across. Nothing of a boat is left in her (ADR
0035). From outside she is a closed hull of painted plate, patched where she has been holed, on
skids: the bridge forward under a canopy, a nose cone and a probe ahead of it, two engine bells in
the stern, a ball turret pair in each side, an airlock amidships and a tail fin on the roof that
carries the crew's emblem. Her crew's flag is painted on each slope of the roof, and running lights
burn rose to port and moss to starboard. Aboard she is cut away like a model with its lid off: the
roof, the canopy and the side wall nearest the camera are not drawn, the far wall stands as the
back of the room with its ports and panels, and the deck is the floor of one long room, so nothing
of her hull ever stands between the camera and a station. The gear stands against the walls and the
middle of the deck is clear: the bridge is two steps up, forward, with the helm (a console and a
yoke) behind a dash of screens and the nav console (a star chart glowing on its top); aft of the
steps is the main deck, with a turret at each wall either side of the airlocks, the heat sinks to
port, the patch bay to starboard, and the drive console at the core in its cage by the stern
bulkhead. The deck's layout is its own module with no drawing in it, and a unit test walks it:
every station, the helm and every place to stand can be reached from either airlock. Ships lie at a dock bow out to the lanes, named at
the stern nearest the rock, at the top of her side. Docked, a boarding tube (a walkway in a clear, hooped sleeve) runs up
to her airlock from the dock and the deck carries a Disembark spot there. Boarding starts in close
on the pirate, the view walking with them about the deck; a scroll wheel or a pinch zooms out to
the whole hull. Up close, or on a phone held upright where the hull fills the width and no column
fits, each station's label stands beside its pin rather than in the columns: just the station's
name (a bot's with a dashed dot), placed where it covers no other label or pin. A station off
screen waits at the edge nearest it with an arrow its way, as does the player's own ship to board
when she is out of view on the outpost. No label, pin, name tag or ship's name ever covers the
player's own pirate, and none goes under the card. The amber "your ship" marker shows on the chart
only. Boarding brings the pirate in through the airlock, and the captain walks straight to the
helm. A tap on a station walks the pirate to it and opens its board, and a tap on the deck walks
there. Every station, the helm and the airlock keep their spot and the card keeps its buttons,
which act at once. Shipmates are seen walking the deck, and a change of station walks a pirate to
the new one on every screen. Static scenery is merged into a few meshes, so the extra detail costs
a phone almost no draw calls. Dust drifts
over the chart only.

**The puzzle studio** is a separate application for testing and tuning the puzzles themselves, at
`studio.openseas.online` (ADR 0018, ADR 0019, ADR 0042). It began as the puzzle harness, a bench of
lab rounds, an inspector and log review around each practice page; M9 is turning it into the studio
that section 3.14 describes, and the bench's tools are gone. What stands today:

- **The workspace of projects** (ADR 0102 to ADR 0104) is where the studio is going: every puzzle a
  project, a folder `puzzles/<id>/` holding it whole, listed on the studio's home by reading the
  folders (ADR 0108). Each opens at `/projects/<id>` on the same generic board, on a page laid out and
  drawn as the older page for a puzzle is, with its panels built from its document. Edits land in a
  working copy (a branch, one commit an edit), Save opens a pull request, and New copies the stock
  starter or any project. Rules and Board each hold one of the project's two files of code in an
  editor with a preview beside it (ADR 0105, ADR 0135): the rules, typed against the engine, with the
  parts and hooks they make, and the board, typed against the board SDK, with its parts and scene. A
  file is checked as it is typed and built in the page when it is saved. A project with no board file
  is offered the stock board written out. Sprites and Sounds edit its skin (ADR 0136): the older page's two editors, a piece redrawn
  and a cue copied from the theme and named for an event, each an edit to `skin.json`, and the page
  sounds the skin's cues as the board plays their events. The chat's agent works in the working copy
  (ADR 0137), held to the project's folder, for the signed-in owner: what it wrote is built and shown
  when its turn ends. Any mode but Play opens its panel wide over the middle, by the older
  page's switch and motion, at one width with one edge to drag, and the transport under the board holds,
  steps and speeds the clock of a round that runs on one; what is changed from merged is marked on its
  row and on the rail, and put back by a button (ADR 0138). Its numbers are in the older page's four modes (ADR 0139): Setup the board and the round's length, Tuning the deal and the pace, Scoring each payout, multiplier and the streak with the settings that size it, and Rating where each tier starts, on a scale. Text is built from the document's text keys (ADR 0140): each says what its text is for, and a key that is a line is typed on one line. Play has no panel (ADR 0141): the board stands alone in the middle, the stage and the seed are on the transport under it in every mode, and a bench beside it reads the round at the playhead and the move under it (ADR 0148). The rail is seven chapters by the domain guide (ADR 0146, ADR 0156), Round, Board, Deal, Scoring, Judgement, Skin and Code, in place of those modes: each opens as a sidebar beside the bench and widens over the middle by a button, the open one's entry closes it, and the bench has no entry of its own. A chapter draws what the project declares of its concern from the document's shape, a fixed choice as a glyph and a list with nothing in it still drawn, and every number stands once, under the declaration that reads it; the numbers are changed as before, and in Round and Board so is what a declaration fixes by itself (ADR 0157): a closed choice by pressing another glyph, a flag by its switch, the tick and the log cap by typing, each saying what it was when merged and put back by a button. Round's moves, events and endings and Board's terrain and pieces are added, renamed and removed in their lists (ADR 0158): one is added at the foot of its list by its id, renamed by typing over its id, which follows everything but the code and lists the lines of code that still say the old id, and removed at once with a button that puts it back, or refused while anything names it, which the row lists as links. Deal's draws and checks and Scoring's payouts, multipliers, tasks, gauges and stats are changed the same way (ADR 0159), with what each names, events, draws, payouts and fields, switched or picked from the project's own. The streak and the moment, which a puzzle has one of or none, are added by one button and removed by a cross at their head, and what a multiplier scales by is a switch with the setting and the field it reads picked (ADR 0174). How a task ends, done, given up by a control or out of time by a setting, and what it is graded against, par or best with a list setting for what each grade takes, are set under the task, and the loop ends and grades it (ADR 0176). Judgement's ladder is changed there too (ADR 0160): a stage is added just before the whole puzzle, renamed with its two texts and the rounds kept at it, removed once it teaches nothing, and passed by a bar, a glyph for what is measured and a number; a layer is a chip in the stage that teaches it, moved by pressing another stage, its rule typed in place, and added or removed only in Code, where its part is. The menu under the project's name is headed by its sheet: the mechanic, the version a change owes, and the history line that raises it. The five lists the shape kept empty are admitted (ADR 0165) and edited where they belong (ADR 0166): relations and bounds in Deal, controls and signals in and out in Round, zones in Board, with a round's settings held to the relations and the other four declared ahead of the engine. Skin holds Drawings, the kinds with the whole set drawn without colour, the open drawing's checks as lines and its tint picked from the palette (ADR 0163), Sounds, each cue a row with its shape and length, each event with the cues it plays, and the open cue's voices a strip (ADR 0164), Words, a list of every text key with one picked and typed as a player reads it (ADR 0162), and Motion (ADR 0161), the last how each board change plays, timed, eased and left to the theme again, and the lengths a board file names, and Code the two files, each a switch at the chapter's head, and an older link's `?mode=` opens the chapter that took its mode in. Decided and not yet built (ADR 0146, ADR 0147): every declaration is added, edited and removed in its chapter; the board, a timeline under it and readouts beside it are a bench that stays in every chapter; every round played is kept as a take that is replayed on each change and marked where it diverges or breaks; and Play is a control of its own that shows the board alone. The timeline is built first, and its first slice stands on the page as it is: every round dealt is kept in the browser as a take, the strip under the transport scrubs it move by move or through its own time with the board drawn again from its events and locked, Branch starts a new take at the playhead, playing on at the end extends it, a still take plays back at a gap and a ticking one at the clock's speed on its logged times, and a change replays the take on the board where it stands, stopping at a move the rules now refuse. Its second slice (ADR 0148) stacks every kept take as a track, a branch under the take it left; reads every take against its record on each change and marks on its track where it diverges or breaks, with Accept to make what it does now its record; sets pins, each standing on its move, and repeats the snippet from one pinned move to the next, kept until the playhead leaves it (ADR 0167); and turns the bench's two lists into readouts that follow the playhead, the round as it stands there and the move under it. Its third slice (ADR 0149) gives a pin a card, where it is named, removed or saved as a scenario into the project's `scenarios.json`; lists the scenarios in a menu on the timeline's bar, each with the mark of how it stands, and opens one as a named track; and makes Play a control of its own, two buttons in the top bar, a fresh round or on from the playhead, that show the board alone until it is left. The rail's first entry is named Bench. Measure (ADR 0153) stands in the board's place by a switch over it: the three generic bots played over the runner's seeds in a worker when asked, every round a dot on the score axis with the tier starts across it and a table of seeds under, the run before hollow behind, a mark when the project has changed since, one button to set the tier starts by the rule, and any round opened as a take. Checks (ADR 0151) is the switch's third face and no entry of the rail: the chip in the top bar opens it and counts what is to be looked at; it lists what the project lacks, its scenarios with how each stands and Accept, Open and Delete on them, its witness rounds, and the document whole and read only; a scenario that holds is kept as a witness round by one button, and an invalid project's bench is Checks alone. The bench stands still (ADR 0152): the transport is controls of the timeline's one bar, with no hint, and the bar folds behind More where it is short of room; nothing is written under the board, and a reviewed board wears a badge; the switch stands at the top of the stage and the timeline at its foot, with the board, Measure or Checks centred between; every control is a mark that says itself on hover; and Checks is headed by three tiles. A locked board wears a badge on its edge, a link to a text or to code lands on the text or the line it names, a picker's list lies over the page, and a Skin part's preview stays in view while its controls scroll (ADR 0168). Under Code the rail has Files: every file of the project as it will be saved, read and never edited, so Checks shows no document; what a Skin sidebar pins stands outside what scrolls; and the page is never wider than its window (ADR 0169). A file read there is coloured, a Markdown file is drawn as its page, and the rail has no gaps (ADR 0170). A change to the studio's design is drawn on its design canvas before it is built. A long list scrolls in itself (ADR 0154): Measure's table of seeds opens under the strip and scrolls there, shows only the seeds out of order where asked, and lights a seed picked on the strip; Checks' tiles stand and its lines scroll under them. Swap is the first project; the pages below stay until each puzzle moves, listed at
  `/legacy`. Cooling is the first the game deals from its folder (ADR 0106): the server replays its
  rounds with the document, the ship's duty board draws it on the same generic board, and its old page
  here is gone. Gunnery followed, the first on a ticking tempo (ADR 0111).
- **One page a puzzle**, the game's seven and the prototypes alike, around the same board the game
  draws: the board in the middle with its HUD, start card and result card, and the tuning panel
  beside it (3.14). On a phone the page is the puzzle alone.
- **Every round is local.** It runs in the browser on a seed and a set of numbers, and nothing is
  sent to the game's server: no round here is recorded or rated. Each result leads with the round's
  tier, and the HUD shows the tier being played at (3.6).
- **A draft is a link.** Seed, config overrides, length, pace and thresholds live in the page's
  query string. The numbers must pass the checks the server applies to content (the wire schema
  and the engine's validator), so a round is always one the server could have issued.
- **Replay is proven, not assumed.** When a round ends the page replays its log from the seed and
  compares every hash, and says so only when they differ.
- **`/play/<puzzle>`** is the puzzle with nothing around it, on the numbers its link carries: what
  a tester is sent.

- **The voyage bench** (`/voyage`, ADR 0027) tests the ship and its crew rather than a puzzle. A
  scenario is a ship class, a lane and its raiders (as content rolls them, always a given tier, or
  clear lanes), the captain's answer to a hail (engage, evade or let it lapse), a crew in boarding
  order at their stations with how well each plays (a percent of par per turn, give or take a
  spread, and a sword hand for the melee), a script of what they do on the way (drop and come back,
  disembark, change station) and any of the world's numbers (ship rules, class, lane, raider
  tiers) changed within what content's own startup checks allow. Bots boot up as the reducer
  boots them up. It flies through the engine's ship, battle and swordfight reducers, wired by the
  same functions the server uses: one voyage turn by turn, the ship charted (leg, speed, heat,
  hull, turrets, tokens, each station's output) with the space battle on the real board, watched as
  the AI captain plots it or plotted by the tester, then the boarding melee; or a batch of voyages
  on derived seeds for the spread (turns to dock, how often hailed, fights won, plunder), each of
  which opens as a single voyage. Every voyage's logs replay hash for hash, and the scenario is the
  page's link. A pirate's board is a number here, not a game, and the melee is one team swordfight
  rather than the server's routed boards: the bench measures the ship, not the puzzles.

It is a developer and tester tool, never linked from the game, and talks to the same server. It
is where testers practice and thresholds are calibrated; standing is earned only in the game.

### 3.12 Prototype puzzles

Eight new puzzles are built to be played and judged before any of them is given a place in the game
(ADR 0036). They are the game's own: each takes the original's feel (a verb learned in a minute, a
round that is never the same twice, a score that pays planned compound moves far more than lucky
ones) and none ports one of the original's puzzles. Each puzzle's rules, scoring and tuning notes
are in [`prototypes/`](./prototypes/README.md), one file a puzzle, kept true as it is tuned.

| Puzzle | The verb | The compound move it pays for |
|---|---|---|
| Salvage | Drag a tether through touching debris of one kind | Close the line into a net and haul every crate adrift at once |
| Overload | Tap a capacitor to charge it | Prime the bank so one tap bursts across it |
| Deflectors | Place pieces | A grid built to light three targets in one shot, each the long way round, fired at the right moment |
| Reactor | Swipe the whole core | Hot rods stacked at one port and sent out together as a salvo |
| Scanner | Ping the fog | A sector cleared under par with no contact pinged and no wrong lock |
| Tug | Flick a pod in zero gravity | A delivery at par, using another pod as the stop |
| Racks | Move the top of a stack | Racks shipped on back-to-back actions, the crate called down as a link |
| Cutting | Slice a slab along its grid | The slab's exact best taken with too few cuts for everything |
| Tractor | Swap a piece up or down | Caches lined up and brought aboard in one swap, best by one beacon fired through them |
| Refining | Swap two linked fractions in a tower drawn on a clock | A run of clear columns kept going through dumps, to the run's cap |
| Freefall | Drop a pod down a lane | Loaded cradles tipped so their pods meet as one cluster in a rich berth |
| Showdown | Fold, call or raise | A check-raise that takes the pot: a strong hand checked to a rival who bets, then raised |
| Forging | Strike a spot the press can reach | A weave: counts and spans struck back to back, each set begun where the last one left the press |
| Assembly | Swap a part its own way; fit a blueprint | Several blueprints set up side by side, then fitted one after another as one chain |
| Pact | Bid, then play a card to each trick | A nil made: a hand bid to take no trick, and taken through |
| Pouring | Set a drink down where it suits its neighbours | The clean double: a row and a column served by one pour on a clean square |

Tractor is a ninth prototype of another kind (ADR 0078): a successor to Treasure Haul, faithful to
its mechanics, built early so it can be played before the haul after a fight exists. Refining is a
tenth of that kind (ADR 0080): a successor to Distilling, built early before crafting exists.
Freefall is an eleventh of the same kind (ADR 0081): a successor to Treasure Drop, played against
a rival the engine drops for.
Showdown is a twelfth (ADR 0082): a successor to Poker, played against rivals the engine plays.
Forging is a thirteenth (ADR 0083): a successor to Blacksmithing, built before crafting exists.
Assembly is a fourteenth (ADR 0084): a successor to Shipwrightry, the shipyard's crafting puzzle.
Pact is a fifteenth (ADR 0087): a successor to Spades, played with a partner and against two
rivals the engine plays.
Pouring is a sixteenth (ADR 0085): a successor to Drinking, played against rivals whose turns the
engine takes, so a round still replays from the player's moves alone.

What holds for all eight:

- **Whole engines, dealt in the studio only.** Each is a pure engine in the registry with its wire
  schemas, content file and thresholds, so the server could replay and score a round as it does
  any other. Since M9 the studio sends it none (ADR 0042): a prototype is held to replay by its
  property tests and the studio's replay check. None is a station: no par, no place aboard, no standing (ADR 0028). The studio
  home page lists them apart from the game's puzzles.
- **A round is 120 seconds** on the clock (a stage may be shorter), scored against thresholds set from bots playing the
  engine. They are guesses until testers have played.
- **Pieces drawn in code, on a shared kit** (ADR 0062, ADR 0065). Boards are built from a shared kit
  (`boards/src/kit`). Each draws its pieces as flat pictograms of its own subject from a
  `pieces.ts` beside its renderer, which paints the drawings of `boards/data/pieces/<puzzle>.json`, one silhouette a kind on the game's palette, and keeps drawing
  them when a lab config asks for more kinds than the content deals. The generated sprite atlases
  the prototypes first drew from (ADR 0037) were deleted as M10 restyled each board.
- **Each owns its files**, so a puzzle is promoted or dropped without touching the others.
- **Promotion is its own decision:** a role in the game, an ADR, a milestone.
- **Learned on a ladder** (ADR 0066). A prototype deepened past what a new player can take in at
  once has stages in its content file: the puzzle with layers switched off, two to four of them,
  simplest first, then the whole puzzle. A player climbs forward only, by one Steady round a stage;
  only the whole puzzle's tier is read by anything. The studio deals any stage from its Play panel
  or the address (`?stage=`). Salvage is the first: lines, then streak and crates, then nets and
  orders, then volatiles. The other seven are deepened and laddered one at a time.

### 3.13 The docs site and its puzzle guides

A separate site (ADR 0038, ADR 0091, ADR 0101, `packages/docs`) in four areas. **Domain** is the puzzle
domain guide a page at a time, with its glossary. **Guides** are the how-tos for writing a puzzle:
getting started, the climb a rung at a time, writing rules and a whole example. **Reference** is only
what drives the engine: the puzzle, skin and theme documents key by key, and the rules SDK.
**Puzzles** is one guide per puzzle, the game's seven and the prototypes alike: where a player learns a puzzle properly, while the start card in the game stays a
few lines. The site stands on its own and names no file of this repository. The rest of this section
is about the guides.

- **One shape for every guide.** What the puzzle is in the world and what it does for the ship,
  the rules a first round needs, the controls for touch and for mouse and keys, how it scores,
  then **getting good**: four rungs (beginner, intermediate, advanced, expert), each a goal, two
  to four tips and one thing to practise, and last the common mistakes. One rung shows at a time.
  A guide is one sitting; a test holds each to a budget.
- **True by construction where it can be.** Numbers are read from `content`, never typed.
  Screenshots and clips are captured from the real boards by a script that plays lab rounds on
  the studio, on seeds it finds with the engine, so a picture shows a position the game deals and
  a move it allows. A guide's strategy is prose and is re-read when its puzzle's rules change.
- **Prototypes are marked as prototypes**, and their guides say what the puzzle is trying out
  instead of what it does for the ship, since none has a role yet (3.12).
- **Not linked yet.** The site stands alone. Where the game points a player at a guide (a station's
  start card, the result card) is decided when it is wanted.

### 3.14 The puzzle studio

Built as milestone M9 (5.2, ADR 0042). The harness became the studio: an application for tuning
one puzzle at a time, at `studio.openseas.online`, for the owner. The voyage bench is not part of the studio and
stays at `/voyage` as it is.

**Built so far.** The package is renamed. Each puzzle plays alone at `/play/<puzzle>`: the board
full-screen with one bar of HUD, a start and a result card, and a details sheet with the seed,
restart, a new seed and each changed value beside the shipped one. The link's query string is the
overlay (`seed`, `seconds`, `c.<path>`, `pace`, `thresholds`); the tier shown, live and on the
result, is read against the link's own thresholds. The page signs in to nothing and sends nothing;
it reads a tester link from the studio's service, and no more.
It holds the numbers to the server's checks and deals nothing when they fail, and it replays every
round from its seed and speaks only when the replay disagrees. The smoke plays every board there,
and the guides' capture takes its pictures there.

Each puzzle's own path is its studio page: that same column in the middle, and the tuning panel
beside it as **Tuning** below describes, built from the content file and the wire schema with no
code a puzzle. The seed is pinned, replayed or dealt afresh; a changed number deals the same seed
again unless that is pinned off; the compare button holds the shipped numbers up; a refused number
says why on its own control; a dot puts one number back and a button all of them; and a button
copies the draft's `/play` link, which is how a tuned round is shared until tester links by id
exist. The draft lives in the address bar. The bench is gone: the inspector, round files and their
review, the clock's controls, the seed finder, and recorded and unrated rounds. The studio asks
nothing of the game's server.

The studio's home is the workspace's list of projects (ADR 0108), and this list is a link away from
it, at `/legacy`: a compact list of every puzzle that has a page of its own, one row each, the prototypes marked as such and
otherwise treated like the rest. A row's small picture is the puzzle's real board as this build draws it: the page opens each
puzzle's `/play` page in turn in one hidden frame, which draws the board alone and hands back a
picture, so a thumbnail needs no code a puzzle and cannot fall behind the board. A row opens the
studio page, and a second link the puzzle alone. A puzzle the signed-in owner has a draft open on
carries a mark; the mark for a pull request waits for Save.

Tester links by id are built (ADR 0043). `packages/studio-server` keeps them: the signed-in
owner names the draft on the board in the tuning panel and freezes it as a link, sees the
puzzle's links there, copies one and withdraws one. `/play/<id>` asks the service for the frozen
numbers and plays the puzzle alone on them, with the draft's name and who made it on the start
card and in the details sheet; a withdrawn link, an unknown one and an unreachable service each
say which, and deal nothing. Anyone can read a link; only an allowlisted GitHub login can make
or withdraw one. Without the service the studio is as it was. That completes the shell.

Chat and Save, M9's second step, is built, in three parts. **Drafts are kept by
the service** (ADR 0045): one a puzzle for each owner, addressed by an id, holding the numbers and
the pinned seed. On a bare address the signed-in owner's page opens on the stored draft, saves
every change to it and leaves the address bare; the first change opens the draft. On an address
that carries numbers (a link someone sent, or work done signed out) the page plays those and
saves nothing until the owner picks one: keep them as the draft, or open the stored one. A save
names the revision it was made from, so a second page cannot overwrite the first unseen, and
anything the service fails at leaves the numbers in the address. Clearing all numbers keeps the
draft; discarding it asks first. Signed out or with the service down, the address is the draft as
before.

**Save, for numbers** (ADR 0046). The service keeps a clone of the repository on a volume and,
for each draft that has been saved, a worktree and a branch. Save makes a tester link at once;
then the service writes the draft's numbers into the puzzle's content file where they stand,
commits, pushes, and opens a draft pull request from the studio's GitHub App with the owner named
in its body. The panel shows the link, then the pull request and whether it holds what is on the
page. A later Save adds commits to the same pull request, and a number put back in the studio is
put back in it. When the pull request is merged or closed the draft clears; discarding the draft
closes it. When `main` has moved under a saved draft the panel says so and merges it in when
asked, never by itself. No agent runs yet, so the checklist for a changed puzzle is not worked
and the pull request stays a draft that says so. The home list's mark says when a draft has a
pull request. A service with no volume or no App keeps drafts and offers no Save.

**The chat** (ADR 0047). Beside the board, for the signed-in owner: an agent on the draft's
worktree, with `CLAUDE.md` and the `puzzles` skill read from it. A message carries the model
picked, the draft's numbers, what the build refuses of them, and a line for each of the last five
rounds played. Asked for a number, the agent uses a tool that moves the draft's numbers, and the
controls and board follow. Its replies are read as markdown and shown as they are written, its
work as a line a step that opens to the output; the page is told each thing as it happens, over a
stream it reconnects to, and asks for the chat the slow way while that is down (ADR 0055). A turn
that fails says why, and never holds the draft: a session that cannot be resumed is replaced by a
new one, and an agent that goes quiet for fifteen minutes with no tool running is stopped. The service holds it to the puzzle's own files: a write elsewhere is refused
and shown to the owner with a button that allows that path for the draft, and whatever a command
wrote outside them is put back when the turn ends. Each turn is a commit on the draft's branch
and can be reverted; a message sent meanwhile steers the turn; Stop ends it where it stands. The
agent runs as a unix user of its own with none of the service's secrets, reaches a model only
through the service, and is stopped mid-turn when the one spend cap all drafts share is reached.
Each chat shows what it has spent beside that cap. A draft has as many chats as the owner starts,
each its own conversation and session, and runs one turn at a time: another chat of the draft
waits, and says so. A chat outlasts its draft: the list in the chat's head holds every chat on the
puzzle, the open draft's and those of drafts that are gone, to open, read, rename, delete or carry
on, and a message carries an old chat onto the open draft with what was said (ADR 0060).

**Save ends at the draft pull request** (ADR 0049). The fourth part once planned, the agent
working the changed-puzzle checklist after Save and marking the pull request ready, is not built
and will not be: the owner decided against it. Save pushes the draft's numbers and every commit
the chat's turns made, and the pull request stays a draft whose body says what it holds and what
is left. A draft the agent edited can be saved though no number differs. Bringing the design
file, the guide, a capture and the strings in step is a developer's to do on the pull request.

That completes the step. The live build of a draft's worktree (ADR 0042 decision 7) and the asset
panels were never part of it. Until the first exists the board runs the deployed build with the
draft's numbers and a change to code is seen on its pull request's preview; the agent says so
when it edits code.

Assets, M9's third step, was built in four parts, for sprites and sounds alike: a panel that
swapped a frame or a cue on a running board (ADR 0050), takes kept in a bucket (ADR 0051), picks
of takes in a draft and a tester link (ADR 0052), and Save placing the picks (ADR 0053). M10
removed all four. Its fifth step took the sprite half (ADR 0062 decision 3) and its sixth the
sound half (decision 5): every board draws its pieces and synthesizes its cues in code, so there
is no frame and no sample to show, take, pick or place.

**What stands: the Sounds list, and the editors that came after** (ADR 0065). The Sounds mode has
a row for every cue the puzzle's board plays, the beat's among them, and the three every round
plays, each with a button that plays it as the board would. One of a puzzle's own cues
(Swordfighting's `clash`) says which cues it plays. The list is built from
`studio/src/assets/cues.ts`, which a test holds to what each board and its page ask `sfx` for.
Pieces and cues have since become data the studio edits: **Sprites** and **Sounds** below.

**What was removed, and what is still read** (ADR 0062, ADR 0063, ADR 0064). The Sprites mode and
its panel, a frame or a cue swapped on a running board, a file tried in a frame's or a cue's
place, takes (the agent makes none, nothing a turn leaves is kept, and none is listed), picks in
a draft, a link and an address (`sprite.<frame>=<hash>`, `sound.<cue>=<hash>`), Save's placing of
a pick, the two buttons that asked the chat for new takes, and the build's packing of atlases are
all gone. Data kept before then still loads: a draft or a tester link that carries picks is read
without them, an address that carries one opens and reads past it, a draft whose last Save failed
on a pick still says so, and the takes in the service's table and bucket stay where they are,
listed nowhere and still read by their hash. No migration touches them. The chat's agent can
still reach the image and sound APIs through the service, metered as before (ADR 0059, ADR 0062
decision 6); nothing it makes with them lands in the game.

That completes the step. What is left of M9 is the live build of a draft's worktree (ADR 0042
decision 7).

**The Text mode** (ADR 0057) is built: a mode for the puzzle's words and its category,
as **Text** below describes, with Save writing a draft's strings to the message table.

**The page is laid out as a design tool** (ADR 0056), built. Nothing above changes in what the
studio does; where each thing sits does, and where this section's account of the steps says "the
tuning panel" or "the side panel", **Layout and modes** below says where that now is. The one
thing added is that the Play panel lists the last rounds finished on the page.

**The board plays from every mode, and a panel can open wide** (ADR 0068), built. A transport
bar under the board plays the round without turning the rail back to Play; any other mode can
open its panel over the middle while the board, still live, moves above the chat; and the Play
panel's last rounds keep the numbers each was dealt on. The wide panels then drew more with the
room (built): the numbers in columns with each curve drawn as a chart, the thresholds as a scale
with the page's rounds on it, the Sprites stage large beside the pieces, a cue's voices on a
timeline, and the shipped words beside the draft's.

The studio follows the puzzles skill (`.claude/skills/puzzles/SKILL.md`), which is also what its
agent reads:

| The skill asks | The studio answers with |
|---|---|
| Numbers live in content (rule 18) | The numbers panels are built from the puzzle's content file and bounded by its wire schema |
| Thresholds and a live pace (rules 16, 17) | `thresholds` and `paceSeconds` are controls, tuned by hand with the HUD's tier in view |
| Reads without color (rule 22) | The Sprites mode shows every piece in one colour, and notes a silhouette too like another (`BRAND.md` section 3) |
| Its own pieces and sounds (rule 23) | The Sprites mode redraws the puzzle's pieces and the Sounds mode revoices its cues, both as data Save writes (ADR 0065); a new kind of piece or a new cue is code, which the agent can write |
| Every string in the message table (rule 24) | The agent is held to it, and so is the studio itself; the Text mode rewrites the table's strings and writes none elsewhere |
| Three homes kept in step (rule 25) | The agent can be asked to, in the chat; Save does not, and its pull request stays a draft for a developer to finish (ADR 0049) |
| Report every bar item as met or broken | The developer who finishes the pull request reports it |

**Who and where.** The owner signs in with GitHub. Tester links are public. The studio is laid out
for a desktop: the board in the middle at a phone's proportions with a transport bar under it, a
rail of modes and the mode's panel to its left, the chat to its right. On a phone there is no
studio, only play.

**Home.** A grid of all fifteen puzzles, the game's and the prototypes treated alike, each with a
live thumbnail and a mark for an open draft or pull request. Each puzzle keeps its path
(`/engines`, `/salvage`), and the old query string (`seed`, `c.<path>`) still opens a tuned round.

**Layout and modes** (ADR 0056, ADR 0068).

- A bar across the top. On its left, where the page is: the way back to the grid, the puzzle's
  name, which opens a menu of every puzzle, and a count of what the draft changes. The count opens
  the list: each changed number with its value and the shipped one, each word rewritten, a way to its
  control, a button that puts it back, and Reset all. While the server would refuse the draft the
  count says so instead. On its right, what becomes of the draft: whether the service has it, a
  Share menu (the play link, tester links, sign-in, discarding the draft) and Save, with a sheet
  beside it that holds a name for the tester link and how the draft stands with its pull request.
- A rail of eight modes down the left edge, as icons with their names on hover, in three
  clusters: **Play**; then **Setup**, **Tuning**, **Scoring** and **Rating** (ADR 0069), the puzzle's numbers; then
  **Sprites**, **Sounds** (ADR 0065) and **Text** (ADR 0057). A mode that holds a change carries a
  dot. (Sprites went with the sprite tooling at M10's fifth step, ADR 0062, and came back as an
  editor of the pieces drawn in code, ADR 0065.) The two editors open wide when they want room.
- One panel beside the rail, which is the mode's, as wide in every mode. Any mode but Play can
  open its panel wide over the middle, from a button in its head: the board then moves to the
  top of the right-hand column, still live and playable, and the chat takes its bottom. One
  switch serves every mode, is on until the owner shuts it (a mode opens wide), and is kept in the
  browser; the change is one eased motion. The
  board is one element in every layout, so the round on it carries on. A wide panel draws more:
  the numbers modes lay each section out as a card on a grid, with every control in one column
  of one width, each number's line of description under its name, and a run of keys under one
  branch headed once by it; they draw each curve as a chart whose steps are
  pressed or dragged to their height, and draw the thresholds as a scale with each tier marked
  and the page's rounds as dots on it (filled on the draft, hollow on the shipped numbers); a
  step or threshold the draft has moved is outlined, with the shipped value dashed beside it.
  Sprites puts the pieces, in their boards' colours, the layers and the inspector down the left,
  and the stage, as large as the panel's room allows, on the right, a pane that never moves while
  the controls scroll in a column of their own; Sounds puts the cues down the left, scrolling on
  their own, and the open cue a still pane on the right, its timeline grown to fill the view, with a ruler of milliseconds, and the picked
  voice, the cue's own numbers and its rules as tabs under it, so nothing lengthens the page;
  Text sets the shipped words beside each field, under a head that names the two columns.
  Play holds what the next round is dealt on (a stage, a starting point, the seed) and the last
  twenty rounds finished on the page, newest first, kept for the tab's session. Each says its
  score, tier, length and moves, how its score stands against the round before or against a
  round picked as the baseline, its seed and stage, and which numbers it was dealt on; it can be
  played again on its seed, and its numbers laid back over the draft once the owner says so. The
  agent is still told the last five, as summaries. Setup holds the board group, the round's length and the limits group;
  Tuning the deal and pace groups; Scoring the scoring group; Rating the live tier's window and
  the thresholds. The four share a search that shows the matching numbers from all of them and
  the matching words from Text, a switch that shows each number's line of description, and the
  switch that deals the round again on a change.
- The board in the middle, exactly as `/play` draws it, and under it in every mode a transport
  bar: start or go on, pause (the board under a veil that takes every press), step a paused clock
  on, deal the same seed again, deal a fresh one, hold up the shipped numbers, and the clock at
  half, normal or double speed. Its keys carry Alt (P, R, N, and `\` for the wide panel), because
  the boards take plain letters and the space bar. There is no undo.
- The chat on the right, and a line along the bottom that says whether the server would accept
  the draft's numbers and which seed is on the board.
- While the page is on an address's numbers and not on the owner's draft, a band under the top
  bar says so and holds the two ways out (ADR 0045).

**Look** (ADR 0058). The bar, the rail, the panel and the chat are panels with rounded corners
floating on a blue-black ground; the board sits on that ground between them, in the game's own
colors and typefaces, and the status line is plain text under it all. Teal is for what acts and
what is picked (Save, Send, the mode on the rail, a switch that is on). Amber is only for what the draft changes: the count on the bar, a mode's dot, a changed
number's dot, name, slider and the button that puts it back, and the band that says nothing is
saved. Each of those is a shape or a word as well as a color. Titles and the small capital labels
are set in Space Grotesk, everything else in Inter, and numbers, seeds and the status line in
JetBrains Mono. The home list and the voyage bench wear the same look: the same ground, panels,
type and teal, and on the grid a puzzle with a draft open is marked in amber. `/play` stands on
the same ground and is otherwise the game's: its board, HUD, cards and sheet are what a player
sees. A project's page keeps that ground, type and colour and drops three habits of it (ADR 0155): it
has no status line and marks nothing for being valid, saved or as merged; its titles are sentence
case headings with no small capitals; and mono is kept for ids, file names, code and typed values.

**Tuning.**

- A control for every key under `config`, for `roundSeconds`, for each threshold and for
  `paceSeconds`: a slider for a range, a stepper for a small whole number, a curve for a list
  (an entry a row down the panel, the buttons that grow and cut it over the list).
  Each is labelled with its key read as words (`heatRisePerMoves` as "Heat rise per moves"), with
  the key as the content file spells it and one line of description kept beside the wire schema
  (`.describe()` on the key in `protocol`) in its title, and a unit read from the name where the
  label does not already say it (permille, percent, milliseconds, seconds). A small file a puzzle
  groups them into the same five sections (board, deal, pace, scoring, limits); the round's
  length is a sixth and the pace with the thresholds a seventh, and each section belongs to one
  of the three numbers modes. A key
  that is none of a number, a list of numbers, a switch or a choice (a deck's layout, a fight's
  line-up) is edited as its JSON. The old lab presets are named starting points.
- A change restarts the round on the same seed once the hand stops, unless that is pinned off.
  Holding the compare button deals the same seed with the shipped values. A seed can be pinned,
  replayed or dealt afresh.
- A config the server would refuse does not run, and the control that caused it says why. Every
  round is replayed when it ends; a mark appears only if the hashes differ.
- A changed control carries a dot, and a button beside it that puts it back.
- Sizes and limits fixed in an engine's code are not controls. They are asked for in the chat.

**Text** (ADR 0057).

- A row for every string of the message table that is the puzzle's: its name, its name and
  blurb on the grid, what its start card says, what the board calls out, the names of its pieces
  and specials with their help, and what its result card adds. The rows are sorted into those
  sections by their keys, and each is labelled with its key read as words.
- A rewritten string is said on the page at once: the board is made again on the round as it
  stands once the hand has rested. A string that fills in a name (`{count}`) must keep it; an
  edit that does not, an empty one and one past 600 characters are refused where they are typed.
- A rewritten string is part of the draft: the service keeps it with the numbers, a tester link
  and the play link carry it, Reset all clears it, and Save writes it into the message table.
- The puzzle's category (duty, fight, crafting, prototype) is in each content file and can be
  changed here. It is a label for the grid and the menu of puzzles and decides nothing else: a
  prototype is promoted by its own ADR and milestone, never by its label.

**Sprites** (ADR 0065).

- Every piece the puzzle's board draws, as a tile: the named drawings of
  `boards/data/pieces/<puzzle>.json`, in their colours or all in one colour, the brand book's
  check that kinds are told apart by outline alone. A `detail` (a cut-out the board stamps into
  another shape, as Plating's metals) is shown cut out of a tile.
- One piece in the editor: the 24 unit square with its grid and the 20 units a piece fills,
  handles to drag (half a unit a step, a tenth with Alt), the layers as a list to select, add,
  reorder and remove, every number of the selected layer in an inspector, undo, and the piece at
  the sizes the board draws it.
- Notes say where a drawing breaks a rule of `BRAND.md` section 3: a part too thin, a corner too
  sharp, more than one kind of cut-out, reaching past the square, a silhouette too like another of
  the puzzle's. They are notes; the owner decides.
- A redrawn piece is part of the draft, as a word is: the board is made again with it once the
  hand stops, the address carries it (`piece.<name>=`), a tester link freezes it, the top bar lists
  it, Reset all clears it, and Save writes it into the pieces file. What only code can say (a
  plate's footprint, a rod's numeral, a slab's size) is not here: it stays in the puzzle's
  `pieces.ts`, which composes the drawings.

**Sounds** (ADR 0065).

- The list of every cue the puzzle's board plays, each with a button that plays it. Every cue
  is synthesized (ADR 0062 decision 5): there is no sample, no take and nothing to pick.
- One cue in the editor: its voices on a roll of the scale's sixteen notes over time, dragged to
  move in time and up or down the scale or to lengthen; each voice's sound (sine, triangle or
  air), note, start, rise, fall, level and filter; its rules (climb the scale by a parameter,
  sound a voice only when one is in a range, repeat a voice by one, another level while one
  holds, swell by one); a button for every row a board may ask it with, and what that row sounds
  drawn faint behind; undo.
- A cue that breaks a rule of `BRAND.md` section 8 (too long, too sharp a rise, too bright, a rule
  naming what the board does not pass) is said to, plays as shipped, and holds Save until it is
  mended. The editor's fields are bounded by those rules, so most edits cannot break them.
- A cue is the puzzle's own (ADR 0070, ADR 0071): every puzzle has a copy of each cue its board plays, so a
  revoiced cue is heard on that puzzle's board and no other. It is part of the draft as a piece is
  (`cue.<name>=`), and Save writes it into `boards/data/cues/<puzzle>.json`. The beat is a copy
  too, each puzzle's own (ADR 0071). Which cue a board plays, and when, is in the puzzle's own renderer.

**The chat.**

- An agent session on the draft's own copy of the repository, with `CLAUDE.md` and the
  `puzzles` skill loaded. Sonnet 5.5 unless Haiku 5.5 or Opus 5.5 is picked, changeable between
  messages.
- It knows the draft's numbers and words and how the last few rounds went (seed, score, tier,
  length, moves), so "that felt too easy" has something behind it. It reads a whole move log only
  when asked about a round.
- Asked for a number, it moves the control. Asked for more, it edits the puzzle's files, and the
  board switches to a build of the draft, with a mark saying so.
- It is held to the open puzzle's files. For anything else it asks, and the owner allows that
  path with a click.
- Its replies are markdown, shown as they are written; its work is one line a step, marked as
  running, done or failed, that opens to the diff or the output (ADR 0055). A turn that failed
  says why. There is a stop button, and a message sent while it works steers it. The chat's cost so far
  sits at the top of it, with what all drafts have spent against the one cap they share
  (ADR 0047); a turn that reaches the cap is stopped where it stands.
- Chats are many and kept (ADR 0060). "New chat" starts afresh; the list holds every chat on the
  puzzle, the one last spoken in first, including those whose draft merged or was discarded, and
  any of them can be opened and carried on. A reload opens the chat last open.

**Drafts and reset.** One draft a puzzle, kept by the studio service so it follows the owner from
machine to machine: numbers, words, code changes, chats. Its chats outlast it (ADR 0060). Four ways back: one control to its
shipped value; all numbers and words cleared; one chat turn's edits reverted; the draft discarded
after a confirmation.

**Save.**

1. A tester link, at once.
2. The numbers written into the content file and the words into the message table, committed, pushed with
   whatever the chat's agent committed, and a draft pull request opened in the studio's name
   with the owner credited.

That is all of Save (ADR 0049). The pull request stays a draft: its body says what it holds and
that the rest of what a changed puzzle needs (design file, guide, capture, strings) is for a
developer to finish. A draft can be saved for its numbers, for the agent's edits, or both.

Later Saves add to the same pull request until it is merged or closed, and then the draft clears.
If `main` has moved, the studio says so and offers to update the draft.

**Tester links.** `/play/<id>` is the puzzle full-screen: no sign-in, restart, a new seed, and a
details sheet with the draft's name, who made it and each changed value beside the shipped one. A
link is a frozen copy and does not expire. The puzzle's studio page lists its links and can
withdraw one. A link the current build would refuse says so and deals nothing. A draft that
changes code is shared from its pull request's preview once that has deployed.

**What is gone.** The inspector, round files and their review, the stepping clock, and rounds
recorded through the server from this site. The guides' capture still holds a round's clock and
steps it a tick at a time (3.13), through a handle the page gives a script
(`window.openseasRoundClock`) and no control on screen.

## 4. Architecture

Rationale lives in the ADRs. This section states what is decided.

### 4.1 Repository layout

pnpm monorepo. Packages:

| Package | Contents | Constraints |
|---|---|---|
| `engine` | Puzzle engines, ship simulation and how the boards aboard are wired to it, space battle reducer, raider AI | Pure TypeScript. Zero runtime dependencies. Deterministic. No I/O, no timers, no randomness except from an injected seeded PRNG. |
| `protocol` | Zod schemas for every client-server message | Shared by client and server |
| `content` | World content JSON and its schemas | Validated at server start |
| `server` | Node 22, `ws`, Drizzle, Better Auth | Owns all authority |
| `boards` | What both applications render with: the PixiJS boards and their art and sound, the round runner that streams move logs, the tick clock, the server connection, the shared stylesheet and the palette's tokens (ADR 0019, ADR 0061); every piece is painted in code here from its drawing in `boards/data`, beside the cues, and no image is built or loaded (ADR 0062, ADR 0065) | Presentation and transport only; computes nothing the server does not recompute; no pages or routes; its build step writes into no app's folders |
| `client` | The game: one graphical experience (DESIGN.md 3.11). Vite, React, three.js, the boards through `boards` | Renders; never authoritative |
| `studio` | The puzzle studio (sections 3.11 and 3.14), once the harness: a page a puzzle with the shared board and the tuning panel built from content and the wire schema; each puzzle alone at `/play/<puzzle>` on the numbers its link carries; every round local and replayed from its seed; and the voyage bench for the ship and crew | A developer and tester tool; never linked from the game; renders, never authoritative |

| `studio-server` | The studio's service (ADR 0042, ADR 0043): tester links, the owner's GitHub sign-in, the owner's drafts (ADR 0045), and Save for a draft's numbers and words: a clone on a volume, a worktree a draft, and a draft pull request from a GitHub App (ADR 0046); and the chat: the Claude Agent SDK on the draft's worktree, as a unix user of its own, behind the service's own proxy to the model (ADR 0047), in as many chats as the owner starts, kept past their draft (ADR 0060). All in a Postgres schema of its own | Deals no round and imports no engine; knows nothing of the game's accounts; the studio works without it |
| `bots` | The bot runner (ADR 0067): careless, one-move and rollout bots and each prototype's own, played against the real engines through one file a puzzle, and the ladder table they print from `content` | A tool: nothing deployed, nothing imports it. Plays only through `reduce`; its logs replay on the server's engine |
| `docs` | The docs site (section 3.13, ADR 0038, ADR 0091): the puzzle domain a page at a time, the API of the puzzle, skin and theme documents and the rules SDK, and the puzzle guides, one page per puzzle from first round to expert play, with the capture files that take its pictures from the studio, and those pictures | A static site: no server, no boards. Reads `content` for every number; types none |

In M9 the harness became the studio (3.14, ADR 0042): `harness` was renamed `studio` (the deploy pipeline, the
message keys, now `studio.*`, and the code's identifiers followed), and `studio-server` holds the service its tester links run on, and later its chat and Save. The table
above says what is built today.

Prototype puzzles (3.12, ADR 0036) live in the same packages, each in files of its own: an engine
folder, a protocol file, a content file and message file, a board folder built on `boards/src/kit`,
and a studio page. `docs/prototypes/README.md` lists them.

### 4.2 Puzzle authority: deterministic replay verification

Every puzzle board is generated from a seed the server issues. The client runs the engine locally
for instant feel and streams its move log to the server. The server replays the same engine with
the same seed and move log, derives the score, and rejects any divergence. Cheating is a replay
mismatch, not an arms race. This is why `engine` must be pure and deterministic.

### 4.3 Realtime

Node with plain `ws`. Rooms are an in-process abstraction (ship, outpost, swordfight). A single
server process serves the whole star system in v1; the room abstraction is the seam for sharding later.
Messages are JSON validated by Zod schemas from `protocol`. Encoding can change behind the same
schemas.

### 4.4 Client

Two applications on the same server (ADR 0018). The game is one scene: the overworld, outposts,
the ship, menus and the puzzle boards embedded in one frame (section 3.11). PixiJS v8 draws the
puzzle boards and (from M4) the space battle; the world is an isometric three.js scene that fills
the viewport for the whole session, and the boards open in a layer over it (ADR 0020). React with
Vite is the UI layer, used for in-scene cards, HUDs, menus and the spots hung on the geometry, not
for pages. The studio is React pages with the same PixiJS boards, from the shared `boards`
package (ADR 0019), with its bench beside them.

### 4.5 Data

Postgres via Drizzle ORM with generated migrations. Better Auth with its anonymous plugin for
guests and account linking to Discord and Google.

### 4.6 Hosting and operations

- Server and Postgres on Railway, deployed from `main`.
- Client as a static build on Vercel, deployed from `main`. The studio and the puzzle guides are
  static builds on Vercel too, each its own project (ADR 0019, ADR 0038, ADR 0042).
- Merging is releasing. After CI is green on `main`, one Actions pipeline deploys the server to
  Railway, waits for it to be healthy on the new commit, then deploys the client to Vercel
  (ADR 0014, `docs/DEPLOY.md`).
- Every pull request that touches code gets its own full stack from CI: a Railway environment
  duplicated from production with its own server and empty database, and a Vercel preview of the
  client built against it (ADR 0016, ADR 0017). Torn down when the PR closes.
- Structured logs via pino. Sentry for client and server errors. A Postgres event table for
  gameplay analytics (puzzle starts and completions, voyage outcomes). No third-party analytics.

## 5. Process

### 5.1 Build order

Puzzles first, each playable solo on a practice page before the next starts, because the puzzles
have to be fun or nothing else matters. Order: Cooling, Engines, Plating, Gunnery, Navigation,
Space Battle, Swordfighting. Cooling goes first because it is the simplest and stress-tests the
deterministic engine and replay pipeline on the easiest case.

The practice pages live on as a separate application (ADR 0018), the puzzle harness and since M9
the studio. A puzzle is
still proven there first, with its tester session, and only then embedded in the game.

### 5.2 Milestones

| Milestone | Definition of done |
|---|---|
| M1 | Cooling practice page live with guest accounts and ratings |
| M2 | All five duty puzzles live on practice pages |
| M3 | The one-experience shell (section 3.11): the overworld as home with in-world navigation and menus; one ship with embedded crew duty and a voyage between two outposts, no combat. The practice pages move to the harness |
| M4 | Space Battle versus AI raiders, boarding stubbed |
| M5 | Swordfighting boarding and the walkable outpost |
| M6 | OAuth upgrade (a guest links Discord or Google in place and keeps everything; returning players sign in), crews (found with a name and flag, invite, ranks, crew chat, crew-only ships, crews' colors on ships, tallies and the board of crews, pirates' cards), polish pass |
| M7 | The space reskin (ADR 0034): every word, the three.js world and the codebase move from the sea to space, with the mechanics unchanged and the database wiped. The puzzle boards' art waits for the owner's sprite pass, which has since landed for the sprites |
| M8 | Prototype puzzles (3.12, ADR 0036): eight new puzzles of the game's own, each a whole engine playable on the harness, in the owner's sprites (ADR 0037). Done when the owner has played all eight and chosen which, if any, go on |
| M9 | The puzzle studio (3.14, ADR 0042), in three steps, each usable alone. **The shell:** the harness renamed and redrawn, the tuning panel, seed control, the validity and replay guards, tester links on a first studio service, the smoke driving every board through its studio page and `/play`, the guides' capture repointed, the bench tools removed. **Chat and Save** (built): drafts kept by the service, the agent on a worktree, the model picker, per-turn revert, reset, and Save as a draft pull request from a GitHub App that a developer finishes (ADR 0045 to 0047, ADR 0049). The live build of the worktree is not built. **Assets** (built), in four parts: the sprite and sound panels and the swap on a running board (built, ADR 0050); takes kept in a Railway bucket and listed in their rows, with new takes through the chat (built, ADR 0051); picks kept in drafts, frozen in tester links and loaded by `/play` (built, ADR 0052); then Save placing picks (built, ADR 0053), each frame a file of its own and the atlases packed by the build (built, ADR 0054) |
| M10 | The lo-fi minimalist look (3.10, ADR 0061, ADR 0062, `BRAND.md`), in six steps. **The brand book:** `BRAND.md`, its specimen and the two ADRs, with no game code changed; done when the owner has picked the palette. **The proof:** the token module in `boards` and its hex test, the game's chrome and Cooling, with its guide recaptured and the marks setting gone from it; done when the owner has played it. **The boards:** the other six in the game, one pull request each, each deleting its frames and recapturing its guide. **The world:** recoloured and quietened. **The prototypes:** the eight, then the sprite tooling removed. **Sound:** the synthesized cues retuned and the sample pipeline removed |
| M11 | Deep prototypes on a ladder (3.12, ADR 0066). Each of the eight prototypes is deepened until mastery takes real skill (each new layer on the one verb, shown by bots to pay for skill, with a bait that loses) and is then learned on a ladder of two to four stages in its content file. **The pilot:** Salvage, with orders and volatiles and four stages, and the ladder in content and the studio (pull request #129). **The bots** (built, ADR 0067): a bot runner in the repository that plays one-move and rollout bots against any engine and prints the ladder table, so every puzzle's numbers can be run again. **The pitches** (picked, `docs/prototypes/m11-pitches.md`): one or two candidate layers, the bait and the stages for each of the other seven, picked by the owner in one sitting. **The puzzles:** one pull request each, in the order the owner picks, its design file, guide and pictures in step. Done when the owner has played every ladder and its thresholds are set by hand |

Every milestone ends with a tester session and a written retro before the next starts.

M3 was restarted. A first pass built the ship, a notice board and an isometric chart as pages on
the practice-page structure (pull requests #24 and #25, closed unmerged) and felt disjointed: the
test harness with ship pages bolted on (ADR 0018). The restart kept its ship reducer, duty
binding, server rooms and chart models as parts and built the one experience around them
(section 3.11, ADR 0020): the world as home, outposts and their buildings as the menus, the ship
and its stations in the scene, boards over it, chat and presence in the cantina and aboard. Its
tester session is next; the space battle (M4) opens as the captain's board in the same place.

M4 as built: engaging a hail deals the captain a battle board bound to the ship (ADR 0021); it
opens over the deck in the station layer, the ship's turn clock flies the plot, the crew's stations
feed it, and a win pays the tier's plunder through the ledger. Boarding is stubbed: a grapple that
lands ends the fight. The practice page and its presets are in the studio. Its tester session
follows M3's.

M6 as built: crews and the account upgrade are as described in 3.7 and 3.8 (ADR 0025, ADR 0026).
The polish pass that came with them: the top bar shows credits as a coin and a number and gains the
crew's flag; toasts can carry a button (look at an invitation, join crewmates in flight, keep the
pirate); every name is a way to that pirate's card; the ship lock reads as crew only and says who;
a few rough strings (an "M6 is coming" line in the menu) are gone. Launching from a docked station's board
brings the captain straight back to that station once she is under way. A raider's hail at a station no
longer pushes the board down or raises a toast over it: the station's bar turns red and pulses with
the hail, and for the captain Engage and Evade lie over the ship's bars until it passes, so nothing
above the board moves. Its tester session follows M4's.

M5 as built: the boarding melee (ADR 0022) and the walkable outpost, with the deck walkable too
(3.5, 3.11, ADR 0032). Walking is cosmetic: the server relays where each pirate walks to within their
place and no rule reads it. Its tester session follows M6's; with it every milestone has been built,
and the tester sessions and retros from M2 on are what remain. They run after M7, on the space
build.

M7 plan. The reskin was planned as six PRs, in this order (the last four landed as one, below). Each PR is green, each rewrites the parts of
this document it makes true, and `GLOSSARY.md` is the spec for every word and identifier.

1. **The plan.** ADR 0034, `GLOSSARY.md` with every word drafted, this plan, sections 1, 2 and 6,
   and CLAUDE.md.
2. **Rename and wipe.** Every identifier moves to the glossary's: code, folder and file names,
   content ids and content file names, message keys, protocol messages, routes, DB tables and
   columns. One ordinary migration empties every table, sign-ins included, so everyone returns as
   a new guest. No data is mapped, and old URLs do not redirect. The PR is behavior-neutral: no
   rule, number or message value changes, every engine, property and smoke test passes with only
   names changed, and the game still reads nautical. The identifiers in DESIGN.md and CLAUDE.md
   (file paths, config keys, rule 4's content files) follow the code.
3. **Words.** Every message value, content display name, the name lists, titles, flags and raider
   tiers take the glossary's words, in the game and the harness alike. Sections 3, 4 and 6 of this
   document are rewritten in the new words; section 6's "Original" column keeps the original
   game's words. The game now reads as space. The puzzle boards keep
   their nautical sprites, procedural fallbacks, backgrounds, water body, effects and sounds until
   the owner's sprite pass.
4. **The void and the outposts.** A starfield and a nebula for the sea, drifting dust for the
   clouds and drones for the gulls. Each outpost becomes an open-air rock: a crater rim dropping
   into the void, its props and its landmark (beacon tower, radar dish, ice geyser). The
   heightfield, the walking grid and the layout stay as built (3.5, 3.11, ADR 0032).
5. **The skiff and her deck.** The hull with a clear canopy that is drawn only when zoomed out, a
   tail fin carrying the crew emblem, the flag on an antenna mast, a boarding tube and an engine
   glow. The deck's layout stays as built, with each piece of gear replaced by its station (3.11).
6. **Pirates and bots.** Jackets, headgear and the captain's crest (3.6, ADR 0033). Bots take the
   deckhands' place, never mistaken for a player (3.4, ADR 0023).

The world PRs carry before-and-after screenshots for review. The shell smoke and the harness smoke
stay green throughout. If a mechanic reads wrong in space, it is noted for its own PR after M7, not
changed inside one of these.

M7 PR 2 as built: the code speaks space, and the game still reads nautical. Every identifier moved
to `GLOSSARY.md`'s, and every message key and placeholder moved with it while no message's text did.
Migration `0005_space_rename_and_wipe` empties every table, sign-ins included, and renames the four
columns that carried a nautical word. Three engines keep their old PRNG salt strings, so a seed
deals the same board as before. Scenery with no glossary identifier keeps its code names until the
world PR that redraws it, and comments in art files still describe what is drawn. `GLOSSARY.md`
records the identifiers this PR had to choose (a ship flies, a bot boots up and powers down).

M7 steps 3 to 6 as built. They landed together as one PR, a commit for each part, so the game was
never shown with space words over a sea world; with them M7 is built.

- **Words.** Every message value reads as space, in the game and the harness; `names.json` took
  its new adjectives and nouns, and a list of bot names. A bot is named as a bot ("Gasket-7"), no
  longer from the pirates' lists (3.4). The message table gained the keys the rename had dropped:
  seven harness presets had been showing their raw keys, and a test now holds every preset to a
  name. Four keys that still carried a sea word follow their text. `GLOSSARY.md` records every
  word this step had to choose.
- **The void and the outposts** (3.5, 3.11). The sea, its shader and the fog are gone; the void is
  one screen-covering quad. Each outpost is redrawn prop by prop on the heightfield it had, with a
  rock's underside added below the rim. The dice are rolled exactly as before, which a fingerprint
  taken before and after confirmed: the walking grids, doors, berths, label anchors, tap boxes and
  ground heights of all three outposts are identical, at both render qualities.
- **The skiff and her deck** (3.11). The code that lays out the deck (its grid, obstacles, posts,
  station spots and tap boxes) changed in five names and no number; everything drawn on and around
  it is new. The canopy
  is hidden on deck rather than faded, and the tail fin takes the glass the sails had.
- **Pirates and bots** (3.4, 3.6, 3.11). The five headgear and the jacket are redrawn on the
  walking figure and on the likeness, the plume became the crest, and bots are robots. The five
  flag emblems that changed name (rocket, ringed planet, satellite, crescent moon, gear) are
  redrawn as what they are called; until then a flag called a rocket still showed an anchor.
- **Around the world.** The landing page's waves became stars, and the page behind the world is
  the void's colors, so nothing flashes sea-blue before the scene draws.

After M7, as built (ADR 0035): the owner played the space build and found it still an island with
a boat tied up at it, because M7 had changed each thing's surface and kept its outline. The
outposts and the skiff are redrawn so no outline of the sea is left (3.5, 3.11).

- **The outposts.** A flat floor inside a raised crater rim takes the place of the rise and its
  pale ring, masts, dishes and panels the place of the antenna palms, tanks, cargo and vents the
  place of the potted trees, an arm with a gate and clamps the place of the gantry of planks, and a
  lattice mast the place of the banded tower. The dice are rolled afresh.
- **The skiff.** A closed hull that is cut away aboard takes the place of the open deck under a
  canopy. The bridge moved forward, and the mast, the stays and the flying flag are gone.
- **The same world on every renderer.** A software renderer used to lay out fewer boulders, which
  gave software and GPU clients different walking grids on the same outpost. Now it only draws the
  same world more cheaply, and so do the boards. A unit test in the client walks every outpost and
  the deck.

What M7 leaves for later: the tester sessions and retros; and the codename. No mechanic
was changed, and none was found that needs to be: a flag still flies and is sewn in a vacuum, and
pirates walk an open rock bareheaded, which is the tone, not a fault.

M11 plan. Salvage, the pilot, set the way each puzzle goes (ADR 0066, the `puzzles` skill's rule
26), and taught two things the plan keeps:

- **A one-move bot cannot judge a layer.** Salvage's first layer, contracts, looked like depth and
  was not: every bot got its worth without trying. It took a rollout bot, which plays its best
  lines a few hauls on with a fresh random stream, to tell a layer that rewards planning from one
  that pays for anything. So the bots come before the pitches, kept in the repository rather than
  in a session's scratch files.
- **A pitch is the owner's call, and cheap to batch.** The layers are design: each puzzle's are
  pitched with a quick bot check where one is cheap, and the owner picks for all seven at once.

Then one pull request a puzzle. They touch their own files (engine, content, board, page, guide),
so two or three can be built side by side once their pitches are picked, and merged one after
another. The order is the owner's once the pitches are in; Overload and Racks, whose scoring has the
most room for a layer, are the likely first. The ladder's thresholds are set from bots and are
guesses: the milestone's tester session plays all eight ladders and sets them by hand.

M11's pitches as picked (`docs/prototypes/m11-pitches.md`): Cutting's order, Racks' manifest and
Deflectors' locks are built first, side by side; then Overload's draw (tuned down until it is no
longer half a free gain), Reactor's core pressure and Tug's pairs (with the runner letting a puzzle
name its plain bot). Scanner's lead failed a second look and was dropped; its new pitch, the mark,
was picked and is built with the second wave.

M11's bots as built (ADR 0067): `packages/bots`, run as `pnpm --filter @openseas/bots ladder
<puzzle|all>`. Each prototype teaches the runner its choices, its pace and its end in one file,
`bots/src/games/<id>.ts`, and brings the bots its tuning notes were set with and its baits. Every
puzzle gets a careless bot, a one-move bot and a rollout bot; Scanner, whose contacts are hidden,
gets only bots that read the board. The table runs every bot on every stage from the content file
and checks that careless play lands a tier below plain play and that each bait loses. The tests
replay every bot's log as the server would.

### 5.3 Testing and quality

- 3 to 5 named testers from the owner's Puzzle Pirates-playing friends, on a private Discord
  server with a feedback channel and a form link per milestone. The server doubles as voice chat
  during pillages.
- Hard metrics tracked from M1: input-to-render latency, server tick jitter, puzzle round
  completion rate.
- Every puzzle engine gets property-based tests for determinism (same seed and moves give the
  same state) before it is wired to the server.

### 5.4 Development workflow

- Node 22 LTS, pnpm, Docker Compose for local Postgres. One `pnpm dev` starts database, server,
  and client.
- Claude works on branches and opens PRs. CI on GitHub Actions runs typecheck, Vitest, and
  Playwright smoke tests: the studio's per-puzzle smoke (which drives every board on `/play`, each
  puzzle's studio page and its tuning panel, and the voyage bench), a smoke of the game's shell, from the chart to a board and back
  once M3 lands, and a smoke of the puzzle guides (every guide renders and its pictures load). The owner reviews and merges.
- Private repository through the placeholder-art phase. Open-sourcing and license are decided
  when art direction lands.

## 6. Deliberate differences from the original

Maintained as they arise.

| Area | Original | openseas | Why |
|---|---|---|---|
| Setting | Pirates on the sea | Space pirates in one star system: asteroid outposts joined by lanes, a skiff, raiders, plunder paid in credits. Every mechanic is unchanged | The owner's choice of look and feel; it also puts the game further from the original (ADR 0034) |
| New puzzles | None of these | Eight prototypes in the studio (3.12): Salvage, Overload, Deflectors, Reactor, Scanner, Tug, Racks, Cutting. None is a port of an original puzzle | The owner wants puzzles that are the game's own; they are tried in the studio before any gets a role (ADR 0036) |
| Distilling | A crafting batch that ends after twelve columns rise, scored by the average of the columns sent up; any column that is not pure light ends the run | Refining, a prototype in the studio on a 120 second round, ticked (ADR 0080). A round is points on the clock, not an average; a column that sinks with no vapour (a dump) leaves the run alone; a rising column with tar or smoke costs points; swaps are diagonal only on the honeycomb, each fraction rising past one partner and sinking past another the same everywhere (a tar block rises past vapour and sinks past oil), and one drag carries a piece through every swap it is dragged over; every second spilled vapour comes back as smoke on the vapour nearest the outlet; the project in `puzzles/refining` (1.0) turns the tower a quarter, its rows flat and every other one half a piece over, every row draining down into an outlet that is the bottom row and fresh feed entering at the top, so the board stands tall on a phone ; the project at 2.0 (ADR 0171) goes back to the original's shape and round: the tower drains sideways again, eight columns of six, and the round ends when its tank holds eight rising columns, a clock only behind it; a column that sinks costs nothing and counts for nothing, a rising column is paid a piece at a time, only a rising column ends a run, and a tank filled clear plays on; it keeps a column of six, smaller than the original's, a draw every ten seconds and a draw by hand | More of the score on planning: sorting the feed into clear columns and dumps is what the run pays for, and drawing early on luck does not pay (rules 7, 13 and 17 of the `puzzles` skill); no crafting yet to tie a batch to |
| Poker | Hold'em between people at a parlor table, for coins, played on as long as they like | Showdown, a prototype in the studio (ADR 0082): fixed-limit hold'em against three rivals in the engine, each dealt a style it plays all game and shown at its seat; a knockout from ten chips each, with all ins and side pots, won when every rival is out; scored on the rivals outlasted and how fast the table is won | One verb with three costed choices reads at a glance and plays one-thumbed; a round played alone needs opponents it can be read and rated against, and an end; a score that only grows never pays leaving and never goes below nothing |
| Treasure Haul | A haul after a won fight, played while the ship stays by the wreck; gems dealt with the coins; any run a cascade | Tractor, a prototype in the studio on a 90 second round (ADR 0078). New loot never completes a run as it arrives, so every later wave was on the field to be seen; caches brought aboard in one swap pay by their number squared; beacons (the gems) arrive after every five scoring swaps | More of the score on planning than on the refill (rules 7 and 13 of the `puzzles` skill); no role yet to tie the round to a wreck |
| Treasure Drop | A parlor game for two people; a multi-coin pays its slot times its count; the original's slot values and targets | Freefall, a prototype in the studio against a rival the engine drops for, rated on the player's lead (ADR 0081). A cluster pays its berth by its count squared, so a planned cluster beats lucky singles. The shaft keeps the original's widening tree, a few drop lanes over many berths, but its widths and rows are tuning numbers; five legs where the original plays four; its own berth values and quotas | Planning pays more than luck (the `puzzles` skill, rule 13), and a round played alone needs an opponent it can be rated against |
| Blacksmithing | A crafting puzzle; a session ends the moment the hammer has nowhere to land, scored by the squares left unstruck; the next symbols are hidden | Forging, a prototype in the studio, untimed: the round ends when the plate is set or the press has nowhere to land, as in the original (ADR 0082). The next three marks are shown. The score is mostly how far into the plate the round got, as the original's is, but in points: the n-th strike scores n and a whole plate a bonus, with chains, sets and weaves on top, a weave's k-th set paying k times | What the player plans around is shown (rule 7 of the `puzzles` skill), and points reward the chains and sets the original's symbols make; no role yet to tie the plate to crafting |
| Shipwrightry | A shipyard job: the tide rises, closes the chain window and sweeps a pattern away; a flag counts the patterns and ends the job; chain names by length | Assembly, a prototype in the studio on a 240 second round (ADR 0084). The round's clock replaces the tide and the flag, and a chain ends only on a swap; a chain's place is capped at six; callouts say the chain's number; a fit's parts are replaced where they stood, and nothing falls; blueprints come from a fixed pool of sixteen, dealt from a shuffled bag | One clock like every prototype's; a bay that keeps its shape, and a pool a player can learn, let a player plan; no role yet to tie a round to a ship being built; the original's chain names are its own |
| Spades | Four people in two partnerships, playing to a target score; a set contract and a broken nil lose points, so a side's score can fall below zero | Pact, a prototype in the studio (ADR 0087): the player and a partner against two rivals, all three played by one rule in the engine that sees only its own seat; a sitting of four hands; a hand never scores below zero for a side, so the total only climbs; a side whose rivals fall short of their pact scores 10 a trick of it; four-colour traditional suits drawn in code | A round played alone needs a partner and rivals; a total that only climbs reads at a glance and keeps a bad hand from wiping out a sitting, while a missed pact still costs the hand; with no race to a target, a set is paid to the side that made it |
| Drinking | Two to six pirates around one grid; a round runs to a score or until every square is stained; every line pays the same however many are made at once; the other pirates' choices hidden | Pouring, a prototype in the studio against rivals the engine plays (ADR 0085). A round is a fixed number of turns each; lines served by one pour pay by their number squared, so a row and a column at once are four times a line; every rival's hand is on show; a drink waiting in hand gains value for a few turns only | A round that ends where a player can see it coming, and more of the score on a planned cross than on a lucky fill (rules 7 and 13 of the `puzzles` skill); no role yet to put pirates at one bar |
| Ship ownership | Individuals and crews | Individuals only in v1 | Simpler model; owner likes personal ships |
| Crew ranks | A long ladder of ranks with fine-grained permissions | Three: commodore, officer, spacer | A crew of friends needs a leader, recruiters and everyone else; more can be added to the enum |
| Flags | A flag is an alliance of crews | A flag is a crew's own banner; no alliances | Alliances need more crews than the design point has; the word reads naturally on a ship |
| Crew-only ships | Crew-owned ships, with who may sail one set by rank | The owner's toggle: crew only lets the owner's crew board | Ships are personal (3.4); the crew is the invite list |
| Crew records | Fame from deeds | Voyages, victories and plunder counted on the crew; the board of crews ranks by plunder | Plain numbers players can read and chase |
| AI crew | Hired at port for wages, with their own ratings, and sent to a station by the captain | Bots boot up by themselves when a ship launches short of `minCrew`, work the open stations the class lists in order, step aside for any pirate and come back after a rest; free; powered down at the dock | Short crews still fly a working ship; no economy yet; the pirate's choice of station always wins (ADR 0023) |
| Anti-cheat | Client-reported scores | Server replay verification | Cheap once engines are pure |
| Evading raiders | Can fail | Always succeeds in v1 | Nothing to lose yet |
| Loss consequences | Cargo and damage costs | None in v1 | No economy yet |
| Accounts | Username and password | Guest-first with OAuth upgrade | Zero first-session friction |
| Appearance | Clothing items bought from shoppes, owned and worn | A free look: a jacket color and headgear from content, changed any time; nothing to own | No economy yet; identity without inventory, and room to price some looks later (ADR 0033) |
| Outpost | Large walkable towns | One small walkable town per outpost: dock, shipyard, notice board, plaza and cantina, the same layout on every outpost and each its own by landmark and ground | Scope: a town a phone can show; the rooms are cards over the world, not interiors |
| Walking | Server-tracked positions, avatars bump into each other | A tap sets a walk target the server relays to the place; every client paths the same grid, and pirates pass through each other | Nothing reads a position in v1; one small message per tap (ADR 0032) |
| Ship in flight | Continuous movement | A turn every `turnSeconds`; each station's board points since the last turn become its output as a percentage of par, clamped to that station's own `outputCapPercent` | Pure engine on the server; the client eases the ship between snapshots (ADR 0020); a cap per station lets lumpy puzzles' seals and constellations reach the ship whole (ADR 0030) |
| Duty boards aboard | Continuous play at a station | Boards of the practice length dealt back to back; a board cut short by docking or standing down counts but moves no standing | Rated rounds stay whole rounds; the ship still gets every point |
| Raider encounters | A fight | Hailed in a window along the leg; the captain engages or evades, or the raider loses interest after `hailTurns` | One hail per leg keeps a leg readable |
| Space battle turn | Moves placed as tokens arrive, resolved on a timer | The whole plot is one `commit` move; the ship's turn clock (the practice clock in the studio) flies it as it stands | A pure engine with no clock; the log is the fight (ADR 0021) |
| Space battle raider | Server-side AI | A scripted policy inside the reducer, drawing on the fight's PRNG | The replay reproduces the raider, so a fight can be reviewed and verified like any round |
| Space battle ship size | Sloops, cutters and larger ships | Skiffs only: one cell, one shot a side per move | Skiff only in v1 (3.4) |
| Space battle solar currents and gravity wells | Winds push once on entry; whirlpools carry and spin | Solar currents carry a ship a cell every segment it sits on one; gravity wells spin her a quarter turn each segment | Simple rules that read on a phone grid; sitting on either is a choice |
| Space battle ramming | Damage by size | Both ships take `ramDamage` and neither moves | Equal ships |
| Space battle sinking | Ships do not sink against brigands | A wrecked hull ends the fight, won or lost; no ship is lost | No permanent loss (3.4) |
| Space battle boarding | A swordfight | A grapple from alongside against a hull at `grappleDamage` or worse ends the space battle at once; the sounder hull boards when both could, and the melee decides the plunder (M5) | Either boarding opens the melee; whoever boards, the crew that holds the airlock takes the purse |
| Swordfight deal | Each pirate is dealt their own pieces | Every board in a fight takes pairs from one shared stream, the nth pair the same for all, derived from the fight's seed; aboard, every pirate's own board is given the melee's seed as `dealSeed`, so the whole crew is dealt alike | An even fight: nobody gets better pieces by luck |
| Swordfight pairs | Fall in real time | The move is the column and rotation the pair rested in, at its tick; the engine drops the halves; a rest sooner than `dropTicks` after the pair appeared is refused | One move per pair keeps the log small; the tick bounds how fast a hand can be (ADR 0015) |
| Swordfight slabs | Rectangles of a color fuse into a big block | Same: a two-by-two fuses, a slab grows by a full strip along a side, and can hang over a gap | Faithful; the strip rule keeps fusing deterministic |
| Swordfight attacks | Sprinkles land on the opponent at once, in the sword's pattern | Scrap waits on the target board and lands at its next drop or after `landAfterTicks`; it first cancels scrap waiting on the sender's board | A beat to see an attack coming and answer it; the timer means stalling never dodges one |
| Swordfight scrap ripening | Grey until it turns, with no word of the color | Scrap is dealt its color as it lands and shows it the drop before it turns | Planning around what is coming is the skill; a hidden color is luck |
| Swordfight team targeting | Attacks spread over the opposing team | Each attack goes whole to the opposing board with the least on it | Reads on a phone: one board takes the hit, and the lightest one |
| Swordfight opponents | Other pirates, or brigands when boarding | Raiders (and lab allies) are a scripted hand inside the reducer; a melee aboard routes attacks between every pirate's own fight and the raider crew's | A practice fight replays from one log; each pirate's board aboard verifies on its own (ADR 0022) |
| Swordfight rating | Head to head | By attack a minute, with every win in a band above every loss, scaled by the raider tier, against content thresholds, in practice and aboard alike | No human opponent until duels; head-to-head rating comes with them (as Space Battle, ADR 0021) |
| Space battle rating | Head to head | By the hit margin and the win, scaled by the raider tier, against content thresholds, against AI raiders | No human opponent until player-versus-player in flight (ADR 0021) |
| Space battle tokens | Typed tokens from the sails | The ship's turn output as tokens: half forward, the rest split between the turns; Navigation adds `navTokens` | One number from the ship, split the same way every time |
| Cooling specials | Crab, pufferfish, jellyfish | Slag, Spark Charge, Magnet | Original names (ADR 0001, ADR 0034); same roles |
| Tile art | Illustrated pieces | Flat pictograms drawn in code on one shared palette, one silhouette a kind (or one cut-out where the rules fix the outline); no images and no marks setting | One look for the game and the studio that code can hold exactly; outlines keep kinds apart without color (ADR 0061, ADR 0062, which superseded the sprite atlases of ADR 0031) |
| Cooling hints | None | Idle hint in unrated practice only | Teaches newcomers; rated rounds stay unaided |
| Cooling scoring | Original's table | n(n-2) per group, times groups, times a capped cascade table; slag lifted together 15 × k²; a capped streak multiplier that survives one setup swap | Rewards planned multi-group swaps over refill luck (the owner's reward review); tuned in playtests |
| Cooling heat | Driven by the ship | The ship's heat, never read below 3 rows, logged as the signal `level`, which the server vouches for (ADR 0029, ADR 0106); off a ship, as in the studio, the board keeps its own heat | Replays stay self-contained: the log is the whole story (ADR 0003). Heat that never reads cold keeps slag setups on a sound ship's board |
| Divergent puzzle round | n/a (client-reported) | Rejected outright, unrated, logged | Engines are deterministic; any mismatch is a bug or a cheat |
| Engines piece control | Free fall in real time | The move is the resting position; the engine checks it is reachable from the entry by sliding, turning and falling | One move per pair keeps the log small while steering under injectors stays possible (ADR 0015) |
| Engines injectors | Targets on fixed structures | Injectors are shapes (bars, stacks, L's, squares) with outlined targets and blanks; shelves sit under their bottom cells; a cleared one is dealt again elsewhere | Same role, original layouts; shapes make tucking and stacking matter |
| Engines scoring | Original's table | Run of n scores `runPoints * (n - 3)`, injector scores `injectorPoints` per target, times groups, times a steep capped chain table | Chains through the core are the skill; tuned in playtests |
| Engines flameout | Board full ends the board | The core is cleared for `flameoutPenalty` points and play continues to the clock | A filled board should cost, not stop, a two-minute practice round |
| Duty round length | Real-time play at a station | Every round runs its clock; move limits only bound the move log, and no pace is checked | Scored per second, as the ship pays; quick players should feel quick |
| Timed puzzle rounds | Real-time simulation | Integer ticks carried in every move; the server rejects ticks ahead of the wall clock | Keeps engines pure and replayable (ADR 0015) |
| Plating breaches | Grow in real time when unattended | Dealt as unions of pentominoes; widen by one cell after `growAfterMoves` plates placed elsewhere | Move-driven growth keeps the engine pure; pentomino unions guarantee a flawless seal is possible |
| Plating placement | A plank must sit wholly on the hull and clear of other holes | A plate may hang off the board, or lie over other breaches or plated hull; it joins the breach it covers most of, and the parts that are not laid count as waste | Playtest: a breach near an edge or another breach could not be worked in the orientation on offer |
| Plating sealed breach | Planking stays visible | Plates come off and the hull is free again; a new breach is dealt | Keeps a practice round busy on a small board |
| Plating scoring | Original's table | Area times `basePerCell` times a rating multiplier, brushing bonus, times a flawless streak capped at ×2 | An uncapped streak let one late slip decide a round; tuned in playtests |
| Gunnery firing | The captain fires loaded cannons in sea battle | On the Gunnery board a loaded turret fires itself after `fireAfterTicks` and comes back clear, for the gunner's score; the ship keeps a count of loaded turrets from Gunnery output, and in a space battle the captain fires those | The board stays a whole puzzle of its own; the captain still decides when the ship's turrets speak (ADR 0021) |
| Gunnery broadside | The captain decides when and which guns fire | Every turret fired since the last broadside scores `broadsidePoints` | Playtest: nothing rewarded loading more than the nearest turret; a broadside also sets up what the captain wants from gunners in M4 |
| Gunnery supply | Pieces come into play around the board | One feeder drops a previewed, bag-shuffled stream down the middle; unsteered pieces roll out a hatch | Playtest found random spawns unreadable; a single stream makes every arrow a clear decision |
| Gunnery collisions | Pieces bounce off each other | Pieces queue behind each other; only head-on meetings turn both back | Bouncing made routes impossible to predict |
| Gunnery jammed turret | Takes pieces and wastes them | Turns everything but coolant away | A jam costs the load and the combo; it should not also eat the next pieces |
| Gunnery route preview | None | A piece headed into a turret shows its route, cream dots if it will load and red crosses if it will jam | Makes a busy deck readable; routes for every piece were noise in playtest |
| Gunnery deck | One board | A random pick from content maps each round, each checked for no built-in loop and every turret in reach | Playtest: on one board, players found the loop and worked off it all round; a new board keeps them reading routes |
| Gunnery arrows | Limited | No limit, one per deck tile | Playtest: the cap made routing around the crates a chore; the move log is still bounded by `maxMoves` |
| Gunnery time | Continuous rolling | One cell per tick of `tickMs`, carried in the move log | Pure engine; the client interpolates between ticks (ADR 0015) |
| Gunnery coolant | Cleans fired or misloaded cannons | Clears a jammed turret; splashes harmlessly in a clear one | Firing no longer jams, so coolant is only for jams |
| Navigation time | Stars fall in real time | One star in the sky at a time, falling `fallTicks` to `fallTicksMin` on the engine clock, carried in the move log | Pure engine; the server can tell a stalled star from a quick one (ADR 0015) |
| Navigation entry | Stars fall into the top of the chart | Same: the top octant; a tap or enter brings the star down early | A fixed entry keeps the mental model stable: bring the right spot to the top |
| Navigation landing | A star stops against the first star it meets; stars slide inward when the ring under them opens | Same; the outer slot taken means no room | Columns stay packed, so turning an inner ring moves the rings outside it too |
| Navigation lost heading | Turns the ship around | Sweeps the top column, costs `lostHeadingPenalty`, breaks the chain | No ship yet; the sweep keeps the chart playable (as a flameout in Engines costs rather than stops) |
| Navigation runs | Rows of a kind clear | Three or more loose stars of a kind around a ring or down a column clear for `runPoints * (n - 2)`; stars on markers never do | Gives strays an outlet; charted stars must stay safe from it |
| Navigation constellations | Fixed progression | Size grows with completions; half the kinds are drawn from stars already on the chart | Keeps stray stars useful on a small chart |
| Navigation scoring | Original's table | `n * n * starPoints` times a chain capped at ×2, plus `n * starPoints` per landing saved under `2n` | Charting cleanly is the lever, not going long without a lost heading; tuned in playtests |
| Navigation hints | None | After a pause in unrated practice, chevrons on the ring to turn | Teaches newcomers, as in Cooling; rated rounds stay unaided |
