import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildParts, openProject, type ProjectEntry } from "@openseas/projects";
import { listMoves, play, read, start, type AnyMove, type Composed, type Round } from "@openseas/puzzle";
import { TAKES_KEPT, accepted, branched, dealt, endOf, kept, pinned, recordOf, repaid, replayed, snippetAt, snippetHeld, stacked, standing, stepFrom, under, type Take } from "../src/workspace/takes.js";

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

  it("holds, diverges or breaks on the project as it stands, and Accept makes now its record", () => {
    const { take } = played(swap, 6);
    expect(standing(swap, take)).toMatchObject({ diverged: null, broke: null });
    // A record of another board at the fourth move: the take is still taken, and diverges there.
    const moved = { ...take, records: take.records.map((r, i) => (i >= 3 ? { ...r, board: `${r.board}x` } : r)) };
    const stands = standing(swap, moved);
    expect(stands).toMatchObject({ diverged: 3, broke: null });
    expect(stands.now).toEqual(take.records);
    expect(standing(swap, accepted(moved, stands))).toMatchObject({ diverged: null, broke: null });
    // What a move paid is no part of holding.
    const repaid = { ...take, records: take.records.map((r) => ({ ...r, score: r.score + 5 })) };
    expect(standing(swap, repaid).diverged).toBeNull();
    // A refused entry breaks it; what came before still holds, and Accept leaves the lost entries' records alone.
    const bad = { ...take, log: [...take.log.slice(0, 2), { move: { move: "nothing" }, at: 0 } as unknown as ProjectEntry, ...take.log.slice(3)] };
    const broken = standing(swap, bad);
    expect(broken).toMatchObject({ diverged: null, broke: 2 });
    expect(accepted(bad, broken).records).toEqual(bad.records);
  });

  it("is pinned at a point, and the pins around the playhead make the snippet", () => {
    let { take } = played(swap, 8);
    expect(snippetAt(take, 4, 8)).toBeNull();
    expect(pinned(take, 0).pins ?? []).toEqual([]);
    take = pinned(pinned(take, 6), 3);
    expect(take.pins).toEqual([{ at: 3 }, { at: 6 }]);
    expect(snippetAt(take, 4, 8)).toEqual([3, 6]);
    expect(snippetAt(take, 3, 8)).toEqual([3, 6]);
    expect(snippetAt(take, 1, 8)).toEqual([0, 3]);
    expect(snippetAt(take, 7, 8)).toEqual([6, 8]);
    expect(snippetAt(take, 8, 8)).toEqual([6, 8]);
    expect(pinned(take, 3).pins).toEqual([{ at: 6 }]);
  });

  it("keeps the snippet the playhead was in until the playhead leaves it (ADR 0167)", () => {
    const take = pinned(pinned(played(swap, 8).take, 6), 3);
    // Come to its last pinned move from inside it, the snippet is still the playhead's. Read alone, that move starts the next.
    expect(snippetHeld(take, 6, 8, [3, 6])).toEqual([3, 6]);
    expect(snippetHeld(take, 6, 8, null)).toEqual([6, 8]);
    expect(snippetHeld(take, 6, 8, [6, 8])).toEqual([6, 8]);
    expect(snippetHeld(take, 3, 8, [0, 3])).toEqual([0, 3]);
    // Once the playhead has left it, the snippet is the one the playhead is in.
    expect(snippetHeld(take, 7, 8, [3, 6])).toEqual([6, 8]);
    expect(snippetHeld(take, 2, 8, [3, 6])).toEqual([0, 3]);
    // A snippet the pins no longer make is not kept: a pin set inside it, or one of its own removed.
    expect(snippetHeld(pinned(take, 5), 6, 8, [3, 6])).toEqual([6, 8]);
    expect(snippetHeld(pinned(take, 3), 6, 8, [3, 6])).toEqual([6, 8]);
  });

  it("is kept past the twenty while it has a name or a pin", () => {
    const { take } = played(swap, 1);
    let takes: Take[] = [{ ...pinned(take, 1), id: "pinned", n: 100 }, { ...take, id: "named", n: 101, name: "the opening" }];
    for (let i = 0; i < TAKES_KEPT + 5; i++) takes = kept(takes, { ...take, id: `x${i}`, n: i + 1 });
    expect(takes.map((t) => t.id)).toEqual(expect.arrayContaining(["pinned", "named"]));
    expect(takes).toHaveLength(TAKES_KEPT + 2);
  });

  it("is stacked with a branch under the take it left, the newest family on top", () => {
    const { take } = played(swap, 6);
    const one = { ...take, id: "t1", n: 1 };
    const two = { ...take, id: "t2", n: 2 };
    const three = branched([one, two], one, 3, 0);
    const four = branched([one, two, three], three, 4, 0);
    const five = branched([one, two, three, four], one, 2, 0);
    expect(stacked([one, two, three, four, five]).map((r) => [r.take.n, r.depth, r.parent?.n ?? null])).toEqual([
      [1, 0, null],
      [3, 1, 1],
      [4, 2, 3],
      [5, 1, 1],
      [2, 0, null],
    ]);
    // A branch whose parent is gone stands as a family of its own.
    expect(stacked([two, three]).map((r) => [r.take.n, r.depth, r.parent])).toEqual([
      [3, 0, null],
      [2, 0, null],
    ]);
  });

  it("says what it paid when played against what it pays now, and reads the entry under the playhead", () => {
    const { take, rounds } = played(swap, 5);
    const stands = standing(swap, take);
    expect(repaid(take, stands)).toBeNull();
    expect(stands.score).toBe(read(rounds[5]!).score);
    const then = { ...take, records: take.records.map((r) => ({ ...r, score: r.score + 4 })) };
    expect(repaid(then, standing(swap, then))).toEqual({ then: take.records[4]!.score + 4, now: take.records[4]!.score });
    // The deal has no entry under it; each move has the events the engine reported and what the score gained.
    expect(under(swap, take, 0)).toMatchObject({ index: -1, events: [], gained: 0 });
    for (let k = 1; k <= 5; k++) {
      const u = under(swap, take, k)!;
      expect(u.index).toBe(k - 1);
      expect(u.name).toBe("swap");
      expect(u.events).toEqual(rounds[k]!.last.events);
      expect(u.gained).toBe(read(rounds[k]!).score - read(rounds[k - 1]!).score);
      expect(u.after.score).toBe(read(rounds[k]!).score);
    }
  });
});
