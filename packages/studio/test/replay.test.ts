import { describe, expect, it } from "vitest";
import type { PuzzleDef } from "@openseas/engine";
import { loadContent } from "@openseas/content";
import { GAME_PUZZLES, type ProjectEntry, type ProjectSettings } from "@openseas/projects";
import { listMoves, read, type Round } from "@openseas/puzzle";
import { replayAgrees, replayRound } from "../src/studio/replay.js";

const content = loadContent();
/** Cooling, as the game deals it from its project folder (ADR 0106): any engine replays the same way. */
const COOLING_DEF = GAME_PUZZLES.cooling as unknown as PuzzleDef<Round, ProjectEntry, ProjectSettings>;
const cooling = content.puzzles.cooling.config;
const gunnery = content.puzzles.gunnery.config;
/** Gunnery, a project on a ticking tempo (ADR 0109): time passing alone is an entry of its own. */
const GUNNERY_DEF = GAME_PUZZLES.gunnery as unknown as PuzzleDef<Round, ProjectEntry, ProjectSettings>;
const createCoolingGame = (seed: string, settings: ProjectSettings): Round => COOLING_DEF.create(seed, settings);

/** A handful of Cooling swaps for a seed: the first that scores at each step, or any the board takes. */
function someSwaps(seed: string, n: number): ProjectEntry[] {
  let s = createCoolingGame(seed, cooling);
  const moves: ProjectEntry[] = [];
  for (let i = 0; i < n; i++) {
    const legal = listMoves(s).map((move) => ({ move, at: s.state.time + 500 }));
    const pick = legal.find((m) => read(COOLING_DEF.reduce(s, m)).score > read(s).score) ?? legal[0];
    if (!pick) break;
    moves.push(pick);
    s = COOLING_DEF.reduce(s, pick);
  }
  return moves;
}

describe("replayRound", () => {
  it("replays a log to the same hashes the round recorded", () => {
    const moves = someSwaps("review-1", 6);
    expect(moves.length).toBeGreaterThan(2);
    let s = createCoolingGame("review-1", cooling);
    const hashes = moves.map((m) => COOLING_DEF.hash((s = COOLING_DEF.reduce(s, m))));
    const r = replayRound(COOLING_DEF, "review-1", cooling, moves, hashes);
    expect(r.error).toBeNull();
    expect(r.divergedAt).toBeNull();
    expect(replayAgrees(r)).toBe(true);
    expect(r.steps.map((x) => x.hash)).toEqual(hashes);
    expect(r.summary).toEqual(COOLING_DEF.summarize(s));
    expect(r.initialHash).toBe(COOLING_DEF.hash(createCoolingGame("review-1", cooling)));
  });

  it("reports where recorded hashes stop matching", () => {
    const moves = someSwaps("review-2", 5);
    let s = createCoolingGame("review-2", cooling);
    const hashes = moves.map((m) => COOLING_DEF.hash((s = COOLING_DEF.reduce(s, m))));
    hashes[2] = "00000000";
    const r = replayRound(COOLING_DEF, "review-2", cooling, moves, hashes);
    expect(r.divergedAt).toBe(2);
    expect(replayAgrees(r)).toBe(false);
    expect(r.steps.length).toBe(moves.length);
  });

  it("stops at the first move the engine refuses and keeps the states before it", () => {
    const moves = someSwaps("review-3", 3);
    const bad: ProjectEntry[] = [...moves, { move: { move: "swap", a: { x: 99, y: 0 }, b: { x: 100, y: 0 } }, at: 99_000 }, ...moves];
    const r = replayRound(COOLING_DEF, "review-3", cooling, bad);
    expect(r.error?.atSeq).toBe(moves.length);
    expect(r.steps.length).toBe(moves.length);
  });

  it("replays a ticking round, time passing included", () => {
    const moves: ProjectEntry[] = [{ at: 2000 }, { move: { move: "arrow", at: { x: 4, y: 2 }, heading: "right" }, at: 2400 }, { at: 12_000 }];
    const r = replayRound(GUNNERY_DEF, "review-4", gunnery, moves);
    expect(r.error).toBeNull();
    expect(read(r.final as Round).tick).toBe(60);
  });
});
