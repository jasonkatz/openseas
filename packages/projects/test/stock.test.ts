// The stock ending (ADR 0171), held on the first project whose round ends by one: Refining's round is its tank, and
// the columns that rise are its tasks. This holds the ending, a task left open so the round plays on, and the replay.
import { describe, expect, it } from "vitest";
import { advance, hint, listMoves, play, read, start, type AnyMove, type Round } from "@openseas/puzzle";
import { loadProject } from "../src/node.js";

const refining = (await loadProject("refining")).composed!;
type Key = "height" | "roundSeconds" | "pulseTicks" | "tankHolds" | "runCap" | "vapourPoints" | "clearPoints" | "vapourPermille" | "oilPermille" | "catalystPermille";
const defaults = Object.fromEntries(refining.document.settings.map((s) => [s.id, s.default])) as Record<Key, number>;
const tickMs = refining.document.round.tempo.kind === "ticking" ? refining.document.round.tempo.tickMs : 0;
/** A round left to its clock: no move is made, and every draw is the clock's. */
const left = (settings: Record<string, number>, seconds: number, seed = "tank"): Round<AnyMove> => advance(start(refining, { seed, settings }) as Round<AnyMove>, { at: seconds * 1000 });

describe("Refining, a round that is its tank", () => {
  it("ends when the tank holds its columns, and no sooner", () => {
    for (const seed of ["a", "b", "c", "d"]) {
      const round = left(defaults, defaults.roundSeconds, seed);
      const now = read(round, { at: defaults.roundSeconds * 1000 });
      expect(now.ended).toBe("tank");
      expect(now.stats.risen).toBe(defaults.tankHolds);
      // The tank closed on a tick, and the clock stopped there: nothing was drawn after it.
      expect(now.tick * tickMs).toBeLessThan(defaults.roundSeconds * 1000);
      expect(now.stats.draws).toBe(now.tick / defaults.pulseTicks);
      expect(now.score).toBeGreaterThanOrEqual(0);
    }
  });

  it("opens on an outlet of tar, so the first draw is a dump and fills nothing", () => {
    const round = left(defaults, (defaults.pulseTicks * tickMs) / 1000);
    expect(read(round)).toMatchObject({ ended: null, stats: { draws: 1, dumps: 1, risen: 0 } });
  });

  it("refuses a move once the tank is full", () => {
    // Well before the clock: the round is over by its tank alone, whether the ticks have been run or not.
    const at = (defaults.roundSeconds - 20) * 1000;
    const round = left(defaults, at / 1000);
    expect(read(round).ended).toBe("tank");
    expect(play(round, { move: "draw" }, { at }).last.refused).toBe("reason.round_over");
    expect(play(start(refining, { seed: "tank" }) as Round<AnyMove>, { move: "draw" }, { at }).last.refused).toBe("reason.round_over");
  });

  it("plays on past a tank filled clear, each clear column paid at the cap, until a draw that is not one", () => {
    // A feed of nothing but vapour: every column after the opening dump is clear, so the tank fills clear and stays open.
    const settings = { ...defaults, vapourPermille: 1000, oilPermille: 0, catalystPermille: 0, tankHolds: 3, runCap: 3 };
    const row = settings.height * settings.vapourPoints;
    const pulse = (settings.pulseTicks * tickMs) / 1000;
    // The dump, then five clear columns: three fill the tank, and two more are drawn on.
    const on = read(left(settings, pulse * 6));
    expect(on).toMatchObject({ ended: null, streak: 5, stats: { clears: 5, risen: 5, dumps: 1 } });
    expect(on.score).toBe(5 * row + settings.clearPoints * (1 + 2 + 3 + 3 + 3));
    // Only the clock ends such a round.
    expect(read(left(settings, settings.roundSeconds), { at: settings.roundSeconds * 1000 }).ended).toBe("clock");
  });

  it("a tank with one column that is not clear closes on its last column", () => {
    const settings = { ...defaults, tankHolds: 2 };
    const round = left(settings, settings.roundSeconds);
    expect(read(round, { at: settings.roundSeconds * 1000 })).toMatchObject({ ended: "tank", stats: { risen: 2 } });
  });

  it("plays the same round again from its seed and log, the hint's moves among them", () => {
    let round = start(refining, { seed: "again" }) as Round<AnyMove>;
    for (let at = 700; at < 90_000; at += 700) {
      const seen = advance(round, { at });
      if (read(seen).ended) break;
      const move = at % 9100 === 0 ? { move: "draw" } : (hint(seen) ?? listMoves(seen)[0]);
      if (!move) continue;
      const next = play(round, move, { at });
      if (!next.last.refused) round = next;
    }
    let again = start(refining, { seed: "again" }) as Round<AnyMove>;
    for (const entry of round.log) if ("move" in entry) again = play(again, entry.move as AnyMove, { at: entry.at });
    expect(read(again)).toEqual(read(round));
    expect(round.log.length).toBeGreaterThan(20);
  });
});
