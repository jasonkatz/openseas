// What the one board is shown of a round (ADR 0109): on a ticking tempo it runs on by time ahead of the logged round,
// and whatever order the host hands it entries and time in, it shows the round the log makes, every event in order.
import { describe, expect, it } from "vitest";
import { advance, play, read, start, type AnyMove, type Round } from "@openseas/puzzle";
import { GAME_PROJECTS, playEntry, shownAfter, ticks, type ProjectEntry } from "../src/index.js";

const gunnery = GAME_PROJECTS.gunnery.composed;
const cooling = GAME_PROJECTS.cooling.composed;
const arrow = (x: number, y: number, heading: string): AnyMove => ({ move: "arrow", at: { x, y }, heading });

/** A round dealt and its entries played in. */
function logged(seed: string, entries: readonly ProjectEntry[]): Round {
  return entries.reduce((r, e) => playEntry(r, e), start(gunnery, { seed }) as Round);
}

describe("shownAfter", () => {
  it("knows a ticking round from one that waits", () => {
    expect(ticks(start(gunnery, { seed: "a" }) as Round)).toBe(true);
    expect(ticks(start(cooling, { seed: "a" }) as Round)).toBe(false);
  });

  it("runs a ticking round on by time alone, and the round run on is the round the log makes", () => {
    const round = logged("s1", []);
    const shown = shownAfter(null, round, 6_000);
    expect(shown.round.state.time).toBe(6_000);
    expect(read(shown.round)).toEqual(read(advance(round, { at: 6_000 }) as Round));
  });

  it("plays a move made after time it has shown already, and keeps every event in order", () => {
    let shown = shownAfter(null, logged("s2", []), 3_000);
    for (const at of [3_200, 3_400, 3_600]) shown = shownAfter(shown, logged("s2", []), at);
    const entries: ProjectEntry[] = [{ move: arrow(4, 2, "left"), at: 3_700 }];
    shown = shownAfter(shown, logged("s2", entries), 9_000);
    const whole = advance(play(start(gunnery, { seed: "s2" }) as Round, arrow(4, 2, "left"), { at: 3_700 }) as Round, { at: 9_000 }) as Round;
    expect(read(shown.round)).toEqual(read(whole));
    // The events it gathered, a step at a time, are the events of the round played at once.
    const once = shownAfter(null, logged("s2", entries), 9_000);
    expect(shown.events.map((e) => e.event)).toEqual(once.events.map((e) => e.event));
  });

  it("takes a time mark it has already run past as nothing new", () => {
    const shown = shownAfter(null, logged("s3", []), 8_000);
    const next = shownAfter(shown, logged("s3", [{ at: 4_000 }]));
    expect(next.round).toBe(shown.round);
    expect(next.events).toBe(shown.events);
  });

  it("plays the log again when an entry falls before what it has shown", () => {
    const shown = shownAfter(null, logged("s4", []), 8_000);
    const entries: ProjectEntry[] = [{ move: arrow(4, 2, "left"), at: 2_000 }];
    const next = shownAfter(shown, logged("s4", entries));
    expect(read(next.round)).toEqual(read(logged("s4", entries)));
  });

  it("shows a round that waits just as its log made it, whatever time it is told", () => {
    const round = start(cooling, { seed: "c" }) as Round;
    const shown = shownAfter(null, round, 50_000);
    expect(shown.round.state.time).toBe(round.state.time);
  });
});
