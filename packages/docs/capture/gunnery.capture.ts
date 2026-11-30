import { expect, test, type Page } from "@playwright/test";
import { advance, play, read, start, type AnyMove, type Cell, type Direction, type Round } from "@openseas/puzzle";
import { canvasBox, canvasOf, clip, findSeed, hidePointer, padded, showPointer, still, tapAt, type Box } from "./lib.js";
import { composed, H, plan, TICK, W, type Planned, type Timed } from "./gunnery.bot.js";

/**
 * Gunnery is a project the game deals on a ticking tempo (ADR 0111), drawn by its board file at `/projects/gunnery`.
 * Its round runs on the page's clock, so a capture holds that clock in its hand: the page is opened with the clock
 * stopped, the round is dealt at that moment, and the clock is then run on by exactly as much as the plan says. The
 * plan is made first in Node with the same document (a bot gunner, `gunnery.bot.ts`, or a single arrow), every move
 * timed to the millisecond, and the page is given the same moves at the same times: the same round, tick for tick.
 * The lead-up runs at once; the clip runs at the speed of a real round.
 */

// The workspace page lays the board out tall: a taller window keeps all of its rows on screen.
test.use({ viewport: { width: 1280, height: 1400 } });

const STEP: Record<Direction, Cell> = { right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, up: { x: 0, y: -1 } };

/** The page with its clock stopped, and the round dealt again at that moment. */
async function openStopped(page: Page, seed: string): Promise<void> {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("openseas.muted", "1");
    } catch {
      /* private mode */
    }
  });
  await page.clock.install();
  await page.goto(`/projects/gunnery?seed=${encodeURIComponent(seed)}`);
  await expect(canvasOf(page, "ws")).toBeVisible();
  await showPointer(page);
  // The page deals as it opens, on a clock still running: stop it, and deal the same seed again.
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.getByTestId("ws-restart").click();
  await page.waitForTimeout(500);
}

/** The board inside its canvas, with a little of its frame. */
async function region(page: Page): Promise<Box> {
  return padded(await canvasBox(page, "ws"), 12, { x: 0, y: 0, width: page.viewportSize()!.width, height: page.viewportSize()!.height });
}

/**
 * Lay an arrow by dragging from its tile to the neighbour it points at; lift one by tapping its tile twice. Then the
 * hand rests beside the board, so it never hides a piece.
 */
async function make(page: Page, move: AnyMove): Promise<void> {
  const box = await canvasBox(page, "ws");
  const at = (c: Cell): [number, number] => [box.x + ((c.x + 0.5) * box.width) / W, box.y + ((c.y + 0.5) * box.height) / H];
  const cell = move.at as Cell;
  if (move.move === "arrow") {
    const step = STEP[move.heading as Direction];
    await page.mouse.move(...at(cell), { steps: 3 });
    await page.mouse.down();
    await page.mouse.move(...at({ x: cell.x + step.x, y: cell.y + step.y }), { steps: 4 });
    await page.mouse.up();
  } else {
    await tapAt(page, ...at(cell), 40);
    await tapAt(page, ...at(cell), 40);
  }
  await page.mouse.move(box.x + box.width + 40, box.y + box.height / 2, { steps: 3 });
}

/** Drives the page's round: where its clock stands, in milliseconds since the deal. */
class Driver {
  now = 0;
  constructor(private readonly page: Page) {}

  /** Run the clock on to `at`: at once, or as fast as a real round. */
  async runTo(at: number, real: boolean): Promise<void> {
    while (this.now < at) {
      const step = real ? Math.min(40, at - this.now) : at - this.now;
      const began = Date.now();
      await this.page.clock.runFor(step);
      this.now += step;
      if (real) await this.page.waitForTimeout(Math.max(0, step - (Date.now() - began)));
    }
  }

  /** Make each move at its time, up to `until`, and run the clock on to `until`. */
  async play(moves: readonly Timed[], until: number, real: boolean): Promise<void> {
    for (const m of moves) {
      if (m.at < this.now) continue;
      if (m.at > until) break;
      await this.runTo(m.at, real);
      await make(this.page, m.move);
    }
    await this.runTo(until, real);
  }
}

/** What Node's round shows of the deck at `until`, from the moves made by then: the arrows and every piece where it stands. */
function nodeGround(p: Planned, until: number): string {
  let round = start(composed, { seed: p.seed }) as Round;
  for (const m of p.moves) if (m.at <= until) round = play(round, m.move, { at: m.at }) as Round;
  round = advance(round, { at: until }) as Round;
  return read(round).ground.map((row) => row.map((g) => (g ? g.terrain : ".")).join(" ")).join("/");
}

/** The page lays the same arrows as the plan by `until`. */
async function check(page: Page, p: Planned, until: number): Promise<void> {
  expect(await canvasOf(page, "ws").getAttribute("data-ground")).toBe(nodeGround(p, until));
}

/** Play a planned round on the page to `from` at once, then record it at a real round's pace to `to`. */
async function capture(page: Page, name: string, p: Planned, from: number, to: number): Promise<void> {
  await openStopped(page, p.seed);
  const drive = new Driver(page);
  // A moment of the round runs before the clip, so the board has drawn the deck.
  await drive.play(p.moves, Math.max(from, 60), false);
  // A beat with the clock still, so the board has drawn everything up to the clip.
  await page.clock.runFor(0);
  await page.waitForTimeout(300);
  await clip(page, "gunnery", name, () => drive.play(p.moves, to, true), { region: await region(page), tailMs: 300, leadMs: 300 });
  await check(page, p, to);
}

const ticksOf = (p: Planned, event: string): number[] => p.events.filter((e) => e.event === event).map((e) => e.n);
const sameCell = (a: Cell, b: Cell): boolean => a.x === b.x && a.y === b.y;

test("gunnery: the board", async ({ page }) => {
  // Mid-round, the bot gunner steering every piece: arrows laid around the crates, turrets at different loads.
  const p = plan("guide-1", { until: 40_000 });
  await openStopped(page, p.seed);
  const drive = new Driver(page);
  await drive.play(p.moves, 40_000, false);
  await page.clock.runFor(150);
  await page.waitForTimeout(300);
  await check(page, p, 40_000);
  await hidePointer(page);
  await still(page, "gunnery", "board", { region: await region(page) });
});

test("gunnery: one arrow, one load", async ({ page }) => {
  // The round opens with a cell, a sabot and a slug, on a deck where one arrow on the stream points straight at a
  // turret. Lay it as the round begins and all three roll in, and the turret fires.
  const { found } = findSeed("first", (seed) => {
    const round = start(composed, { seed }) as Round;
    const g = read(round).ground;
    const feeder = g.flatMap((row, y) => row.map((c, x) => ({ c, x, y }))).find(({ c }) => c?.terrain === "feeder")!;
    for (let y = feeder.y + 1; y < H; y++)
      for (const heading of ["left", "right"] as const) {
        const p = plan(seed, { until: 14_000, steer: false, script: [{ at: TICK, move: { move: "arrow", at: { x: feeder.x, y }, heading } }] });
        if (p.moves.length !== 1) continue;
        const leaving = p.events.filter((e) => ["load", "loaded", "jam", "exit", "splash"].includes(e.event));
        const three = leaving.slice(0, 3);
        if (three.map((e) => e.event).join() !== "load,load,loaded" || !three.every((e) => sameCell(e.fields.at as Cell, three[0]!.fields.at as Cell))) continue;
        const fire = p.events.find((e) => e.event === "fire");
        if (!fire || fire.n > three[2]!.n + 4 || fire.n * TICK > 11_000) continue;
        return { p, end: (fire.n + 3) * TICK };
      }
    return null;
  }, 400);
  await capture(page, "first-load", found.p, 0, found.end);
});

test("gunnery: lift the arrow for a wrong piece", async ({ page }) => {
  // An arrow points into a turret, the wrong piece comes: the arrow is lifted, the piece rolls on and out, the arrow
  // goes back and the next piece loads.
  const { found } = findSeed("gate", (seed) => {
    const p = plan(seed, { until: 60_000 });
    for (const lift of p.moves.filter((m) => m.move.move === "remove" && m.at > 4000)) {
      const at = lift.move.at as Cell;
      const back = p.moves.find((m) => m.at > lift.at && m.at <= lift.at + 12 * TICK && m.move.move === "arrow" && sameCell(m.move.at as Cell, at));
      if (!back) continue;
      const a = Math.round(lift.at / TICK);
      const b = Math.round(back.at / TICK);
      const exit = p.events.some((e) => e.event === "exit" && e.n > a && e.n <= b + 14);
      const load = p.events.find((e) => (e.event === "load" || e.event === "loaded") && e.n > b && e.n <= b + 8);
      if (exit && load) return { p, from: lift.at - 6 * TICK, to: (load.n + 3) * TICK };
    }
    return null;
  }, 40);
  await capture(page, "gate", found.p, found.from, found.to);
});

test("gunnery: one tile, two turrets", async ({ page }) => {
  // One tile on the stream, turned one way for one turret and back the other for the turret across from it.
  const { found } = findSeed("switch", (seed) => {
    const p = plan(seed, { until: 60_000 });
    const opposite: Record<string, string> = { left: "right", right: "left", up: "down", down: "up" };
    for (const first of p.moves.filter((m) => m.move.move === "arrow" && m.at > 4000)) {
      const at = first.move.at as Cell;
      const then = p.moves.find((m) => m.at > first.at && m.at <= first.at + 12 * TICK && m.move.move === "arrow" && sameCell(m.move.at as Cell, at));
      if (!then || then.move.heading !== opposite[first.move.heading as string]) continue;
      const a = Math.round(first.at / TICK);
      const b = Math.round(then.at / TICK);
      const loads = p.events.filter((e) => (e.event === "load" || e.event === "loaded") && e.n > a && e.n <= b + 10);
      const one = loads.find((e) => e.n <= b);
      const two = loads.find((e) => e.n > b && one && !sameCell(e.fields.at as Cell, one.fields.at as Cell));
      if (one && two) return { p, from: first.at - 5 * TICK, to: (two.n + 3) * TICK };
    }
    return null;
  }, 40);
  await capture(page, "switch", found.p, found.from, found.to);
});

test("gunnery: a broadside", async ({ page }) => {
  // The bot gunner feeds the turrets that have not fired first; the clip ends on the round's first broadside.
  const { found } = findSeed("broadside", (seed) => {
    const p = plan(seed, { until: 60_000 });
    const n = ticksOf(p, "broadside")[0];
    return n !== undefined && n * TICK > 12_000 ? { p, n } : null;
  }, 40);
  await capture(page, "broadside", found.p, (found.n - 22) * TICK, (found.n + 4) * TICK);
});
