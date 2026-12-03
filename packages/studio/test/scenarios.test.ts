import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildParts, openProject, type ProjectEntry } from "@openseas/projects";
import { listMoves, play, start, type AnyMove, type Composed, type Round } from "@openseas/puzzle";
import { witnessProblem } from "@openseas/puzzle";
import { acceptedScenario, readScenarios, rerecorded, saved, scenarioOf, scenarioStands, takeOf, toLookAt, witnessOfScenario, witnessed, writeScenarios, writeWitnesses } from "../src/workspace/scenarios.js";
import { accepted, dealt, pinned, recordOf, standing, takeOfLog, type Take } from "../src/workspace/takes.js";

const PUZZLES = join(fileURLToPath(import.meta.url), "../../../../puzzles");
const composedOf = (id: string): Composed => {
  const f = Object.fromEntries(readdirSync(join(PUZZLES, id)).map((n) => [n, readFileSync(join(PUZZLES, id, n), "utf8")]));
  const built = buildParts(f["parts.ts"]!, JSON.parse(f["puzzle.json"]!));
  if ("problem" in built) throw new Error(built.problem);
  return openProject(id, f, built).composed!;
};

/** A take of `n` moves on Swap, each the first the rules list. */
function played(composed: Composed, n: number): Take {
  let round = start(composed, { seed: "7", stage: composed.document.ladder.at(-1)!.stage }) as Round;
  let take = dealt([], "7", round.stage);
  for (let i = 0; i < n; i++) {
    round = play(round as Round<AnyMove>, listMoves(round as Round<AnyMove>)[0]!) as Round;
    take = { ...take, log: round.log as readonly ProjectEntry[], records: [...take.records, recordOf(round)] };
  }
  return take;
}

describe("a scenario (ADR 0147 decision 14, ADR 0149)", () => {
  const swap = composedOf("swap");

  it("is a take up to a pin, under a name, and is read back from the file as it was written", () => {
    const take = pinned(played(swap, 6), 4);
    const one = scenarioOf(take, 4, "the fourth move", false);
    expect(one).toMatchObject({ name: "the fourth move", seed: "7", stage: take.stage });
    expect(one.log).toEqual(take.log.slice(0, 4));
    expect(one.records).toEqual(take.records.slice(0, 4));
    expect(readScenarios(writeScenarios([one]))).toEqual([one]);
    // A file that is missing, or is no list of scenarios, holds none.
    expect(readScenarios(undefined)).toEqual([]);
    expect(readScenarios("{")).toEqual([]);
    expect(readScenarios('{"scenarios":[{"name":1}]}')).toEqual([]);
  });

  it("has a name of its own: saved again under it, it takes the place of the one before", () => {
    const take = played(swap, 6);
    const a = scenarioOf(take, 2, "a", false);
    const b = scenarioOf(take, 3, "b", false);
    const again = scenarioOf(take, 5, "a", false);
    expect(saved(saved([a], b), again).map((s) => [s.name, s.log.length])).toEqual([
      ["a", 5],
      ["b", 3],
    ]);
  });

  it("opens as a take named for it and pinned where it ends, and follows the project as a take does", () => {
    const take = played(swap, 6);
    const one = scenarioOf(take, 4, "the fourth move", false);
    const opened = takeOf(one);
    expect(opened).toMatchObject({ name: "the fourth move", scenario: "the fourth move", from: null, pins: [{ at: 4, name: "the fourth move" }] });
    expect(scenarioStands(swap, one)).toMatchObject({ diverged: null, broke: null });
    // A record of another board: it diverges there, and accepting what it does now makes it hold again.
    const moved = { ...one, records: one.records.map((r, i) => (i >= 2 ? { ...r, board: `${r.board}x` } : r)) };
    expect(scenarioStands(swap, moved)).toMatchObject({ diverged: 2, broke: null });
    const asTake: Take = { ...takeOf(moved), id: "t1", n: 1 };
    const fixed = { ...moved, records: accepted(asTake, standing(swap, asTake)).records.slice(0, moved.log.length) };
    expect(scenarioStands(swap, fixed)).toMatchObject({ diverged: null, broke: null });
  });

  it("a scenario that holds is frozen as a witness round, kept once, and opened again as a take (ADR 0151)", () => {
    const scenario = scenarioOf(pinned(played(swap, 4), 3), 3, "three in", false);
    const w = witnessOfScenario(swap, scenario)!;
    expect(w.version).toBe(swap.document.version);
    expect(w.log).toEqual(scenario.log);
    expect(witnessProblem(swap, w)).toBeNull();
    expect(witnessed([], w)).toBe(false);
    expect(witnessed([w], w)).toBe(true);
    expect(JSON.parse(writeWitnesses([w]))).toEqual([JSON.parse(JSON.stringify(w))]);
    expect(rerecorded(swap, w)).toEqual(w);
    const take = { ...takeOfLog(swap, w.seed, w.stage, w.log as readonly ProjectEntry[], "Witness"), id: "t9", n: 9 };
    expect(take.log).toHaveLength(3);
    expect(standing(swap, take).diverged).toBeNull();
    // A log the rules no longer take freezes to nothing.
    expect(witnessOfScenario(swap, { ...scenario, log: [...scenario.log, { move: { no: "such move" } as never, at: 9e9 }] })).toBeNull();
  });

  it("a scenario accepted in Checks holds again, and what is left to look at is counted (ADR 0151)", () => {
    const scenario = scenarioOf(pinned(played(swap, 4), 3), 3, "three in", false);
    const moved = { ...scenario, records: scenario.records.map((r) => ({ ...r, board: `${r.board}x` })) };
    const st = scenarioStands(swap, moved)!;
    expect(st.diverged).toBe(0);
    expect(scenarioStands(swap, acceptedScenario(moved, st))!.diverged).toBeNull();
    const rows = [{ name: "a", state: "diverges" as const, at: 1, entries: 3 }, { name: "b", state: "holds" as const, at: null, entries: 3 }];
    expect(toLookAt({ state: "valid", lacks: ["x"] }, rows)).toBe(2);
    expect(toLookAt({ state: "invalid", lacks: [] }, rows)).toBe(0);
  });
});
