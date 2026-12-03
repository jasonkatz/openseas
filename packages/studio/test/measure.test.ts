import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { GENERIC_BOTS, playProject, projectRounds, seedOf } from "@openseas/bots/project";
import { buildParts, openProject } from "@openseas/projects";
import type { Composed } from "@openseas/puzzle";
import { emptyRun, meanOf, owed, roundsPlayed, seedLabel, startsOf, takeOfRound, tierOf, whole, withRound, withStarts, type Run } from "../src/workspace/measure.js";
import { standing } from "../src/workspace/takes.js";

const PUZZLES = join(fileURLToPath(import.meta.url), "../../../../puzzles");
const composedOf = (id: string): Composed => {
  const f = Object.fromEntries(readdirSync(join(PUZZLES, id)).map((n) => [n, readFileSync(join(PUZZLES, id, n), "utf8")]));
  const built = buildParts(f["parts.ts"]!, JSON.parse(f["puzzle.json"]!));
  if ("problem" in built) throw new Error(built.problem);
  return openProject(id, f, built).composed!;
};

describe("Measure (ADR 0150)", () => {
  const reactor = composedOf("reactor");
  const rounds = projectRounds("reactor", reactor);
  if ("problem" in rounds) throw new Error(rounds.problem);
  let run: Run = emptyRun("a", 2);
  for (let n = 0; n < 2; n++) for (const bot of GENERIC_BOTS) run = withRound(run, rounds.play(bot, seedOf(n)));

  it("a run is every bot over the same seeds, and scores what the runner's own command scores", () => {
    expect(whole(run)).toBe(true);
    expect(roundsPlayed(run)).toBe(6);
    expect(whole(withRound(emptyRun("a", 2), run.rounds.careless[0]!))).toBe(false);
    const scores = playProject("reactor", reactor, 2);
    if ("problem" in scores) throw new Error(scores.problem);
    for (const bot of GENERIC_BOTS) expect(run.rounds[bot].map((r) => r.score)).toEqual(scores[bot]);
    expect(meanOf(run.rounds.careless)).toBe((scores.careless[0]! + scores.careless[1]!) / 2);
    expect(meanOf([])).toBeNull();
  });

  it("a round a bot played opens as a take that holds, at the bot's score (ADR 0147 decision 17)", () => {
    const round = run.rounds.rollout[1]!;
    const take = { ...takeOfRound(reactor, round, "Rollout 1"), id: "t1", n: 1 };
    expect(take.seed).toBe(seedOf(1));
    expect(seedLabel(take.seed)).toBe("1");
    expect(take.log).toEqual(round.log);
    expect(take.records).toHaveLength(round.log.length);
    const st = standing(reactor, take);
    expect(st.broke).toBeNull();
    expect(st.diverged).toBeNull();
    expect(st.score).toBe(round.score);
  });

  it("tier starts are read from a run by the rule, and set in the document with its pace window kept", () => {
    const starts = startsOf(run);
    if ("problem" in starts) throw new Error(starts.problem);
    const doc = reactor.document;
    const { evaluation: _e, ...unjudged } = doc;
    expect(owed(run, unjudged as typeof doc).is).toBe("unset");
    const set = withStarts({ ...doc, evaluation: { tierStarts: { steady: 1, sharp: 2, masterful: 3, legendary: 4 }, paceWindowSeconds: 7 } }, starts);
    expect(set.evaluation).toEqual({ tierStarts: starts, paceWindowSeconds: 7 });
    expect(owed(run, set).is).toBe("match");
    expect(owed(run, withStarts(doc, { ...starts, sharp: starts.sharp + 1 })).is).toBe("differs");
    expect(tierOf(set, starts.sharp)).toBe("sharp");
    expect(tierOf(set, starts.steady - 1)).toBe("green");
    expect(tierOf(unjudged as typeof doc, 10)).toBeNull();
  });

  it("where the bots do not come apart, no tier starts are owed and the run says why", () => {
    const flat: Run = { of: "a", seeds: 1, rounds: { careless: [{ bot: "careless", seed: "starts-0", score: 5, log: [] }], "one move": [{ bot: "one move", seed: "starts-0", score: 5, log: [] }], rollout: [{ bot: "rollout", seed: "starts-0", score: 9, log: [] }] } };
    const due = owed(flat, reactor.document);
    expect(due.is).toBe("none");
    expect("problem" in due && due.problem).toMatch(/no more than play at random/);
  });
});
