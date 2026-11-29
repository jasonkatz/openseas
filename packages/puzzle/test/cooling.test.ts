// Rungs 2 and 3 are proved by a real puzzle: Cooling, written as data and two parts. It was held move for move
// to the engine the game shipped until the game dealt Cooling from its project folder (ADR 0106); the folder is
// held to this example in packages/projects/test/moved.test.ts.
import { describe, expect, it } from "vitest";
import cooling from "../examples/cooling.puzzle.js";
import { expand, explain, nextInt, play, read, replay, seedFromString, signal, start, type NewPiece, type Round, type Setting } from "../src/index.js";

describe("Cooling as a puzzle of its own", () => {
  it("takes no level while the board keeps its own heat", () => {
    const round = signal(start(cooling, { seed: 1 }), { signal: "level", value: 9 });
    expect(round.last.events).toEqual([]);
    expect(() => signal(round, { signal: "level", value: 13 })).toThrow("signal level: 13 is not a whole number from 0 to height");
  });

  it("deals, plays and replays from its seed, settings and log", () => {
    for (let seed = 1; seed <= 6; seed++) {
      let round = start(cooling, { seed, settings: { maxMoves: 25 } });
      expect(read(round).board.flat().every(Boolean)).toBe(true);
      for (let m = 0; !read(round).ended; m++) round = play(round, { move: "swap", a: { x: (m * 7 + seed) % 5, y: (m * 5) % 12 }, b: { x: ((m * 7 + seed) % 5) + 1, y: (m * 5) % 12 } }, { at: m * 900 });
      expect(read(round).ended).toBe("moves");
      const again = replay(cooling, String(seed), { maxMoves: 25 }, round.log);
      expect(again.state).toEqual(round.state);
    }
  });

  it("ends on its clock: a move made after it is refused, and a read told the time says so", () => {
    const round = start(cooling, { seed: 1, settings: { roundSeconds: 30 } });
    const swap = { move: "swap", a: { x: 0, y: 0 }, b: { x: 1, y: 0 } } as const;
    const played = play(round, swap, { at: 29_999 });
    expect(played.last.refused).toBeNull();
    expect(read(played).msLeft).toBe(1);
    expect(read(played).ended).toBeNull();
    expect(read(played, { at: 30_000 }).ended).toBe("clock");
    expect(play(played, swap, { at: 30_000 }).last.refused).toBe("reason.round_over");
    expect(() => play(played, swap, { at: 5 })).toThrow("a move at 5 cannot follow one at 29999");
  });

  it("holds a swap to its row", () => {
    const round = start(cooling, { seed: 1 });
    expect(play(round, { move: "swap", a: { x: 0, y: 0 }, b: { x: 0, y: 1 } }).last.refused).toBe("reason.along_row");
  });

  it("is all there to read: every number a setting, every payout and multiplier declared, each hook explained", () => {
    const doc = JSON.parse(expand(cooling)) as { settings: { id: string }[]; payouts: { id: string }[]; multipliers: { id: string }[]; streak: unknown; round: { ends: { id: string }[] } };
    expect(doc.payouts.map((p) => p.id)).toEqual(["group", "trim", "scrap", "burst", "wipe", "lift"]);
    expect(doc.multipliers.map((m) => m.id)).toEqual(["cascade", "streak"]);
    expect(doc.streak).toEqual({ builds: { event: "clear or scrap or burst or wipe or lift" }, grace: "streakGrace", breaksOn: [] });
    expect(doc.round.ends.map((e) => e.id)).toEqual(["clock", "moves"]);
    expect(explain(cooling)).toMatchInlineSnapshot(`
      "onStart    refill, then heat   [every part, in the order listed]
      onFallback refill
      canMove    swap (swap)
      onMove     swap (swap), then specials (swap)   [every part with a say on the move, in order]
      onCascade  lines, then refill   [parts in order: the first to report anything ends the step]
      onMoveEnd  heat
      onSignal   heat (level)
      listMoves  swap"
    `);
  });
});
