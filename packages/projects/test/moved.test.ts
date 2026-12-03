// A puzzle moved into a folder plays as the puzzle it moved from (ADR 0102, decision 10, ADR 0106). Cooling's
// example on the new engine was held move for move to the engine the game shipped until that engine went; this
// holds the folder the game now deals to the example: the same rounds from the same seeds, signals and all, so
// the example the guides teach from stays the puzzle that is played.
import { describe, expect, it } from "vitest";
import { advance, DIRECTIONS, hint, listMoves, nextInt, play, read, seedFromString, signal, start, type AnyMove, type Composed, type Round } from "@openseas/puzzle";
import example from "@openseas/puzzle/examples/cooling";
import gunneryExample from "@openseas/puzzle/examples/gunnery";
import tractorExample from "@openseas/puzzle/examples/tractor";
import forgingExample from "@openseas/puzzle/examples/forging";
import scannerExample from "@openseas/puzzle/examples/scanner";
import freefallExample from "@openseas/puzzle/examples/freefall";
import pouringExample from "@openseas/puzzle/examples/pouring";
import assemblyExample from "@openseas/puzzle/examples/assembly";
import racksExample from "@openseas/puzzle/examples/racks";
import cuttingExample from "@openseas/puzzle/examples/cutting";
import deflectorsExample from "@openseas/puzzle/examples/deflectors";
import tugExample from "@openseas/puzzle/examples/tug";
import enginesExample from "@openseas/puzzle/examples/engines";
import navigationExample from "@openseas/puzzle/examples/navigation";
import platingExample from "@openseas/puzzle/examples/plating";
import pathsExample from "@openseas/puzzle/examples/paths";
import overloadExample from "@openseas/puzzle/examples/overload";
import reactorExample from "@openseas/puzzle/examples/reactor";
import { loadProject } from "../src/node.js";

const folder = (await loadProject("cooling")).composed!;
const gunnery = (await loadProject("gunnery")).composed!;

/** The settings the example plays: the folder's own, so only the rules are compared. */
const settingsOf = (p: Composed) => Object.fromEntries(p.document.settings.map((s) => [s.id, s.default]));

describe("Cooling in its folder, beside the puzzle it moved from", () => {
  it("is valid", () => expect(folder).not.toBeNull());

  for (const shipHeat of [false, true]) {
    it(`plays the same rounds from the same seeds${shipHeat ? ", the ship's heat coming in as a signal" : ""}`, () => {
      const settings = { ...settingsOf(folder), shipHeat };
      for (let seed = 1; seed <= 10; seed++) {
        let a: Round<AnyMove> = start(folder, { seed, settings });
        let b: Round<AnyMove> = start(example as Composed, { seed, settings });
        for (let m = 0; m < 60 && !read(a).ended; m++) {
          if (shipHeat && m % 7 === 3) {
            a = signal(a, { signal: "level", value: (m % 9) + 1 }, { at: a.state.time });
            b = signal(b, { signal: "level", value: (m % 9) + 1 }, { at: b.state.time });
          }
          const move = m % 5 === 4 ? listMoves(a)[m % listMoves(a).length] : (hint(a) ?? listMoves(a)[0]);
          if (!move) break;
          a = play(a, move);
          b = play(b, move);
          // The folder judges its rounds, and lays the heat as terrain for the board to draw (ADR 0107), which the
          // example never did: everything else is the same.
          expect({ ...read(a), tier: null, ground: null }, `seed ${seed}, move ${m + 1}`).toEqual({ ...read(b), ground: null });
        }
      }
    });
  }
});

// Gunnery's example was held tick for tick to the engine the game shipped, on every deck it shipped with, until
// the game dealt Gunnery from its folder (ADR 0111). The folder is held to the example the same way.
describe("Gunnery in its folder, beside the puzzle it moved from", () => {
  it("is valid", () => expect(gunnery).not.toBeNull());

  it("plays the same rounds from the same seeds, tick for tick", () => {
    const settings = settingsOf(gunnery);
    const planks = (r: Round<AnyMove>) => read(r).ground.flatMap((row, y) => row.map((g, x) => ({ g, x, y }))).filter(({ g }) => g === null || g.terrain === "arrow");
    for (let seed = 1; seed <= 8; seed++) {
      let a: Round<AnyMove> = start(gunnery, { seed, settings });
      let b: Round<AnyMove> = start(gunneryExample as Composed, { seed, settings });
      let picks = seedFromString(`moved-${seed}`);
      const pick = (n: number): number => {
        const r = nextInt(picks, n);
        picks = r.state;
        return r.value;
      };
      for (let at = 0; at < 150_000; ) {
        at += 200 * (1 + pick(6));
        a = advance(a, { at });
        b = advance(b, { at });
        const open = planks(a);
        const cell = open[pick(open.length)]!;
        const move: AnyMove = pick(4) === 0 ? { move: "remove", at: { x: cell.x, y: cell.y } } : { move: "arrow", at: { x: cell.x, y: cell.y }, heading: DIRECTIONS[pick(4)]! };
        a = play(a, move, { at });
        b = play(b, move, { at });
        // The folder judges its rounds, which the example never did: everything else is the same.
        expect({ ...read(a), tier: null }, `seed ${seed}, ${at} ms`).toEqual(read(b));
      }
    }
  });
});

/** A prototype moved into a folder is held to its example on the puzzle engine, as the game's own puzzles were. */
function heldToExample(id: string, example: Composed, everyMs: number, moves: (r: Round<AnyMove>, pick: (n: number) => number) => AnyMove | null): void {
  describe(`${id} in its folder, beside the puzzle it moved from`, () => {
    it("plays the same rounds from the same seeds", async () => {
      const folder = (await loadProject(id)).composed!;
      expect(folder).not.toBeNull();
      const settings = settingsOf(folder);
      const ticking = folder.document.round.tempo.kind === "ticking";
      for (let seed = 1; seed <= 6; seed++) {
        let a: Round<AnyMove> = start(folder, { seed, settings });
        let b: Round<AnyMove> = start(example, { seed, settings });
        let picks = seedFromString(`moved-${id}-${seed}`);
        const pick = (n: number): number => {
          const r = nextInt(picks, n);
          picks = r.state;
          return r.value;
        };
        for (let m = 0, at = 0; m < 200 && !read(a).ended; m++) {
          at += everyMs * (1 + pick(6));
          if (ticking) {
            a = advance(a, { at });
            b = advance(b, { at });
          }
          const move = moves(a, pick);
          if (move) {
            a = ticking ? play(a, move, { at }) : play(a, move);
            b = ticking ? play(b, move, { at }) : play(b, move);
          }
          // The folder judges its rounds, which the example never did: everything else is the same.
          expect({ ...read(a), tier: null }, `seed ${seed}, move ${m + 1}`).toEqual({ ...read(b), tier: null });
        }
      }
    });
  });
}

/** A move the rules list, most often the one they would hint at. */
const listed = (r: Round<AnyMove>, pick: (n: number) => number): AnyMove | null => {
  const all = listMoves(r);
  return pick(3) === 0 ? (all[pick(Math.max(1, all.length))] ?? null) : (hint(r) ?? all[0] ?? null);
};

heldToExample("overload", overloadExample as Composed, 300, listed);
heldToExample("reactor", reactorExample as Composed, 0, listed);
heldToExample("forging", forgingExample as Composed, 0, listed);
heldToExample("tractor", tractorExample as Composed, 0, listed);
heldToExample("scanner", scannerExample as Composed, 0, listed);
heldToExample("freefall", freefallExample as Composed, 0, listed);
heldToExample("pouring", pouringExample as Composed, 0, listed);
heldToExample("assembly", assemblyExample as Composed, 0, listed);
// Refining left the example at 1.0: its tower drains downward into a bottom row, where the example's moves sideways
// into a column, so the two no longer play the same round. The example stays the prototype's, held to its engine by the studio's mirror.
// Racks lists no moves: a shift between any two racks, some of them refused, and now and then a call.
heldToExample("racks", racksExample as Composed, 0, (_r, pick) => (pick(7) === 0 ? { move: "call" } : { move: "shift", from: pick(5), to: pick(5) }));
heldToExample("cutting", cuttingExample as Composed, 0, listed);
heldToExample("deflectors", deflectorsExample as Composed, 300, listed);
heldToExample("tug", tugExample as Composed, 0, listed);
heldToExample("salvage", pathsExample as Composed, 0, listed);
heldToExample("engines", enginesExample as Composed, 0, listed);
heldToExample("navigation", navigationExample as Composed, 300, listed);
// Plating lists every weld that wastes nothing, which is a search of the hull: here a plate is laid anywhere, turned any way, and many are refused.
heldToExample("plating", platingExample as Composed, 0, (_r, pick) => ({ move: "place", slot: pick(3), rot: pick(4), flip: pick(2) === 1, x: pick(10) - 1, y: pick(13) - 1 }));
