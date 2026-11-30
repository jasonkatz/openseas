// A project as the bot runner plays it, and where its tiers start from how the three generic bots score (ADR 0144).
import { describe, expect, it } from "vitest";
import { loadProject } from "@openseas/projects/node";
import { carelessBot, oneMoveBot, playRound } from "../src/core.js";
import { MOVE_MS, projectGame, roundSecondsOf, tierStartsFrom, type BotScores } from "../src/project.js";

const swap = (await loadProject("swap")).composed!;
const gunnery = (await loadProject("gunnery")).composed!;

describe("a project taught to the bot runner", () => {
  it("is played from its document and its rules alone: a choice is a listed move at a person's pace", () => {
    const game = projectGame("swap", swap);
    expect(game.open).toBe(true);
    const round = game.def.create("a", game.def.defaultConfig);
    const choices = game.choices(round);
    expect(choices.length).toBeGreaterThan(0);
    for (const c of choices) expect(c.moves).toEqual([{ move: expect.objectContaining({ move: "swap" }), at: MOVE_MS }]);
  });

  it("plays a round to its end, the same every time, and the best move in sight beats play at random", () => {
    const game = projectGame("swap", swap);
    const seconds = roundSecondsOf(swap, game.def.defaultConfig as never);
    const play = (bot: ReturnType<typeof carelessBot>) => [0, 1, 2].map((n) => playRound(game, bot as never, `t-${n}`, game.def.defaultConfig, seconds).score);
    const [careless, one] = [play(carelessBot()), play(oneMoveBot())];
    expect(play(carelessBot())).toEqual(careless);
    expect(one.reduce((a, b) => a + b)).toBeGreaterThan(careless.reduce((a, b) => a + b));
  });

  it("reads a round's length from its clock, or from its budget of moves at a person's pace", () => {
    expect(roundSecondsOf(gunnery, projectGame("gunnery", gunnery).def.defaultConfig as never)).toBe(152);
    const moves = swap.document.settings.find((s) => s.id === swap.document.round.ends[0]!.setting)!.default as number;
    expect(roundSecondsOf(swap, projectGame("swap", swap).def.defaultConfig as never)).toBe((moves * MOVE_MS) / 1000);
  });

  it("draws what comes next afresh for a bot that plays on, and leaves the round itself as it was", () => {
    const game = projectGame("gunnery", gunnery);
    const round = game.def.create("a", game.def.defaultConfig);
    const fresh = game.reseed!(round, "elsewhere");
    expect(game.def.hash(round)).toBe(game.def.hash(game.def.create("a", game.def.defaultConfig)));
    expect(game.def.hash(fresh)).not.toBe(game.def.hash(round));
  });
});

describe("where the tiers start", () => {
  const scores = (careless: number[], one: number[], rollout: number[]): BotScores => ({ careless, "one move": one, rollout });

  it("puts play at random in Green, the best move in sight at Sharp, planning at Masterful, and no bot at Legendary", () => {
    expect(tierStartsFrom(scores([20, 40], [160, 180], [200, 240]))).toEqual({ steady: 100, sharp: 170, masterful: 220, legendary: 260 });
  });

  it("writes a start past two hundred to the nearest ten", () => {
    expect(tierStartsFrom(scores([100, 104], [1003, 1011], [1996, 2012]))).toEqual({ steady: 550, sharp: 1010, masterful: 2000, legendary: 2210 });
  });

  it("sets none where the bots do not come apart, and says which two", () => {
    expect(tierStartsFrom(scores([50], [50], [80]))).toEqual({ problem: "taking the best move in sight scores 50, no more than play at random, 50" });
    expect(tierStartsFrom(scores([10], [50], [40]))).toEqual({ problem: "planning ahead scores 40, no more than taking the best move in sight, 50" });
    expect(tierStartsFrom(scores([1], [2], [3]))).toMatchObject({ problem: expect.stringContaining("too close to tell four tiers apart") });
  });
});
