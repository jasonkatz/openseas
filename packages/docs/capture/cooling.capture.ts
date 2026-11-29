import { test, type Page } from "@playwright/test";
import { GAME_PROJECTS } from "@openseas/projects";
import { listMoves, play, start, type AnyMove, type Cell, type Event, type Round } from "@openseas/puzzle";
import { canvasBox, clip, findSeed, hidePointer, openProject, padded, settled, still, tapAt, type Box } from "./lib.js";

/**
 * Cooling is a project the game deals (ADR 0106), drawn on the one board. Its pictures are taken on its page in
 * the studio's workspace, `/projects/cooling`, planned with the same document in Node: deal a seed, try every
 * swap, keep the seed whose swap shows the idea.
 */
const composed = GAME_PROJECTS.cooling.composed;
const setting = (id: string): number => composed.document.settings.find((s) => s.id === id)!.default as number;
const W = setting("width");
const H = setting("height");

const deal = (seed: string): Round => start(composed, { seed });

// The workspace page lays the board out tall: a taller window keeps all of its rows on screen.
test.use({ viewport: { width: 1280, height: 1400 } });

/** The first swap whose events pass `test`, with them. */
function swapWhere(round: Round, test: (events: readonly Event[]) => boolean): AnyMove | null {
  for (const move of listMoves(round)) {
    const next = play(round, move);
    if (next.last.refused === null && test(next.last.events)) return move;
  }
  return null;
}
const clears = (events: readonly Event[]): Event[] => events.filter((e) => e.event === "clear");

/** The board inside its canvas, with a little of its frame. */
async function region(page: Page): Promise<Box> {
  const box = await canvasBox(page, "ws");
  return padded(box, 12, { x: 0, y: 0, width: page.viewportSize()!.width, height: page.viewportSize()!.height });
}

/** Tap one piece and then the other, as a thumb would. Rows count from the top, as the board draws them. */
async function swap(page: Page, move: AnyMove): Promise<void> {
  const box = await canvasBox(page, "ws");
  const at = (c: Cell): [number, number] => [box.x + ((c.x + 0.5) * box.width) / W, box.y + ((c.y + 0.5) * box.height) / H];
  await tapAt(page, ...at(move.a as Cell));
  await page.waitForTimeout(160);
  await tapAt(page, ...at(move.b as Cell));
}

async function capture(page: Page, name: string, seed: string, move: AnyMove, tailMs = 1400): Promise<void> {
  await openProject(page, "cooling", seed);
  await clip(page, "cooling", name, () => swap(page, move), { region: await region(page), tailMs });
  await settled(page, "ws");
}

test("cooling: the board", async ({ page }) => {
  await openProject(page, "cooling", "guide-1");
  await hidePointer(page);
  await still(page, "cooling", "board", { region: await region(page) });
});

test("cooling: a first match", async ({ page }) => {
  // One plain run of three, and nothing after it.
  const { seed, found } = findSeed("first", (s) => swapWhere(deal(s), (e) => clears(e).length === 1 && clears(e)[0]!.fields.size === 3 && e.every((x) => (x.step ?? 1) === 1)));
  await capture(page, "first-match", seed, found);
});

test("cooling: a double", async ({ page }) => {
  // Both pieces of one swap finish a run of their own.
  const { seed, found } = findSeed("double", (s) => swapWhere(deal(s), (e) => clears(e).some((c) => c.step === 1 && c.fields.together === 2)));
  await capture(page, "double", seed, found);
});

test("cooling: a cascade", async ({ page }) => {
  // The rise lines up a second run, and a third.
  const { seed, found } = findSeed("cascade", (s) => swapWhere(deal(s), (e) => clears(e).some((c) => (c.step ?? 1) >= 3)));
  await capture(page, "cascade", seed, found, 2200);
});

test("cooling: two slag lifted together", async ({ page }) => {
  const { seed, found } = findSeed("slag", (s) => swapWhere(deal(s), (e) => e.some((x) => x.event === "lift" && x.fields.together === 2)), 4000);
  await capture(page, "slag-pair", seed, found, 1800);
});
