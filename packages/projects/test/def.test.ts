// A project as the hosts drive it (ADR 0106): the same seed, settings and entries make the same round on the
// server as on the client, and whatever the loop will not take is a refused move, never an error.
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { InvalidMoveError, PROJECT_PUZZLE_IDS, PUZZLE_IDS, type PuzzleDef } from "@openseas/engine";
import { listMoves, read, type Round } from "@openseas/puzzle";
import { GAME_PUZZLES, type ProjectEntry, type ProjectSettings } from "../src/index.js";

const cooling = GAME_PUZZLES.cooling as unknown as PuzzleDef<Round, ProjectEntry, ProjectSettings>;

/** A round of `picks`, each the nth move the board lists, a level now and then, each a little later. */
function playOut(seed: string, settings: ProjectSettings, picks: readonly number[]): { round: Round; log: ProjectEntry[] } {
  let round = cooling.create(seed, settings);
  const log: ProjectEntry[] = [];
  picks.forEach((pick, i) => {
    if (cooling.isFinished(round)) return;
    const at = round.state.time + 400;
    const entry: ProjectEntry =
      settings.shipHeat && i % 5 === 0 ? { signal: { signal: "level", value: 3 + (pick % 6) }, at } : { move: listMoves(round)[pick % Math.max(1, listMoves(round).length)]!, at };
    try {
      round = cooling.reduce(round, entry);
      log.push(entry);
    } catch (e) {
      expect(e).toBeInstanceOf(InvalidMoveError);
    }
  });
  return { round, log };
}

describe("a project the game deals, as a host drives it", () => {
  it("is there for every project puzzle id, beside every hand-written engine", () => {
    expect(Object.keys(GAME_PUZZLES).sort()).toEqual([...PUZZLE_IDS].sort());
    for (const id of PROJECT_PUZZLE_IDS) expect(GAME_PUZZLES[id].id).toBe(id);
  });

  it("replays the same round from the same seed, settings and log", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 12 }), fc.boolean(), fc.array(fc.nat(200), { maxLength: 40 }), (seed, shipHeat, picks) => {
        const settings = { ...cooling.defaultConfig, shipHeat };
        const { round, log } = playOut(seed, settings, picks);
        const again = log.reduce((r, e) => cooling.reduce(r, e), cooling.create(seed, settings));
        expect(cooling.hash(again)).toBe(cooling.hash(round));
        expect(cooling.summarize(again)).toEqual(cooling.summarize(round));
      }),
      { numRuns: 40 },
    );
  });

  it("refuses an entry that runs time backwards, a signal its document does not take, and a move that is not one", () => {
    const round = cooling.reduce(cooling.create("s", cooling.defaultConfig), { move: listMoves(cooling.create("s", cooling.defaultConfig))[0]!, at: 1000 });
    expect(() => cooling.reduce(round, { move: listMoves(round)[0]!, at: 10 })).toThrow(InvalidMoveError);
    expect(() => cooling.reduce(round, { signal: { signal: "storm", value: 1 }, at: 2000 })).toThrow(InvalidMoveError);
    expect(() => cooling.reduce(round, { move: { move: "swap", a: { x: 0, y: 0 }, b: { x: 0, y: 5 } }, at: 2000 })).toThrow(InvalidMoveError);
  });

  it("holds settings to its document, and ends where the document says", () => {
    expect(() => cooling.validateConfig(cooling.defaultConfig)).not.toThrow();
    expect(() => cooling.validateConfig({ ...cooling.defaultConfig, width: 99 })).toThrow();
    const { round } = playOut("short", { ...cooling.defaultConfig, maxMoves: 3 }, [0, 1, 2, 3, 4, 5]);
    expect(cooling.isFinished(round)).toBe(true);
    expect(read(round).movesMade).toBe(3);
    expect(cooling.maxMoves(cooling.defaultConfig)).toBeGreaterThan(0);
  });
});
