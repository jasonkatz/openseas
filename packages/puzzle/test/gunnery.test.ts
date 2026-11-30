// Rung 4's ticks are proved by a real puzzle: Gunnery, a ticking puzzle on a deck drawn by hand. It was held tick
// for tick to the engine the game shipped until the game dealt Gunnery from its project folder (ADR 0111); the folder
// is held to this example in packages/projects/test/moved.test.ts.
import { describe, expect, it } from "vitest";
import gunnery, { deckOf, type ArrowMove, type RemoveMove } from "../examples/gunnery.puzzle.js";
import { advance, expand, explain, play, read, replay, start, type Round } from "../src/index.js";

type Move = ArrowMove | RemoveMove;
const TICK = 200;

describe("Gunnery, on its own", () => {
  const steer = (round: Round<Move>, moves: readonly [number, Move][], until: number): Round<Move> => advance(moves.reduce((r, [tick, move]) => play(r, move, { at: tick * TICK }), round), { at: until * TICK });

  it("runs every tick due before a move, and the same ticks however time is cut up", () => {
    const moves: [number, Move][] = [[5, { move: "arrow", at: { x: 4, y: 3 }, heading: "left" }], [40, { move: "arrow", at: { x: 2, y: 3 }, heading: "down" }], [90, { move: "remove", at: { x: 4, y: 3 } }]];
    const whole = steer(start(gunnery, { seed: 7 }), moves, 200);
    // The same moves with time let pass a tick at a time in between.
    let sliced = start(gunnery, { seed: 7 });
    for (let tick = 1; tick <= 200; tick++) {
      sliced = advance(sliced, { at: tick * TICK });
      for (const [when, move] of moves) if (when === tick) sliced = play(sliced, move, { at: tick * TICK });
    }
    expect(read(sliced)).toEqual(read(whole));
    expect(read(whole).tick).toBe(200);
    expect(read(replay(gunnery, "7", {}, whole.log, undefined, 200 * TICK))).toEqual(read(whole));
  });

  it("marks every event with the tick it happened on, and lets no tick run twice", () => {
    const round = advance(start(gunnery, { seed: 3 }), { at: 30 * TICK + 150 });
    expect(read(round).tick).toBe(30);
    const ticks = round.last.events.map((e) => e.tick!);
    expect(ticks).toEqual([...ticks].sort((a, b) => a - b));
    expect(round.last.events.filter((e) => e.event === "drop").map((e) => e.tick)).toEqual([2, 10, 18, 26]);
    expect(advance(round, { at: 30 * TICK + 199 }).last.events).toEqual([]);
    expect(() => advance(round, { at: 100 })).toThrow("time cannot run back");
  });

  it("refuses an arrow off the planks, and a refused move leaves the round and its ticks as they were", () => {
    const round = start(gunnery, { seed: 3 });
    const refused = play(round, { move: "arrow", at: { x: 0, y: 0 }, heading: "up" }, { at: 20 * TICK });
    expect(refused.last.refused).toBe("reason.not_a_plank");
    expect(read(refused).tick).toBe(0);
    expect(play(round, { move: "arrow", at: { x: 1, y: 1 }, heading: "sideways" as never }, { at: 20 * TICK }).last.refused).toBe("reason.unknown_move");
  });

  it("refuses a map that does not fit its board or names terrain the puzzle does not have", () => {
    expect(() => start(gunnery, { seed: 1, settings: { decks: [deckOf(["#B#", "#.#", "#H#"])] } })).toThrow("setting decks: map 0 is not 9 by 15");
    const odd = read(start(gunnery, { seed: 1 })).ground.map((row) => row.map((g) => (g?.terrain === "crate" ? "reef" : (g?.terrain ?? "plain"))));
    expect(() => start(gunnery, { seed: 1, settings: { decks: [odd] } })).toThrow("names the terrain reef");
  });

  it("explains which part answers each tick", () => {
    expect(explain(gunnery)).toContain("onTick");
    expect(expand(gunnery)).toMatchSnapshot();
  });
});
