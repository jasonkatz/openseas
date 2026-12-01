// The one test (ADR 0102): every folder in puzzles/, and the stock starter, held to the same things. No
// project has a test of its own, and nothing here names one. A puzzle that seems to need a test of its own
// is showing that the engine or the domain is missing something.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawingKeys, mount, seenOf, settle, type Mounted } from "@openseas/board";
import { advance, groundAfter, hint, listMoves, play, preview, read, replay, seenAfter, seenEmpty, shapeProblems, signal, start, witnessProblem, type AnyMove, type Cell, type Composed, type Entry, type Event, type Round, type Seen, type SeenGround } from "@openseas/puzzle";
import { STARTER, boardProblems, buildBoard, buildParts, cellsOf, partsProblems, skinLacks, wordsLack, type Project } from "../src/index.js";
import { DEALT } from "@openseas/puzzles/dealt";
import { filesOf, folderOf, loadProject, projectIds, strayFiles } from "../src/node.js";

const ids = [...projectIds(), STARTER];
const projects = new Map<string, Project>();
for (const id of ids) projects.set(id, await loadProject(id));
const composed = (id: string): Composed => {
  const c = projects.get(id)!.composed;
  if (!c) throw new Error(`${id} is invalid: ${projects.get(id)!.invalid.join("; ")}`);
  return c;
};

/** A round played out by the puzzle's own hint, or its first listed move, a move a second. */
function played(p: Composed, seed: string, stage: string, moves: number): Round<AnyMove> {
  let round = start(p, { seed, stage }) as Round<AnyMove>;
  for (let n = 1; n <= moves && read(round).ended === null; n++) {
    const view = advance(round, { at: n * 1000 });
    const move = hint(view) ?? listMoves(view)[0];
    if (!move) break;
    const next = play(round, move, { at: n * 1000 });
    if (next.last.refused) break;
    round = next;
  }
  return round;
}

it("finds Swap among the projects, by reading the folders", () => {
  expect(projectIds()).toContain("swap");
});

describe.each(ids)("the project %s", (id) => {
  it("is its folder and nothing else: a document named for it, and no file a project does not have", () => {
    const files = filesOf(folderOf(id));
    expect(strayFiles(files)).toEqual([]);
    expect(Object.keys(files)).toEqual(expect.arrayContaining(["puzzle.json", "parts.ts", "skin.json", "words.json"]));
    expect(JSON.parse(files["puzzle.json"]!).id).toBe(id);
  });

  it("is a puzzle document as its file is written: every key a document has, none it does not, each of its kind (ADR 0145)", () => {
    expect(shapeProblems(JSON.parse(filesOf(folderOf(id))["puzzle.json"]!))).toEqual([]);
  });

  it("says what every text is for and whether it is a line or prose, and keeps every line on one line (ADR 0140)", () => {
    const project = projects.get(id)!;
    for (const text of project.document!.texts) {
      expect(text.description?.trim().length ?? 0, `${text.key} has no description`).toBeGreaterThan(20);
      expect(text.description, `${text.key} is described by its own text: a description names nothing from a theme`).not.toBe(project.words[text.key]);
      expect(["line", "prose"], `${text.key} says no form`).toContain(text.form);
    }
    expect(project.document!.texts.find((x) => x.key === "how_to")?.form).toBe("prose");
    expect(wordsLack(project.document!, project.words)).toEqual([]);
  });

  it("is valid: its document and parts compose, its settings keep their bounds, and a round starts", () => {
    expect(projects.get(id)!.invalid).toEqual([]);
  });

  it("lacks nothing: every drawing, cue and text it needs, a board that draws, and witness rounds that still replay (ADR 0142)", () => {
    expect(projects.get(id)!.lacks).toEqual([]);
  });

  it("keeps the rules a parts file keeps, and builds in the studio to the parts it builds with the host", () => {
    const files = projects.get(id)!.files;
    expect(partsProblems(files["parts.ts"]!)).toEqual([]);
    const built = buildParts(files["parts.ts"]!, JSON.parse(files["puzzle.json"]!));
    expect("parts" in built ? built.parts.map((p) => p.name) : built.problem).toEqual(composed(id).parts.map((p) => p.name));
  });

  it("gives the same round from the same seed and moves, at every stage", () => {
    const p = composed(id);
    for (const { stage } of p.document.ladder)
      fc.assert(
        fc.property(fc.string({ maxLength: 12 }), (seed) => {
          const a = played(p, seed, stage, 8);
          const b = played(p, seed, stage, 8);
          expect(JSON.stringify(read(b))).toBe(JSON.stringify(read(a)));
        }),
        { numRuns: 12 },
      );
  });

  it("replays a round from its log to the same read", () => {
    const p = composed(id);
    for (const { stage } of p.document.ladder) {
      const round = played(p, `replay-${stage}`, stage, 12);
      const again = replay(p, round.seed, round.settings, round.log, round.stage);
      expect(JSON.stringify(read(again))).toBe(JSON.stringify(read(round)));
    }
  });

  it("deals a board that passes its check, from any seed", () => {
    const p = composed(id);
    for (let n = 0; n < 40; n++) expect(() => start(p, { seed: `deal-${n}` })).not.toThrow();
  });

  it("is drawn from its events alone: the board and the terrain they make are the round's", () => {
    const p = composed(id);
    if (p.document.board.shape !== "grid") return;
    let round = start(p, { seed: "seen" }) as Round<AnyMove>;
    const size = read(round).board;
    let seen = round.last.events.reduce(seenAfter, seenEmpty(size[0]!.length, size.length));
    let ground: SeenGround = round.last.events.reduce(groundAfter, size.map((row) => row.map(() => null)));
    expect(ground).toEqual(read(round).ground);
    for (let n = 1; n <= 10; n++) {
      const move = hint(round);
      if (!move) break;
      round = play(round, move, { at: n * 1000 });
      seen = round.last.events.reduce(seenAfter, seen);
      ground = round.last.events.reduce(groundAfter, ground);
      expect(seen).toEqual(read(round).board);
      expect(ground).toEqual(read(round).ground);
    }
  });

  // ---- its board (ADR 0109 decision 8): its own board file's, or the stock board. A scene is data, so it runs with no screen.

  /** The project's board, mounted for a round, with every move it hands back kept. */
  function seated(round: Round<AnyMove>): { player: Mounted; made: AnyMove[]; now: { round: Round<AnyMove> } } {
    const p = projects.get(id)!;
    const made: AnyMove[] = [];
    const now = { round };
    const player = mount(p.board!, { settings: round.settings, skin: p.skin, words: p.words, host: { move: (m) => made.push(m), preview: (m) => preview(now.round, m) } });
    return { player, made, now };
  }
  /** The rounds a board is held to: each witness round, entry by entry, and a round played by the puzzle's own hint. */
  function keptRounds(): { start: Round<AnyMove>; log: readonly Entry<AnyMove>[] }[] {
    const p = composed(id);
    const hinted = played(p, "board", p.document.ladder.at(-1)!.stage, 10);
    return [...projects.get(id)!.witnesses, { seed: hinted.seed, stage: hinted.stage, settings: hinted.settings, log: hinted.log }].map((w) => ({ start: start(p, { seed: w.seed, settings: w.settings, stage: w.stage }) as Round<AnyMove>, log: w.log as readonly Entry<AnyMove>[] }));
  }

  it("keeps the rules a board file keeps, and builds in the studio to the board it builds with the host", () => {
    const p = projects.get(id)!;
    expect(p.boardProblem).toBeNull();
    expect(p.board).not.toBeNull();
    const source = p.files["board.ts"];
    if (source === undefined) return;
    expect(boardProblems(source)).toEqual([]);
    const built = buildBoard(source, JSON.parse(p.files["puzzle.json"]!));
    expect("parts" in built ? built.parts.map((x) => x.name) : built.problem).toEqual(p.board!.parts.map((x) => x.name));
  });

  it("is drawn on its board from a kept round's events alone: the scene holds what the round holds after every event, each piece in a drawing from the skin", () => {
    const p = projects.get(id)!;
    if (p.document!.board.shape !== "grid") return;
    for (const kept of keptRounds()) {
      let round = kept.start;
      const size = read(round).board;
      const { player, now } = seated(round);
      let seen: Seen = seenEmpty(size[0]!.length, size.length);
      let ground: SeenGround = size.map((row) => row.map(() => null));
      const hold = (events: readonly Event[]): void => {
        for (const event of events) {
          player.push([event]);
          settle(player);
          seen = seenAfter(seen, event);
          ground = groundAfter(ground, event);
          expect(seenOf(player.scene)).toEqual(seen);
          expect(player.scene.ground).toEqual(ground);
          for (const piece of player.scene.pieces) expect(drawingKeys(piece).some((k) => k in p.skin.pieces), `a drawing for ${drawingKeys(piece)[0]}`).toBe(true);
        }
        expect(seenOf(player.scene)).toEqual(read(round).board);
        expect(player.scene.ground).toEqual(read(round).ground);
      };
      hold(round.last.events);
      for (const entry of kept.log) {
        round = "signal" in entry ? signal(round, entry.signal, { at: entry.at }) : play(round, entry.move, { at: entry.at });
        now.round = round;
        hold(round.last.events);
      }
      expect(player.faults).toEqual([]);
    }
  });

  it("can make every move its document declares by keys alone", () => {
    const p = composed(id);
    const round = start(p, { seed: "keys" }) as Round<AnyMove>;
    const listed = [hint(round), ...listMoves(round)].filter((m): m is AnyMove => m !== null);
    const result = (move: AnyMove): string => JSON.stringify(read(play(round, move)));
    for (const decl of p.document.moves) {
      // A move the rules cannot list from this deal cannot be tried here. The first few the rules list are tried, the hint first: one
      // of them made by keys is the move made by keys, since a board may need keys of its own first to take up what another names.
      const wanted = listed.filter((m) => m.move === decl.id && !play(round, m).last.refused).slice(0, 4);
      if (wanted.length === 0) continue;
      const byKeys = (move: AnyMove): boolean => {
      const places = cellsOf(move);
      // The places of a move, in either order: a board may ask for them either way round.
      // Enter is a tap, and Shift with it a hold: a board may ask for either.
      // A move that names no place may still be made on the board: by a cell of the top row, or by one and then another, as a move from rack to rack is.
      const top = Array.from({ length: read(round).board[0]?.length ?? 0 }, (_, x): Cell => ({ x, y: 0 }));
      const orders = places.length > 0 ? [places, [...places].reverse()] : [[], ...top.map((a) => [a]), ...top.flatMap((a) => top.filter((b) => b !== a).map((b) => [a, b]))];
      // Or by Enter on a cell and then an arrow, as a flick of the piece that stands there is.
      const cells = read(round).board.flatMap((row, y) => row.map((_, x): Cell => ({ x, y })));
      const flicks = places.length > 0 ? [] : cells.flatMap((c) => ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].map((then) => ({ order: [c], shift: false, then })));
      // Or by turning what is in hand first, with Shift and Enter, up to three times, and then Enter on its place.
      const turned = places.length > 0 ? [1, 2, 3].map((turns) => ({ order: places, shift: false, turns })) : [];
      // Or by the cursor walked to a cell and then an arrow, with no Enter, as a turn of the row the cursor is on is.
      const walks = places.length > 0 ? [] : flicks.map((f) => ({ ...f, walk: true }));
      const tries: { order: Cell[]; shift: boolean; then?: string; turns?: number; walk?: boolean }[] = [...orders.flatMap((order) => [{ order, shift: false }, { order, shift: true }]), ...flicks, ...turned, ...walks];
      const made = tries.some(({ order, shift, then, turns, walk }) => {
        const { player, made } = seated(round);
        player.push(round.last.events);
        settle(player);
        const press = (key: string, shifted = shift): boolean => {
          expect(player.key(key, shifted && key === "Enter"), `the board takes ${key}`).toBe(true);
          player.frame(player.now + 16);
          return made.length > 0;
        };
        const goTo = (to: Cell): boolean => {
          for (let n = 0; n < 64 && (player.cursor.x !== to.x || player.cursor.y !== to.y); n++) {
            const c = player.cursor;
            if (press(c.x < to.x ? "ArrowRight" : c.x > to.x ? "ArrowLeft" : c.y < to.y ? "ArrowDown" : "ArrowUp")) return true;
          }
          return false;
        };
        for (let n = 0; n < (turns ?? 0); n++) press("Enter", true);
        for (const place of order) if (goTo(place) || (!walk && press("Enter"))) break;
        if (then && made.length === 0) press(then);
        // A move that names no place is made by an arrow alone, or by Enter where it stands.
        if (order.length === 0) for (const key of ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft", "Enter"]) if (made.length === 0 || result(made.at(-1)!) !== result(move)) press(key);
        // Or by an arrow past an edge of the board, however far the edge is.
        if (order.length === 0) for (const key of ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"]) for (let n = 0; n < 12 && !made.some((m) => result(m) === result(move)); n++) press(key);
        expect(player.faults).toEqual([]);
        return made.some((m) => !play(round, m).last.refused && result(m) === result(move));
      });
      return made;
      };
      expect(wanted.some(byKeys), `the move ${decl.id} made by the arrow keys and Enter, with Shift or without`).toBe(true);
    }
  });

  it("still gives every witness round its recorded result", () => {
    const p = projects.get(id)!;
    for (const w of p.witnesses) expect(witnessProblem(composed(id), w)).toBeNull();
  });

  it("has a silhouette of its own for every kind of piece, and a look for every terrain that reads without colour", () => {
    const p = projects.get(id)!;
    expect(skinLacks(p.document!, p.skin).filter((l) => l.includes("silhouette") || l.includes("terrain"))).toEqual([]);
  });
});

describe("a skin's terrain (ADR 0107)", () => {
  const doc = { ...projects.get("swap")!.document!, terrain: [{ id: "hot" }] };
  const skin = { theme: "space", pieces: {} };
  it("needs a look for every terrain, with an edge that reads without colour", () => {
    expect(skinLacks(doc, skin)).toContain("its skin has no look for the terrain hot");
    expect(skinLacks(doc, { ...skin, terrain: { hot: { tint: "danger" } } })).toContain("its terrain hot has no edge and no drawing: a terrain must be told from plain ground without colour");
    expect(skinLacks(doc, { ...skin, terrain: { hot: { tint: "danger", edge: "danger" } } }).filter((l) => l.includes("terrain"))).toEqual([]);
  });

  const mark = (x: number) => ({ layers: [{ kind: "disc" as const, x, y: 12, r: 3 }] });
  it("needs a count mark on the drawing of a piece whose state is a count (ADR 0112), or a drawing for each number it shows", () => {
    const counted = { ...projects.get("swap")!.document!, pieces: [{ id: "cell", states: { count: 4 } }] };
    expect(skinLacks(counted, { ...skin, pieces: { cell: mark(12) } })).toContain("its piece cell shows a count, and its drawing has no count mark");
    expect(skinLacks(counted, { ...skin, pieces: { cell: { ...mark(12), count: { layer: mark(12).layers[0]!, step: 4 } } } })).toEqual([]);
    const each = Object.fromEntries([0, 1, 2, 3].map((n) => [`cell-${n}`, mark(4 + n * 4)]));
    expect(skinLacks(counted, { ...skin, pieces: { cell: mark(12), ...each } }).filter((l) => l.includes("count"))).toEqual([]);
  });

  it("takes a drawing in place of an edge (ADR 0111)", () => {
    expect(skinLacks(doc, { ...skin, terrain: { hot: { tint: "danger", drawing: mark(12) } } }).filter((l) => l.includes("terrain"))).toEqual([]);
  });

  it("needs a drawing of its own for every state of a terrain with states", () => {
    const flips = { ...doc, terrain: [{ id: "mirror", states: ["rising", "falling"] }] };
    expect(skinLacks(flips, { ...skin, terrain: { "mirror-rising": { tint: "sky", drawing: mark(8) } } })).toContain("its skin has no drawing for the terrain mirror when it is falling");
    expect(skinLacks(flips, { ...skin, terrain: { "mirror-rising": { tint: "sky", drawing: mark(8) }, "mirror-falling": { tint: "rose", drawing: mark(8) } } })).toContain(
      "its terrain mirror looks the same rising and falling: each state must be told from every other without colour",
    );
    expect(skinLacks(flips, { ...skin, terrain: { "mirror-rising": { tint: "sky", drawing: mark(8) }, "mirror-falling": { tint: "sky", drawing: mark(16) } } }).filter((l) => l.includes("terrain"))).toEqual([]);
  });
});

// Dealing is the host's fact (ADR 0106, ADR 0142). The game judges every round it deals and keeps it, so what it deals
// says where its tiers start and keeps a round to be held to. Nothing else is asked of a puzzle before it is dealt.
describe.each(Object.keys(DEALT))("%s, which the game deals", (id) => {
  it("is valid, says where its tiers start, and keeps a witness round", () => {
    const p = projects.get(id)!;
    expect(p.state).toBe("valid");
    expect(p.document!.evaluation, "the game judges every round it deals").toBeDefined();
    expect(p.witnesses.length).toBeGreaterThan(0);
  });
});
