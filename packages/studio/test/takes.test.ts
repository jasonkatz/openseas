import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildParts, openProject, type ProjectEntry } from "@openseas/projects";
import { listMoves, play, read, start, type AnyMove, type Composed, type Round } from "@openseas/puzzle";
import { TAKES_KEPT, branched, dealt, endOf, kept, recordOf, replayed, stepFrom, type Take } from "../src/workspace/takes.js";

const PUZZLES = join(fileURLToPath(import.meta.url), "../../../../puzzles");
const composedOf = (id: string): Composed => {
  const f = Object.fromEntries(readdirSync(join(PUZZLES, id)).map((n) => [n, readFileSync(join(PUZZLES, id, n), "utf8")]));
  const built = buildParts(f["parts.ts"]!, JSON.parse(f["puzzle.json"]!));
  if ("problem" in built) throw new Error(built.problem);
  return openProject(id, f, built).composed!;
};

/** A take of `n` moves, each the first the rules list, played at `every` milliseconds apart on a ticking tempo. */
function played(composed: Composed, n: number, every = 0): { take: Take; rounds: Round[] } {
  let round = start(composed, { seed: "7", stage: composed.document.ladder.at(-1)!.stage }) as Round;
  const rounds = [round];
  let take = dealt([], "7", round.stage);
  for (let i = 0; i < n; i++) {
    // A still puzzle plays the first move its rules list; a ticking one lays an arrow on the first plank that takes it.
    const tries = every ? Array.from({ length: 64 }, (_, c) => ({ move: "arrow", at: { x: c % 8, y: Math.floor(c / 8) }, heading: "up" }) as AnyMove) : listMoves(round as Round<AnyMove>).slice(0, 1);
    const next = tries.map((m) => (every ? play(round as Round<AnyMove>, m, { at: (i + 1) * every }) : play(round as Round<AnyMove>, m)) as Round).find((r) => !r.last.refused);
    if (!next) throw new Error("no move is taken");
    round = next;
    rounds.push(round);
    take = { ...take, log: round.log as readonly ProjectEntry[], records: [...take.records, recordOf(round)], until: every ? round.state.time : 0 };
  }
  return { take, rounds };
}

describe("a take (ADR 0147)", () => {
  const swap = composedOf("swap");

  it("is replayed to any move and shows the board that move left", () => {
    const { take, rounds } = played(swap, 5);
    expect(endOf(take, false)).toBe(5);
    for (let k = 0; k <= 5; k++) {
      const r = replayed(swap, take, k);
      expect(r.broke).toBeNull();
      expect(r.logged.log).toHaveLength(k);
      expect(read(r.shown.round).board).toEqual(read(rounds[k]!).board);
      expect(read(r.shown.round).score).toBe(read(rounds[k]!).score);
    }
    // Its record says what each move did when it was played.
    expect(take.records.map((x) => x.score)).toEqual(rounds.slice(1).map((r) => read(r).score));
  });

  it("is never repaired: replay stops at the first entry the rules refuse", () => {
    const { take } = played(swap, 4);
    const bad = { ...take, log: [take.log[0]!, { move: { move: "nothing" }, at: 0 } as unknown as ProjectEntry, ...take.log.slice(1)] };
    const r = replayed(swap, bad, endOf(bad, false));
    expect(r.broke).toBe(1);
    expect(r.logged.log).toHaveLength(1);
  });

  it("branches at the playhead, sharing what came before and nothing after", () => {
    const { take } = played(swap, 6);
    const b = branched([take], take, 3, 0);
    expect(b.n).toBe(take.n + 1);
    expect(b.log).toEqual(take.log.slice(0, 3));
    expect(b.records).toHaveLength(3);
    expect(b.from).toEqual({ n: take.n, at: 3 });
  });

  it("keeps the newest twenty played, never an empty one but the one on the board", () => {
    const { take } = played(swap, 1);
    let all: Take[] = [];
    for (let i = 0; i < TAKES_KEPT + 5; i++) all = kept(all, { ...take, id: `t${i}`, n: i });
    expect(all).toHaveLength(TAKES_KEPT);
    expect(all[0]!.n).toBe(5);
    const empty = dealt(all, "9", take.stage);
    all = kept(all, empty);
    expect(all.at(-1)).toBe(empty);
    const next = dealt(all, "10", take.stage);
    expect(kept(all, next).some((t) => t.id === empty.id)).toBe(false);
  });

  it("on a ticking tempo is measured in its own time, and steps from move to move", () => {
    const gunnery = composedOf("gunnery");
    const { take, rounds } = played(gunnery, 3, 1500);
    expect(endOf(take, true)).toBe(4500);
    // Halfway between two moves the first has been played, and time has run on to the playhead.
    const r = replayed(gunnery, take, 2000);
    expect(r.logged.log).toHaveLength(1);
    expect(r.shown.round.state.time).toBe(2000);
    expect(read(replayed(gunnery, take, 4500).shown.round).board).toEqual(read(rounds[3]!).board);
    expect(stepFrom(take, true, 2000, 1)).toBe(3000);
    expect(stepFrom(take, true, 2000, -1)).toBe(1500);
    expect(stepFrom(take, true, 1000, -1)).toBe(0);
  });
});
