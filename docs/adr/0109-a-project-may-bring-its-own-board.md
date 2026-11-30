# 0109. A project may bring its own board, written on a board SDK

Status: Accepted. Supersedes ADR 0102 decision 2 where it says a project holds no board code and one
board draws every project, and decision 10's order for the game's other solo puzzles. Builds on ADR 0102
to ADR 0107. Nothing is built by this record: it settles the design and the order of the work.

## Context

ADR 0102 gave every project one board: `GridBoard` in `boards` draws any project from its events, its
document and its skin, and "when a puzzle needs something the board cannot draw, the board or the skin
document grows for every project". Swap and Cooling fit it. The four solo puzzles still to move do not:

| Puzzle | What the one board would have to learn |
|---|---|
| Gunnery | A rim, a watched zone of the next pieces, events that arrive on ticks |
| Engines | A falling pair in hand, turned and hurried before it lands |
| Plating | A tray to take from, and a plate in hand, turned and flipped |
| Navigation | Rings in place of a grid, and a turn |

Gunnery's move had begun on the old plan and grew `GridBoard` three ways in one pull request. Each move
after it would grow it again, into one large machine every puzzle has to fit, and Cooling already plays
plainer aboard ship than the board it replaced (ADR 0106 decision 5). The owner judged that a board of
its own per puzzle is the better shape, as long as it is built in the studio like everything else in a
project, and the design was settled in a grilling of some thirty questions, written up as "The board: a
puzzle's own screen".

## Decision

1. **A project may hold a board file, `board.ts`.** It is the rules file's twin: the rules say what
   happens on the loop every puzzle shares, and the board file says what a player sees and touches on a
   board SDK every puzzle shares. A project without one is drawn by the stock board, which is today's
   `GridBoard` rebuilt on the SDK, so a new project still plays from its first minute.
2. **Events in, moves out.** A board file is given the document, the skin, the theme, the seat it draws
   for and that seat's events in order. It hands back moves, and may ask for a preview, which the host
   answers by trying the move on a copy and returning the events it would report. It is never given a
   round's state and never computes a score.
3. **A board file mirrors a rules file.** `export default board(document, [parts])`. It is plain
   TypeScript with no React, imports only the board SDK and the document beside it, and names no clock
   and no timer. A lint holds it to that, as the purity lint holds `puzzle`.
4. **A board describes a scene, and the SDK paints it.** A scene is laid out on a sheet measured in
   cells and holds six kinds of thing: the field, zones, pieces, marks, readouts and canvases. A canvas
   is the raw 2D canvas for what a puzzle paints by hand. Every piece a seat can see is in the scene
   even where a canvas paints over it.
5. **A board part has four optional hooks:** `arrange`, `play`, `touch` and `rest`. Every part's
   `arrange` runs in order. An event or a gesture goes to the first part that claims it. A part may keep
   state of its own, which starts again every round and is never logged.
6. **The SDK keeps what is the same on every board.** It lays each event's board changes on the scene
   before any board code runs and plays an unclaimed event by the skin's motion. It plays the skin's
   cues, marks, rising points and callouts. It recognises each gesture the document can name and reports
   places, runs the one key scheme through those recognisers, holds settling, the ceiling and reduced
   motion, glides a tick's travel over one tick, and plays an event the default way when board code
   throws.
7. **The SDK is a new package, `board`, beside `puzzle`,** with no runtime dependencies, drawing on the
   plain 2D canvas. `boards` keeps the React wrapper a host mounts a board with.
8. **One test holds every project's board.** A scene is data, so a board runs headless. The projects
   test replays each witness round through the project's board and holds the scene to the round after
   every event, holds every declared move to being makeable by keys alone, and holds every piece to a
   drawing from the skin. A project still brings no test code.
9. **Stock parts are built when a puzzle needs them,** each as a stock part from the start: a grid field
   with a rim, a watched zone, tap and drag first; rings and turn with Navigation; a zone to take from
   and a piece in hand with Plating; a falling piece in hand and hold with Engines.
10. **The studio gains a Board section** on a project's page, beside Rules: the board file in the code
    editor of ADR 0105, typed against the board SDK and built in the page as it is typed.
11. **Boards for several seats wait** until the engine has seats, as ADR 0102 decision 10 already has the
    four puzzles with more than one seat wait.
12. **The order of the work.** This record and the domain guide. Then the SDK, pulled out of `GridBoard`,
    with Swap on the stock board playing as before. Then Cooling's board rebuilt on the SDK as the pilot,
    to match the board ADR 0106 deleted as closely as it can: the heat line, slower swaps under it, the
    preview of a swap and the callout for a double. Then the studio's Board section. Then Gunnery in one
    pull request, its folder, rules, witness rounds, server side and board together. Then Engines,
    Plating and Navigation, one change each, each with its board.

## Consequences

- Adding, copying, renaming or deleting a puzzle still changes nothing outside its folder, and now that
  holds for how it looks and plays by touch as well.
- A puzzle's feel is no longer bounded by what one shared board has learned. The cost is code per
  puzzle, which the stock parts and the default playing of events keep small: Swap's whole board is one
  line.
- The Sprites and Sounds editors and a second theme keep working on every board, because pieces and
  feedback come from the skin through the SDK and never from board code.
- A board file is trusted code that runs in the browser, as a rules file is (ADR 0102 decision 5).
- `GridBoard` stops growing. Gunnery's open pull request stays a draft until the pilot has landed.
- The names of the SDK's functions are not settled here. They settle when the SDK is pulled out of
  `GridBoard` and Cooling's board is written on it.
