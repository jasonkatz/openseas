// The one test (ADR 0102): every folder in puzzles/, and the stock starter, held to the same things. No
// project has a test of its own, and nothing here names one. A puzzle that seems to need a test of its own
// is showing that the engine or the domain is missing something.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { advance, groundAfter, hint, listMoves, play, read, replay, seenAfter, seenEmpty, start, witnessProblem, type AnyMove, type Composed, type Round, type SeenGround } from "@openseas/puzzle";
import { STARTER, buildParts, partsProblems, skinLacks, type Project } from "../src/index.js";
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

  it("is valid: its document and parts compose, its settings keep their bounds, and a round starts", () => {
    expect(projects.get(id)!.invalid).toEqual([]);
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
  it("takes a drawing in place of an edge (ADR 0109)", () => {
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
