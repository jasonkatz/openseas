import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { chapter, code, skin } from "./helpers.js";
import { SERVICE } from "./standin.js";

/**
 * The puzzle workspace (ADR 0102): the home list found by reading the folders, a project's page with the
 * each board drawn from events, panels built from the document, a working copy written as you edit, Save to
 * a pull request, New as a copy, and the read-only Rules and Checks modes. The stand-in below answers for
 * the studio's service; packages/studio-server/test/workspace.test.ts holds the real one to the same calls.
 */

const SWAP = join(fileURLToPath(import.meta.url), "../../../../puzzles/swap");
const swapFiles = (): Record<string, string> => Object.fromEntries(readdirSync(SWAP).map((n) => [n, readFileSync(join(SWAP, n), "utf8")]));

interface Copy {
  project: string;
  branch: string;
  files: Record<string, string>;
  from: string | null;
  pull: { number: number; url: string } | null;
  unsaved: number;
}
interface Standin {
  copies: Map<string, Copy>;
  writes: Array<{ project: string; file: string; summary?: string }>;
}

/** A stand-in service that keeps working copies the way the real one does: a copy a project, a commit an edit. */
async function workspaceService(page: Page, o: { login: string | null; workspace?: boolean }): Promise<Standin> {
  const s: Standin = { copies: new Map(), writes: [] };
  await page.route(`${SERVICE}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const cors = { "Access-Control-Allow-Origin": req.headers().origin ?? "*", "Access-Control-Allow-Credentials": "true" };
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS" } });
    const path = url.pathname;
    if (path === "/auth/me") return json(200, { login: o.login, signIn: true, dev: false, save: true, chat: false, words: true, look: true, workspace: o.workspace ?? true });
    if (path === "/workspace" && req.method() === "GET") return json(200, { copies: [...s.copies.values()] });
    if (path === "/workspace" && req.method() === "POST") {
      const { project, from } = req.postDataJSON() as { project: string; from?: string };
      if (from === undefined) {
        const copy = s.copies.get(project) ?? { project, branch: `workspace/octo/${project}`, files: swapFiles(), from: null, pull: null, unsaved: 0 };
        s.copies.set(project, copy);
        return json(201, copy);
      }
      if (project === "swap" || s.copies.has(project)) return json(409, { error: "conflict" });
      const files = swapFiles();
      files["puzzle.json"] = `${JSON.stringify({ ...JSON.parse(files["puzzle.json"]!), id: project }, null, 2)}\n`;
      const copy = { project, branch: `workspace/octo/${project}`, files, from, pull: null, unsaved: 1 };
      s.copies.set(project, copy);
      return json(201, copy);
    }
    const file = /^\/workspace\/([^/]+)\/files\/([^/]+)$/.exec(path);
    if (file && req.method() === "PUT") {
      const copy = s.copies.get(file[1]!);
      if (!copy) return json(404, { error: "not_found" });
      const { text, summary } = req.postDataJSON() as { text: string; summary?: string };
      s.writes.push({ project: file[1]!, file: file[2]!, ...(summary ? { summary } : {}) });
      copy.files = { ...copy.files, [file[2]!]: text };
      copy.unsaved += 1;
      return json(200, copy);
    }
    const save = /^\/workspace\/([^/]+)\/save$/.exec(path);
    if (save) {
      const copy = s.copies.get(save[1]!);
      if (!copy) return json(404, { error: "not_found" });
      copy.pull ??= { number: 321, url: "https://github.com/octo/openseas/pull/321" };
      copy.unsaved = 0;
      return json(200, { pull: copy.pull });
    }
    const one = /^\/workspace\/([^/]+)$/.exec(path);
    if (one && req.method() === "DELETE") {
      s.copies.delete(one[1]!);
      return json(200, { ok: true });
    }
    return json(404, { error: "not_found" });
  });
  return s;
}

interface Shown {
  board: string;
  view: string;
  score: number;
  busy: boolean;
}
const shown = (page: Page): Promise<Shown> =>
  page.evaluate(() => {
    const hud = document.querySelector<HTMLElement>('[data-testid="ws-board"]')!;
    const canvas = document.querySelector<HTMLElement>('[data-testid="ws-canvas"]')!;
    return { board: hud.dataset.board!, view: canvas.dataset.view!, score: Number(hud.dataset.score), busy: canvas.dataset.busy === "1" };
  });

/** Once the board has played out, what the events drew is what the round holds. */
async function settled(page: Page): Promise<Shown> {
  let last!: Shown;
  await expect(async () => {
    last = await shown(page);
    expect(last.busy).toBe(false);
    expect(last.view).toBe(last.board);
  }).toPass({ timeout: 15_000 });
  return last;
}

const rows = (board: string): number[][] => board.split("/").map((row) => [...row].map(Number));

/** A swap that lines up three, found on the board as the page shows it. */
function scoringSwap(board: string): { a: [number, number]; b: [number, number] } {
  const g = rows(board);
  const lines = (h: number[][]): boolean => {
    for (let y = 0; y < h.length; y++)
      for (let x = 0; x < h[0]!.length; x++) {
        const k = h[y]![x]!;
        if (x + 2 < h[0]!.length && h[y]![x + 1] === k && h[y]![x + 2] === k) return true;
        if (y + 2 < h.length && h[y + 1]![x] === k && h[y + 2]![x] === k) return true;
      }
    return false;
  };
  for (let y = 0; y < g.length; y++)
    for (let x = 0; x < g[0]!.length; x++)
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ] as const) {
        const [bx, by] = [x + dx, y + dy];
        if (by >= g.length || bx >= g[0]!.length || g[y]![x] === g[by]![bx]) continue;
        const h = g.map((row) => [...row]);
        [h[y]![x], h[by]![bx]] = [h[by]![bx]!, h[y]![x]!];
        if (lines(h)) return { a: [x, y], b: [bx, by] };
      }
  throw new Error("the board has no scoring swap");
}

async function centre(page: Page, board: string, [x, y]: [number, number]): Promise<{ x: number; y: number }> {
  const box = (await page.getByTestId("ws-canvas").boundingBox())!;
  const g = rows(board);
  return { x: box.x + ((x + 0.5) * box.width) / g[0]!.length, y: box.y + ((y + 0.5) * box.height) / g.length };
}

test.describe("the puzzle workspace", () => {
  test("lists Swap, found by reading the folders, and plays it on the stock board by pointer", async ({ page }) => {
    // The studio's home is the list of projects (ADR 0108): a press picks one to look at beside the list, and Open opens it (ADR 0172).
    await page.goto("/");
    await expect(page.getByTestId("ws-card-swap")).toHaveAttribute("data-state", "valid");
    // Nothing is picked until a project is pressed.
    await expect(page.getByTestId("ws-base")).toBeVisible();
    await expect(page.getByTestId("ws-picked")).toHaveCount(0);
    await page.getByTestId("ws-card-swap").getByRole("link").click();
    await expect(page.getByTestId("ws-base")).toHaveCount(0);
    await expect(page.getByTestId("ws-picked")).toHaveAttribute("data-project", "swap");
    // The board stands where it is whatever the project: a long history scrolls under it and moves nothing.
    const boardAt = async (): Promise<number> => (await page.locator(".wh-board").boundingBox())!.y;
    const at = await boardAt();
    await page.getByTestId("ws-card-refining").getByRole("link").click();
    await expect(page.getByTestId("ws-picked")).toHaveAttribute("data-project", "refining");
    expect(await boardAt()).toBe(at);
    await page.getByTestId("ws-card-swap").getByRole("link").click();
    await page.getByTestId("ws-open").click();
    await expect(page).toHaveURL(/\/projects\/swap$/);
    const before = await settled(page);
    const { a, b } = scoringSwap(before.view);
    const from = await centre(page, before.view, a);
    const to = await centre(page, before.view, b);
    // A tap on one and a tap on the other, which a phone and a desktop both make.
    await page.mouse.click(from.x, from.y);
    await page.mouse.click(to.x, to.y);
    const after = await settled(page);
    expect(after.score).toBeGreaterThan(0);
    expect(after.view).not.toBe(before.view);
  });

  test("lists Cooling, the project the game deals, and draws its round on its own board", async ({ page }) => {
    await page.goto("/projects");
    await expect(page.getByTestId("ws-card-cooling")).toHaveAttribute("data-state", "valid");
    // A press on the one picked opens it.
    await page.getByTestId("ws-card-cooling").getByRole("link").click();
    await page.getByTestId("ws-card-cooling").getByRole("link").click();
    await expect(page).toHaveURL(/\/projects\/cooling$/);
    const dealt = await settled(page);
    expect(dealt.score).toBe(0);
    expect(dealt.view.split("/")).toHaveLength(12);
  });

  test("plays Gunnery on its clock: pieces roll with no move made, an arrow is laid by tap and by key, and lifted again (ADR 0111)", async ({ page }) => {
    await page.goto("/projects/gunnery");
    const canvas = page.getByTestId("ws-canvas");
    const ground = async (): Promise<string[][]> => ((await canvas.getAttribute("data-ground")) ?? "").split("/").map((row) => row.split(" "));
    await expect.poll(async () => (await ground()).flat().filter((g) => g === "turret").length).toBeGreaterThan(0);
    // The round runs by itself: the clock counts down and the feeder drops pieces onto the deck.
    const time = Number(await page.getByTestId("ws-time").textContent());
    await expect.poll(async () => ((await canvas.getAttribute("data-view")) ?? "").replace(/[0/]/g, "").length, { timeout: 10_000 }).toBeGreaterThan(0);
    await expect.poll(async () => Number(await page.getByTestId("ws-time").textContent())).toBeLessThan(time);
    // A plank with a plank to its right, away from the feeder's row.
    const g = await ground();
    const y = g.findIndex((row, i) => i > 2 && row.some((c, x) => c === "." && row[x + 1] === "."));
    const x = g[y]!.findIndex((c, i) => c === "." && g[y]![i + 1] === ".");
    const box = (await canvas.boundingBox())!;
    const at = (cx: number, cy: number) => ({ x: box.x + ((cx + 0.5) * box.width) / g[0]!.length, y: box.y + ((cy + 0.5) * box.height) / g.length });
    const cellOf = async (cx: number, cy: number): Promise<string> => (await ground())[cy]![cx]!;
    // A tap on the plank and one on its neighbour points an arrow that way, and two taps on it lift it.
    await page.mouse.click(at(x, y).x, at(x, y).y);
    await page.mouse.click(at(x + 1, y).x, at(x + 1, y).y);
    await expect.poll(() => cellOf(x, y)).toBe("arrow");
    await page.mouse.click(at(x, y).x, at(x, y).y);
    await page.mouse.click(at(x, y).x, at(x, y).y);
    await expect.poll(() => cellOf(x, y)).toBe(".");
    // By key: the cursor stands where the last tap was. Off the plank and back, Space to pick it, an arrow to point
    // that way, and back on it Space twice to lift it.
    await canvas.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => cellOf(x, y)).toBe("arrow");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Space");
    await page.keyboard.press("Space");
    await expect.poll(() => cellOf(x, y)).toBe(".");
  });

  test("plays Overload on its board file: a tap charges a capacitor, by pointer and by key (ADR 0112)", async ({ page }) => {
    await page.goto("/projects/overload");
    const canvas = page.getByTestId("ws-canvas");
    const view = async (): Promise<string[]> => ((await canvas.getAttribute("data-view")) ?? "").split("/");
    await expect.poll(async () => (await view()).length).toBe(7);
    // The bank is dealt in before the board takes a touch.
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const before = await view();
    // The gauge takes a row above the bank, so the sheet is a row taller than the board.
    const box = (await canvas.boundingBox())!;
    const y = before.findIndex((row) => /[012]/.test(row));
    const x = before[y]!.search(/[012]/);
    await page.mouse.click(box.x + ((x + 0.5) * box.width) / before[0]!.length, box.y + ((y + 1.5) * box.height) / (before.length + 1));
    await expect.poll(async () => Number((await view())[y]![x])).toBe(Number(before[y]![x]) + 1);
    // By key: the cursor stands where the tap was.
    await canvas.focus();
    const charge = Number((await view())[y]![x]);
    if (charge < 3) {
      await page.keyboard.press("Space");
      await expect.poll(async () => Number((await view())[y]![x])).toBe(charge + 1);
    }
  });

  test("plays Reactor on its board file: a swipe slides the rods, by pointer and by key (ADR 0113)", async ({ page }) => {
    await page.goto("/projects/reactor");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    const before = await moves();
    // By key: each arrow is a swipe, and one of the four always moves something.
    await canvas.focus();
    for (const key of ["ArrowDown", "ArrowLeft", "ArrowUp", "ArrowRight"]) {
      await page.keyboard.press(key);
      await expect(canvas).toHaveAttribute("data-busy", "0");
    }
    await expect.poll(moves).toBeLessThan(before);
    // By pointer: a press dragged most of a cell is a swipe.
    const made = await moves();
    const box = (await canvas.boundingBox())!;
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + dx * 70, box.y + box.height / 2 + dy * 70, { steps: 4 });
      await page.mouse.up();
      await expect(canvas).toHaveAttribute("data-busy", "0");
    }
    await expect.poll(moves).toBeLessThan(made);
  });

  test("plays Forging on its board file: a tap strikes a spot, by pointer and by key (ADR 0114)", async ({ page }) => {
    await page.goto("/projects/forging");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    const before = await moves();
    // By pointer: the first strike lands anywhere.
    const box = (await canvas.boundingBox())!;
    await page.mouse.click(box.x + box.width / 12, box.y + box.height / 12);
    await expect.poll(moves).toBe(before - 1);
    await expect(canvas).toHaveAttribute("data-busy", "0");
    // By key: the cursor walks the plate until a strike lands on a spot the press reaches.
    await canvas.focus();
    for (let i = 0; i < 12 && (await moves()) === before - 1; i++) {
      await page.keyboard.press(i % 6 === 5 ? "ArrowDown" : "ArrowRight");
      await page.keyboard.press("Space");
      await expect(canvas).toHaveAttribute("data-busy", "0");
    }
    await expect.poll(moves).toBe(before - 2);
  });

  test("plays Tractor on its board file: a swap up and down, by pointer and by key (ADR 0115)", async ({ page }) => {
    await page.goto("/projects/tractor");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    const before = await moves();
    // By key: Enter swaps the piece under the cursor with the one below it. A cache refuses, so try along the row.
    await canvas.focus();
    for (let i = 0; i < 6 && (await moves()) === before; i++) {
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Enter");
      await expect(canvas).toHaveAttribute("data-busy", "0");
    }
    await expect.poll(moves).toBe(before - 1);
    // By pointer: a press dragged down most of a cell swaps that piece with the one under it.
    const box = (await canvas.boundingBox())!;
    for (let x = 0; x < 6 && (await moves()) === before - 1; x++) {
      const [px, py] = [box.x + ((x + 0.5) * box.width) / 6, box.y + (0.5 * box.height) / 9];
      await page.mouse.move(px, py);
      await page.mouse.down();
      await page.mouse.move(px, py + box.height / 9, { steps: 4 });
      await page.mouse.up();
      await expect(canvas).toHaveAttribute("data-busy", "0");
    }
    await expect.poll(moves).toBe(before - 2);
  });

  test("plays Scanner on its board file: a ping by key and a lock by a press held (ADR 0117)", async ({ page }) => {
    await page.goto("/projects/scanner");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    const before = await moves();
    // By key: Enter pings the cell under the cursor. A cell that holds a number only lights its ring, so try along the row.
    await canvas.focus();
    for (let i = 0; i < 6 && (await moves()) === before; i++) {
      await page.keyboard.press("Enter");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      if ((await moves()) === before) await page.keyboard.press("ArrowRight");
    }
    await expect.poll(moves).toBe(before - 1);
    // By pointer: a press held on a cell locks it. A cell the numbers prove empty refuses, so try each cell of the far column.
    const box = (await canvas.boundingBox())!;
    const after = await moves();
    for (let y = 5; y >= 0 && (await moves()) === after; y--) {
      await page.mouse.move(box.x + (5.5 * box.width) / 6, box.y + ((y + 1.5) * box.height) / 7);
      await page.mouse.down();
      await page.waitForTimeout(600);
      await page.mouse.up();
      await expect(canvas).toHaveAttribute("data-busy", "0");
    }
    await expect.poll(moves).toBe(after - 1);
  });

  test("plays Freefall on its board file: a drop by pointer and by key (ADR 0118)", async ({ page }) => {
    await page.goto("/projects/freefall");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    const before = await moves();
    const box = (await canvas.boundingBox())!;
    // The sheet is the shaft's eight lanes across, and ten rows: a strip, the row a pod is let go from, seven rows and the berths.
    const at = (x: number, y: number): [number, number] => [box.x + ((x + 0.5) * box.width) / 8, box.y + ((y + 0.5) * box.height) / 10];
    // A tap outside the entry lanes drops nothing, and one down an entry lane drops a pod.
    await page.mouse.click(...at(0, 4));
    await expect(canvas).toHaveAttribute("data-busy", "0");
    expect(await moves()).toBe(before);
    await page.mouse.click(...at(3, 4));
    await expect.poll(moves).toBe(before - 1);
    await expect(canvas).toHaveAttribute("data-busy", "0");
    // By key: right picks a lane, and Enter drops.
    await canvas.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect.poll(moves).toBe(before - 2);
  });

  test("plays Pouring on its board file: a drink carried from the hand, poured by key and downed (ADR 0120)", async ({ page }) => {
    await page.goto("/projects/pouring");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    const before = await moves();
    const box = (await canvas.boundingBox())!;
    // The sheet is six squares across and 8.2 rows: a strip, the six rows of the bar, and the hand, two slots in the middle.
    const at = (x: number, y: number): [number, number] => [box.x + (x * box.width) / 6, box.y + (y * box.height) / 8.2];
    // A drag from the first slot onto an empty square of an empty bar pours it.
    await page.mouse.move(...at(2.5, 7.6));
    await page.mouse.down();
    await page.mouse.move(...at(3.5, 4.5), { steps: 5 });
    await page.mouse.up();
    await expect.poll(moves).toBe(before - 1);
    await expect(canvas).toHaveAttribute("data-busy", "0");
    // A tap on the slot in hand downs its drink.
    await page.mouse.click(...at(2.5, 7.6));
    await expect.poll(moves).toBe(before - 2);
    await expect(canvas).toHaveAttribute("data-busy", "0");
    // By key: Enter pours the slot in hand on the square under the cursor. A square that does not suit refuses, so try along the last row.
    await canvas.focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown");
    for (let i = 0; i < 6 && (await moves()) === before - 2; i++) {
      await page.keyboard.press("Enter");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      if ((await moves()) === before - 2) await page.keyboard.press("ArrowRight");
    }
    await expect.poll(moves).toBe(before - 3);
  });

  test("plays Assembly on its board file: a swap by a drag and by key (ADR 0121)", async ({ page }) => {
    await page.goto("/projects/assembly");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    const before = await moves();
    const box = (await canvas.boundingBox())!;
    // The sheet is the bay's six cells across and 7.2 rows: the bay, and the tray under it.
    const at = (x: number, y: number): [number, number] => [box.x + ((x + 0.5) * box.width) / 6, box.y + ((y + 0.5) * box.height) / 7.2];
    // By pointer: a drag from a part onto its right neighbour swaps them where either moves sideways, so try each cell.
    for (let i = 0; i < 30 && (await moves()) === before; i++) {
      const [x, y] = [i % 5, Math.floor(i / 5)];
      await page.mouse.move(...at(x, y));
      await page.mouse.down();
      await page.mouse.move(...at(x + 1, y), { steps: 4 });
      await page.mouse.up();
      await expect(canvas).toHaveAttribute("data-busy", "0");
    }
    await expect.poll(moves).toBe(before - 1);
    // By key: Enter holds the part under the cursor, and Enter on the part below it swaps the two where either moves up or down.
    await canvas.focus();
    for (let i = 0; i < 12 && (await moves()) === before - 1; i++) {
      await page.keyboard.press("Enter");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      if ((await moves()) === before - 1) {
        // The swap was refused and the part is still held: let go, and try the next column from the top.
        await page.keyboard.press("Escape");
        await page.keyboard.press("ArrowUp");
        await page.keyboard.press("ArrowRight");
      }
    }
    await expect.poll(moves).toBe(before - 2);
  });

  test("plays Refining on its board file: the tower drains sideways to the outlet, a drag carries a piece several steps, and a swap and a draw are made by key (ADR 0122, ADR 0171) @phone", async ({ page }) => {
    await page.goto("/projects/refining");
    const canvas = page.getByTestId("ws-canvas");
    const view = async (): Promise<string> => (await canvas.getAttribute("data-view")) ?? "";
    await expect.poll(async () => (await view()).length).toBeGreaterThan(0);
    await expect(canvas).toHaveAttribute("data-busy", "0");
    // The clock at half speed, so no draw moves the tower while the drag below is worked out and made, however slow the machine.
    // On a phone the pace is folded behind More, which is closed again so nothing lies over the board.
    const folded = !(await page.getByTestId("ws-speed-0.5").isVisible());
    if (folded) await page.getByTestId("tl-more").click();
    await page.getByTestId("ws-speed-0.5").click();
    if (folded) await page.getByTestId("tl-more").click();
    const box = (await canvas.boundingBox())!;
    // The sheet is the tower's eight columns across, and its six rows and a half, for the columns that stand low, with the strip under them.
    const [W, H] = [8, 6];
    const [SW, SH] = [W, H + 0.5 + 1.1];
    const grid = (v: string): string[][] => v.split("/").map((row) => row.match(/vapour|oil|tar|smoke|catalyst/g)!);
    // Every other column stands half a piece low; which ones turns over with each draw.
    let draws = 0;
    const low = (x: number): boolean => ((x + draws) & 1) === 1;
    const cy = (x: number, y: number): number => y + (low(x) ? 0.5 : 0);
    const at = (x: number, y: number): [number, number] => [box.x + ((x + 0.5) * box.width) / SW, box.y + ((cy(x, y) + 0.5) * box.height) / SH];
    const cycle: Record<string, number> = { vapour: 0, oil: 1, tar: 2, smoke: 0 };
    // A pair may trade when its upper piece is vapour over tar, tar over oil, or oil over vapour.
    const trades = (g: string[][], a: [number, number], b: [number, number]): boolean => {
      const [up, down] = cy(...a) < cy(...b) ? [a, b] : [b, a];
      const [u, d] = [cycle[g[up[1]]![up[0]]!], cycle[g[down[1]]![down[0]]!]];
      return u !== undefined && d !== undefined && d === (u + 2) % 3;
    };
    const touching = ([x, y]: [number, number]): [number, number][] =>
      [x - 1, x + 1].flatMap((nx) => [-0.5, 0.5].map((dy): [number, number] => [nx, cy(x, y) + dy - (low(nx) ? 0.5 : 0)])).filter(([nx, ny]) => nx >= 0 && nx < W && ny >= 0 && ny < H);
    // A drag carries its piece: through a path of pieces it may trade with in turn, worked out from what the board
    // holds, it swaps at each and ends where the press is let go.
    const dealt = grid(await view());
    let path: [number, number][] = [];
    let after: string[][] = dealt;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const g = dealt.map((row) => [...row]);
        const walk: [number, number][] = [[x, y]];
        for (let here = walk[0]!; ; ) {
          const next = touching(here).find((n) => !walk.some((w) => w[0] === n[0] && w[1] === n[1]) && trades(g, here, n));
          if (!next) break;
          [g[here[1]]![here[0]], g[next[1]]![next[0]]] = [g[next[1]]![next[0]]!, g[here[1]]![here[0]]!];
          walk.push((here = next));
        }
        if (walk.length > path.length) [path, after] = [walk, g];
      }
    expect(path.length).toBeGreaterThan(2);
    await page.mouse.move(...at(...path[0]!));
    await page.mouse.down();
    for (const step of path.slice(1)) await page.mouse.move(...at(...step), { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => grid(await view()), { timeout: 4000 }).toEqual(after);
    // A tap on the lamp under the outlet draws its column now: every column moves a place to the right, and fresh feed comes in on the left.
    const carried = await view();
    await page.mouse.click(box.x + ((SW - 0.5) * box.width) / SW, box.y + ((H + 0.5 + 0.55) * box.height) / SH);
    await expect.poll(view, { timeout: 4000 }).not.toBe(carried);
    draws++;
    // Spilled vapour may come back as smoke where it stood, so smoke is read as the vapour it was.
    const shifted = (v: string): string[][] => grid(v.replace(/smoke/g, "vapour"));
    expect(shifted(await view()).map((row) => row.slice(1))).toEqual(shifted(carried).map((row) => row.slice(0, -1)));
    // By key: Enter trades the piece under the cursor with the one up and to its right. The arrows bring the cursor to
    // the top-left corner, which they cannot go past, and from there to a piece that may trade that way.
    await canvas.focus();
    for (let i = 0; i < Math.max(W, H); i++) for (const key of ["ArrowUp", "ArrowLeft"]) await page.keyboard.press(key);
    const drawn = await view();
    const now = grid(drawn);
    const legal = (x: number, y: number): boolean => {
      const [ox, oy] = [x + 1, low(x) ? y : y - 1];
      if (ox >= W || oy < 0) return false;
      return trades(now, [x, y], [ox, oy]);
    };
    const target = Array.from({ length: (W - 1) * H }, (_, i): [number, number] => [i % (W - 1), Math.floor(i / (W - 1))]).find(([x, y]) => legal(x, y))!;
    for (let x = 0; x < target[0]; x++) await page.keyboard.press("ArrowRight");
    for (let y = 0; y < target[1]; y++) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect.poll(view, { timeout: 4000 }).not.toBe(drawn);
    // The right arrow past the tower's edge draws the outlet's column.
    const swapped = await view();
    for (let x = target[0]; x < W; x++) await page.keyboard.press("ArrowRight");
    await expect.poll(async () => shifted(await view()).map((row) => row.slice(1)), { timeout: 4000 }).toEqual(shifted(swapped).map((row) => row.slice(0, -1)));
  });

  test("plays Racks on its board file: a shift by two taps and by key, and the crate called down (ADR 0123)", async ({ page }) => {
    await page.goto("/projects/racks");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    const view = async (): Promise<string[]> => ((await canvas.getAttribute("data-view")) ?? "").split("/");
    const before = await moves();
    const box = (await canvas.boundingBox())!;
    // The sheet is the five racks across and 6.6 rows: the crate's 1.6, and the racks' five.
    const at = (x: number, y: number): [number, number] => [box.x + ((x + 0.5) * box.width) / 5, box.y + ((y + 1.6 + 0.5) * box.height) / 6.6];
    // A rack with a cell on it, and one beside it with room: a tap on the first and a tap on the second shifts its top.
    const rows = await view();
    const from = [0, 1, 2, 3, 4].find((x) => rows[4]![x] !== "0")!;
    const to = [0, 1, 2, 3, 4].find((x) => x !== from && rows[0]![x] === "0")!;
    await page.mouse.click(...at(from, 4));
    await page.mouse.click(...at(to, 4));
    await expect.poll(moves).toBe(before - 1);
    await expect(canvas).toHaveAttribute("data-busy", "0");
    // By key: the cursor stands on the rack last tapped. Enter lifts from it, and Enter on the rack it came from sets down there.
    await canvas.focus();
    await page.keyboard.press("Enter");
    for (let x = to; x !== from; x += Math.sign(from - to)) await page.keyboard.press(from > to ? "ArrowRight" : "ArrowLeft");
    await page.keyboard.press("Enter");
    await expect.poll(moves).toBe(before - 2);
    await expect(canvas).toHaveAttribute("data-busy", "0");
    // The up arrow past the racks' top calls the crate down: its cells land on a rack.
    const cells = (await view()).join("").replace(/0/g, "").length;
    for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowUp");
    await expect.poll(moves).toBeLessThan(before - 2);
    await expect.poll(async () => (await view()).join("").replace(/0/g, "").length).not.toBe(cells);
  });

  test("plays Cutting on its board file: a cut by two taps and by key, and the slab given up (ADR 0124)", async ({ page }) => {
    await page.goto("/projects/cutting");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    const before = await moves();
    const box = (await canvas.boundingBox())!;
    // The sheet is the slab's six cells across and seven rows: the strip, and the slab's six.
    const at = (x: number, y: number): [number, number] => [box.x + ((x + 0.5) * box.width) / 6, box.y + ((y + 1.5) * box.height) / 7];
    // A tap on a cell and a tap on the one beside it cuts between the two, the whole way down the slab.
    await page.mouse.click(...at(0, 0));
    await page.mouse.click(...at(1, 0));
    await expect.poll(moves).toBe(before - 1);
    await expect(canvas).toHaveAttribute("data-busy", "0");
    // Shift with Enter gives the slab up as it stands: every cell is dealt again.
    await canvas.focus();
    await page.keyboard.press("Shift+Enter");
    await expect.poll(moves).toBe(before - 2);
    await expect(canvas).toHaveAttribute("data-busy", "0");
    // By key: Enter holds the cell under the cursor, and Enter on the cell beside it cuts between the two.
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect.poll(moves).toBe(before - 3);
  });

  test("plays Deflectors on its board file: a piece put down by tap and by key, and a shot fired (ADR 0125)", async ({ page }) => {
    await page.goto("/projects/deflectors");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const left = async (): Promise<number> => Number(await page.getByTestId("ws-board").getAttribute("data-moves-left"));
    const before = await left();
    const box = (await canvas.boundingBox())!;
    // The sheet is eight cells across and 9.2 rows: the grid's six in a ring a cell wide, and the tray under it.
    const at = (x: number, y: number): [number, number] => [box.x + ((x + 1.5) * box.width) / 8, box.y + ((y + 1.5) * box.height) / 9.2];
    // A tap on a cell puts the next piece there.
    await page.mouse.click(...at(2, 2));
    await expect.poll(left).toBe(before - 1);
    // A tap on the bin, under the ring, bins the next.
    await page.mouse.click(box.x + (1.5 * box.width) / 8, box.y + (8.6 * box.height) / 9.2);
    await expect.poll(left).toBe(before - 2);
    // By key: the cursor stands on the cell that was tapped. Enter on the cell beside it puts a piece there too.
    await canvas.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect.poll(left).toBe(before - 3);
    // The left arrow past the grid's left side fires.
    for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowLeft");
    await expect.poll(left).toBe(before - 4);
  });

  test("plays Tug on its board file: a pod flicked by a swipe and by key (ADR 0126)", async ({ page }) => {
    await page.goto("/projects/tug");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    const view = async (): Promise<string[]> => ((await canvas.getAttribute("data-view")) ?? "").split("/");
    const before = await moves();
    const box = (await canvas.boundingBox())!;
    // The sheet is the bay's seven cells across and eight rows: the strip, and the bay's seven.
    const at = (x: number, y: number): [number, number] => [box.x + ((x + 0.5) * box.width) / 7, box.y + ((y + 1.5) * box.height) / 8];
    const pod = async (): Promise<{ x: number; y: number }> => {
      const rows = await view();
      const y = rows.findIndex((row) => /[1-9]/.test(row));
      return { x: rows[y]!.search(/[1-9]/), y };
    };
    // A swipe on a pod flicks it. Not every way is open, so try each until one goes.
    const first = await pod();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      if ((await moves()) !== before) break;
      await page.mouse.move(...at(first.x, first.y));
      await page.mouse.down();
      await page.mouse.move(...at(first.x + dx, first.y + dy), { steps: 5 });
      await page.mouse.up();
      await expect(canvas).toHaveAttribute("data-busy", "0");
    }
    await expect.poll(moves).toBe(before - 1);
    // By key: a tap on a pod leaves the cursor on it and picks it. Escape lets go, Enter picks it again, and an arrow flicks it.
    const next = await pod();
    await page.mouse.click(...at(next.x, next.y));
    await canvas.focus();
    await page.keyboard.press("Escape");
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"]) {
      if ((await moves()) !== before - 1) break;
      await page.keyboard.press("Enter");
      await page.keyboard.press(key);
      await expect(canvas).toHaveAttribute("data-busy", "0");
    }
    await expect.poll(moves).toBe(before - 2);
  });

  test("plays Salvage on its board file: a line drawn by a press and by key (ADR 0127)", async ({ page }) => {
    await page.goto("/projects/salvage");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    const before = await moves();
    const box = (await canvas.boundingBox())!;
    // The sheet is the field's seven cells across and nine rows: the strip, and the field's eight.
    const at = (x: number, y: number): [number, number] => [box.x + ((x + 0.5) * box.width) / 7, box.y + ((y + 1.5) * box.height) / 9];
    /** A line of three touching pieces of one kind, read from the board as a player reads it. */
    const line = async (): Promise<[number, number][]> => {
      const rows = ((await canvas.getAttribute("data-view")) ?? "").split(" | ")[0]!.split("/").map((row) => row.replace(/prize|ruined/g, "x"));
      const walk = (path: [number, number][]): [number, number][] | null => {
        if (path.length === 3) return path;
        const [lx, ly] = path.at(-1)!;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const [x, y] = [lx + dx, ly + dy];
            if ((dx !== 0 || dy !== 0) && rows[y]?.[x] === rows[ly]![lx] && !path.some(([a, b]) => a === x && b === y)) {
              const found = walk([...path, [x, y]]);
              if (found) return found;
            }
          }
        return null;
      };
      for (let y = rows.length - 1; y >= 0; y--)
        for (let x = 0; x < 7; x++) {
          const found = /[1-9]/.test(rows[y]![x]!) ? walk([[x, y]]) : null;
          if (found) return found;
        }
      throw new Error("no line on the field");
    };
    // A press drawn across three pieces and let go hauls them.
    const drawn = await line();
    await page.mouse.move(...at(...drawn[0]!));
    await page.mouse.down();
    for (const cell of drawn.slice(1)) await page.mouse.move(...at(...cell), { steps: 6 });
    await page.mouse.up();
    await expect.poll(moves).toBe(before - 1);
    await expect(canvas).toHaveAttribute("data-busy", "0");
    // By key: a tap leaves the cursor on the line's first piece, Escape drops the line, and Enter adds each piece. Shift with Enter on the last hauls.
    const keyed = await line();
    await page.mouse.click(...at(...keyed[0]!));
    await canvas.focus();
    await page.keyboard.press("Escape");
    let [cx, cy] = keyed[0]!;
    for (const [i, [x, y]] of keyed.entries()) {
      for (; cx < x; cx++) await page.keyboard.press("ArrowRight");
      for (; cx > x; cx--) await page.keyboard.press("ArrowLeft");
      for (; cy < y; cy++) await page.keyboard.press("ArrowDown");
      for (; cy > y; cy--) await page.keyboard.press("ArrowUp");
      await page.keyboard.press(i === keyed.length - 1 ? "Shift+Enter" : "Enter");
    }
    await expect.poll(moves).toBe(before - 2);
  });

  test("plays Engines on its board file: a pair sent by a click and by key (ADR 0128)", async ({ page }) => {
    await page.goto("/projects/engines");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    const pellets = async (): Promise<number> => (((await canvas.getAttribute("data-view")) ?? "").split(" | ")[0]!.match(/[1-9]/g) ?? []).length;
    const before = await moves();
    const box = (await canvas.boundingBox())!;
    // The sheet is the core's twelve cells across and twenty-one rows: the strip, and the core's twenty.
    const at = (x: number, y: number): [number, number] => [box.x + ((x + 0.5) * box.width) / 12, box.y + ((y + 1.5) * box.height) / 21];
    // A tap aims the pair at the floor under the cell, and a tap on the same cell sends it.
    await page.mouse.click(...at(1, 19));
    if ((await moves()) === before) await page.mouse.click(...at(1, 19));
    await expect.poll(moves).toBe(before - 1);
    await expect(canvas).toHaveAttribute("data-busy", "0");
    await expect.poll(pellets).toBe(2);
    // By key: the cursor is on the cell tapped. Shift with Enter turns the pair upright, an arrow aims it, and Enter sends it.
    await canvas.focus();
    await page.keyboard.press("Shift+Enter");
    for (let n = 0; n < 4; n++) await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect.poll(moves).toBe(before - 2);
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const rows = ((await canvas.getAttribute("data-view")) ?? "").split(" | ")[0]!.split("/");
    expect(/[1-9]/.test(rows[18]![5]!) && /[1-9]/.test(rows[19]![5]!)).toBe(true);
  });

  test("plays Navigation on its board file: a ring turned by a tap and by key, and a star brought down (ADR 0129)", async ({ page }) => {
    await page.goto("/projects/navigation");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toBeVisible();
    const view = async (): Promise<string[]> => ((await canvas.getAttribute("data-view")) ?? "").split(" | ")[0]!.split("/");
    const stars = async (): Promise<number> => ((await view()).join("").match(/[1-9]/g) ?? []).length;
    const box = (await canvas.boundingBox())!;
    // The sheet is the chart's eight sectors across and four rows: the sky, and the three rings, the outermost first.
    const at = (x: number, y: number): [number, number] => [box.x + ((x + 0.5) * box.width) / 8, box.y + ((y + 0.5) * box.height) / 4];
    // A tap on the falling star brings it down into the first sector's innermost ring, the row at the foot.
    const before = await stars();
    await page.mouse.click(...at(0, 0));
    await expect.poll(stars).toBeGreaterThan(before);
    await expect.poll(async () => /[1-9]/.test((await view())[0]![0]!)).toBe(true);
    // A tap on the right half of the foot row turns the innermost ring a sector on, and its star rides with it.
    await page.mouse.click(...at(6, 3));
    await expect.poll(async () => /[1-9]/.test((await view())[0]![1]!)).toBe(true);
    // By key: the cursor is on that row, and the left arrow turns it back.
    await canvas.focus();
    await page.keyboard.press("ArrowLeft");
    await expect.poll(async () => /[1-9]/.test((await view())[0]![0]!)).toBe(true);
  });

  test("plays Plating on its board file: a plate welded by a click and by key (ADR 0130)", async ({ page }) => {
    await page.goto("/projects/plating");
    const canvas = page.getByTestId("ws-canvas");
    await expect(canvas).toHaveAttribute("data-busy", "0");
    const moves = async (): Promise<number> => Number(await page.getByTestId("ws-moves").textContent());
    /** The open cells of every breach: breached ground with no plate on it. */
    const open = async (): Promise<[number, number][]> => {
      const pieces = ((await canvas.getAttribute("data-view")) ?? "").split("/");
      const ground = ((await canvas.getAttribute("data-ground")) ?? "").split("/");
      return ground.flatMap((row, y) => row.split(" ").flatMap((g, x): [number, number][] => (g === "breach" && pieces[y]![x] === "0" ? [[x, y]] : [])));
    };
    const before = await moves();
    const box = (await canvas.boundingBox())!;
    // The sheet is the hull's nine cells across and its twelve rows over the tray.
    const at = (x: number, y: number): [number, number] => [box.x + ((x + 0.5) * box.width) / 9, box.y + ((y + 0.5) * box.height) / 14.2];
    // A click on a breach aims the plate in hand there and welds it, where it covers an open cell. Not every cell is under the plate, so try each.
    for (const cell of await open()) {
      if ((await moves()) !== before) break;
      await page.mouse.click(...at(...cell));
      await expect(canvas).toHaveAttribute("data-busy", "0");
    }
    await expect.poll(moves).toBe(before - 1);
    // By key: the cursor is on the cell clicked. Shift with Enter turns the next plate, and Enter welds it where the cursor comes to an open cell it covers.
    await canvas.focus();
    await page.keyboard.press("Shift+Enter");
    for (const key of ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowLeft", "ArrowUp", "ArrowUp", "ArrowRight", "ArrowRight"]) {
      if ((await moves()) !== before - 1) break;
      await page.keyboard.press("Enter");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      if ((await moves()) === before - 1) await page.keyboard.press(key);
    }
    await expect.poll(moves).toBe(before - 2);
  });

  test.describe("on a desktop", () => {
    test.beforeEach(() => test.skip(test.info().project.name !== "desktop", "the workspace's panels are a desktop tool"));

    test("builds Setup from the document, holds a value to its bounds, and keeps an edit in the browser without a service", async ({ page }) => {
      await page.goto("/projects/swap");
      await settled(page);
      await chapter(page, "round");
      await expect(page.getByTestId("setting-moves")).toContainText("Moves in a round");
      await expect(page.getByTestId("setting-moves")).toContainText("moves in a round");
      await page.getByTestId("input-moves").fill("7");
      await chapter(page, "deal");
      await expect(page.getByTestId("ws-moves")).toHaveText("7");
      await expect(page.getByTestId("ws-edit")).toHaveClass(/is-here/);
      await page.getByTestId("input-kinds").fill("12");
      await expect(page.getByTestId("wrong-kinds")).toContainText("from 2 to 8");
      await expect(page.getByTestId("ws-save")).toBeDisabled();
      await page.getByTestId("ws-discard").click();
      await page.getByTestId("ws-discard").click();
      await expect(page.getByTestId("ws-moves")).toHaveText("20");
    });

    test("stands each number under what reads it: an ending's in Round, a draw's in Deal, a payout's in Scoring, and rates in Judgement (ADR 0139, ADR 0156)", async ({ page }) => {
      await page.goto("/projects/cooling");
      await settled(page);
      // Scoring is what pays: a payout, a multiplier and the streak, each with the settings that size it.
      await chapter(page, "scoring");
      await expect(page.getByTestId("payout-trim").getByTestId("setting-trimPoints")).toBeVisible();
      await expect(page.getByTestId("multiplier-cascade").getByTestId("setting-cascadePercent")).toBeVisible();
      await expect(page.getByTestId("sec-streak").getByTestId("setting-streakGrace")).toBeVisible();
      await expect(page.getByTestId("sec-scoring-rest").getByTestId("setting-lineMin")).toBeVisible();
      await expect(page.getByTestId("tiers")).toHaveCount(0);
      // The search finds a setting under what it sizes, and a payout by its own name.
      await page.getByTestId("ws-find").fill("magnet");
      await expect(page.getByTestId("payout-wipe").getByTestId("setting-wipePoints")).toBeVisible();
      await expect(page.getByTestId("payout-trim")).toHaveCount(0);
      // Round holds how a round ends, with the number each ending reads, and the pace under its tempo.
      await chapter(page, "round");
      await expect(page.getByTestId("ending-clock").getByTestId("setting-roundSeconds")).toBeVisible();
      await expect(page.getByTestId("sec-tempo").getByTestId("setting-heatRiseMoves")).toBeVisible();
      await expect(page.getByTestId("setting-slagPermille")).toHaveCount(0);
      // Deal holds each draw, and under it what it reads.
      await chapter(page, "deal");
      await expect(page.getByTestId("draw-rise").getByTestId("setting-slagPermille")).toBeVisible();
      await expect(page.getByTestId("by-rise")).toHaveAttribute("data-value", /\w+/);
      // Board draws its shape from the two numbers that size it.
      await chapter(page, "board");
      await expect(page.getByTestId("board-schematic")).toBeVisible();
      await expect(page.getByTestId("sec-shape").getByTestId("setting-width")).toBeVisible();
      // Judgement: the ladder, then where each tier starts, marked and put back as any number is.
      await chapter(page, "judgement");
      await expect(page.getByTestId("sec-ladder")).toBeVisible();
      await expect(page.getByTestId("pace-window")).toHaveValue("10");
      await page.getByTestId("tier-sharp").fill("600");
      await expect(page.getByTestId("tier-row-sharp")).toHaveAttribute("data-changed", "1");
      await expect(page.getByTestId("ws-tab-dot-judgement")).toBeVisible();
      await expect(page.getByTestId("ws-chapter-changed")).toBeVisible();
      await expect(page.getByTestId("ws-tab-dot-scoring")).toHaveCount(0);
      await page.getByTestId("reset-tier-sharp").click();
      await expect(page.getByTestId("tier-sharp")).toHaveValue("585");
      await expect(page.getByTestId("ws-tab-dot-judgement")).toHaveCount(0);
      // Open wide, the tiers are on a scale.
      await page.getByTestId("ws-panel-wide").click();
      await expect(page.getByTestId("tier-scale")).toBeVisible();
      // A puzzle that says nowhere where its tiers start is given them from here.
      await page.goto("/projects/tug");
      await settled(page);
      await chapter(page, "judgement");
      await expect(page.getByTestId("unjudged")).toBeVisible();
      await page.getByTestId("judge").click();
      await expect(page.getByTestId("tier-steady")).toHaveValue("100");
    });

    test("Words lists every key with its text, and the picked one says what it is for, types a line on one line and gives only prose room for more (ADR 0140, ADR 0162)", async ({ page }) => {
      await page.goto("/projects/cooling");
      await settled(page);
      await skin(page, "words");
      // A list for each kind of key, each key with its text. One is picked: the first, the puzzle's name.
      await expect(page.getByTestId("texts-puzzle").getByTestId("text-name")).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByTestId("texts-puzzle").getByTestId("text-name")).toContainText("Cooling");
      await expect(page.getByTestId("texts-reason").getByTestId("text-reason.along_row")).toBeVisible();
      await expect(page.getByTestId("wd-detail")).toHaveAttribute("data-key", "name");
      // A line is a one-line field, which holds no break. Only how to play is prose.
      const name = page.getByTestId("input-text-name");
      expect(await name.evaluate((el) => el.tagName)).toBe("INPUT");
      await expect(page.getByTestId("text-name")).toHaveAttribute("data-form", "line");
      await name.fill("Cooling down");
      await expect(name).toHaveValue("Cooling down");
      await expect(page.locator(".ws-name")).toHaveText("Cooling down");
      // The picked text says how long it is, that it is changed, and what it was when merged, with a button back (ADR 0162).
      await expect(page.getByTestId("wd-count")).toHaveText("12 characters");
      await expect(page.getByTestId("wd-changed")).toBeVisible();
      await expect(page.getByTestId("text-name")).toHaveAttribute("data-changed", "1");
      await expect(page.getByTestId("wd-merged")).toContainText("Cooling");
      await page.getByTestId("reset-text-name").click();
      await expect(name).toHaveValue("Cooling");
      await expect(page.getByTestId("wd-merged")).toHaveCount(0);
      // The arrow steps to the next text in the list, and a press on a row picks it.
      await page.getByTestId("wd-after").click();
      const how = page.getByTestId("input-text-how_to");
      expect(await how.evaluate((el) => el.tagName)).toBe("TEXTAREA");
      await expect(page.getByTestId("text-how_to")).toHaveAttribute("data-form", "prose");
      await expect(page.getByTestId("input-text-name")).toHaveCount(0);
      // Under the picked text, what it is for. A value in braces it does not declare is refused in words.
      await page.getByTestId("text-callout.quad").click();
      await expect(page.getByTestId("says-text-callout.quad")).toContainText("four or more lines clear in one step");
      await page.getByTestId("input-text-callout.quad").fill("Quad {lines}!");
      await expect(page.getByTestId("wd-stray")).toContainText("{lines}");
      await page.getByTestId("reset-text-callout.quad").click();
      await expect(page.getByTestId("wd-stray")).toHaveCount(0);
      // The search finds a key by what it is for.
      await page.getByTestId("ws-find").fill("magnet");
      await expect(page.getByTestId("text-piece.magnet")).toBeVisible();
      await page.getByTestId("ws-find").fill("three lines clear");
      await expect(page.getByTestId("text-callout.triple")).toBeVisible();
      await expect(page.getByTestId("text-name")).toHaveCount(0);
      await expect(page.getByTestId("wd-detail")).toHaveAttribute("data-key", "callout.triple");
    });

    test("writes each edit to a working copy, saves it to a pull request, and opens on it again", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap");
      await settled(page);
      await expect(page.getByTestId("ws-edit")).toHaveText("As merged");
      await chapter(page, "round");
      await page.getByTestId("input-moves").fill("12");
      await expect(page.getByTestId("ws-edit")).toHaveClass(/is-saved/);
      expect(s.writes).toEqual([{ project: "swap", file: "puzzle.json", summary: "moves: 20 -> 12" }]);
      expect(JSON.parse(s.copies.get("swap")!.files["puzzle.json"]!).settings.find((x: { id: string }) => x.id === "moves").default).toBe(12);

      await skin(page, "words");
      await page.getByTestId("input-text-name").fill("Swap, tuned");
      await expect(page.getByTestId("ws-edit")).toHaveClass(/is-saved/);
      await expect(page.locator(".ws-name")).toHaveText("Swap, tuned");

      await page.getByTestId("ws-save").click();
      await expect(page.getByTestId("ws-pull")).toHaveAttribute("href", "https://github.com/octo/openseas/pull/321");

      await page.reload();
      await expect(page.locator(".ws-name")).toHaveText("Swap, tuned");
      await expect(page.getByTestId("ws-moves")).toHaveText("12");
      await expect(page.getByTestId("ws-pull")).toBeVisible();
      await page.goto("/projects");
      await expect(page.getByTestId("ws-card-swap")).toHaveAttribute("data-copy", "1");
    });

    test("starts a new project as a copy under a free id, and opens it", async ({ page }) => {
      await workspaceService(page, { login: "octo" });
      await page.goto("/projects");
      await page.getByTestId("ws-card-swap").getByRole("link").click();
      await page.getByTestId("ws-duplicate-swap").click();
      await page.getByTestId("ws-new-id").fill("swap");
      await expect(page.getByTestId("ws-new-create")).toBeDisabled();
      await page.getByTestId("ws-new-id").fill("my-swap");
      await page.getByTestId("ws-new-create").click();
      await expect(page).toHaveURL(/\/projects\/my-swap$/);
      await expect(page.getByTestId("ws-project")).toHaveAttribute("data-state", "valid");
      await settled(page);
      await page.goto("/projects");
      await expect(page.getByTestId("ws-card-my-swap")).toHaveAttribute("data-copy", "1");
    });

    test("says the project is valid and lacks nothing, and records a witness round (ADR 0142)", async ({ page }) => {
      await page.goto("/projects/swap");
      await settled(page);
      // Checks is no entry of the rail: the chip in the top bar opens it in the board's place (ADR 0151).
      await expect(page.getByTestId("ws-tab-checks")).toHaveCount(0);
      // A valid project with nothing to look at wears no chip (ADR 0155): Checks is opened from the switch over the board.
      await expect(page.getByTestId("ws-state")).toBeHidden();
      await expect(page.getByTestId("ws-edit")).toHaveCSS("width", "1px");
      await expect(page.getByTestId("ws-status")).toHaveCount(0);
      await page.getByTestId("ws-face-checks").click();
      await expect(page.getByTestId("ws-faces")).toHaveAttribute("data-face", "checks");
      await expect(page.getByTestId("ws-canvas")).toBeHidden();
      await expect(page.getByTestId("checks-state")).toContainText("Valid");
      await expect(page.getByTestId("checks-lacks")).toHaveCount(0);
      await expect(page.getByTestId("witness-count")).toContainText("0");
      await page.getByTestId("record-witness").click();
      await expect(page.getByTestId("witness-count")).toContainText("1");
      await expect(page.getByTestId("checks-lacks")).toHaveCount(0);
      await expect(page.getByTestId("ck-witness")).toHaveAttribute("data-state", "holds");
      // The document is not here: it is in Files, on the rail, whole and read only, with every other file (ADR 0169).
      await expect(page.getByTestId("ck-document")).toHaveCount(0);
      await page.getByTestId("ws-tab-files").click();
      await expect(page.getByTestId("fl-name")).toHaveText("puzzle.json");
      await expect(page.getByTestId("fl-text")).toContainText('"id": "swap"');
      await page.getByTestId("fl-file-parts.ts").click();
      await expect(page.getByTestId("fl-text")).toContainText("rules(document");
      await expect(page.getByTestId("fl-text")).not.toHaveAttribute("contenteditable");
      // A file is coloured as the code editor colours it, and the design file is drawn as its page, or read as its source (ADR 0170).
      await expect(page.locator("[data-testid=fl-text] .tk-keyword").first()).toHaveText("import");
      await page.getByTestId("fl-file-design.md").click();
      await expect(page.getByTestId("fl-page").locator("h1")).toBeVisible();
      await page.getByTestId("fl-as-source").click();
      await expect(page.getByTestId("fl-text")).toContainText("# ");
      // The rail has no gap in it.
      await expect(page.locator(".studio-rail .rail-gap")).toHaveCount(0);
      await page.getByTestId("ws-tab-files").click();
      await expect(page.getByTestId("record-witness")).toBeVisible();
      // The page is never wider than its window.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      // A witness round opens on the timeline as a take, and the board is back.
      await page.getByTestId("ck-open-witness").click();
      await expect(page.getByTestId("ws-faces")).toHaveAttribute("data-face", "board");
      await expect(page.getByTestId("ws-canvas")).toBeVisible();
      await expect(page.locator("[data-testid=tl-row][data-on='1']")).toContainText("Witness");
    });

    test("Checks lists the scenarios with how each stands: one that diverges is accepted there, and one that holds is kept as a witness round (ADR 0151)", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/projects/reactor?seed=3");
      const canvas = page.getByTestId("ws-canvas");
      const line = page.getByTestId("ws-timeline");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      await canvas.focus();
      for (let i = 0; i < 8 && Number(await line.getAttribute("data-end")) < 4; i++)
        for (const key of ["ArrowDown", "ArrowLeft", "ArrowUp", "ArrowRight"]) {
          await page.keyboard.press(key);
          await expect(canvas).toHaveAttribute("data-busy", "0");
        }
      await page.getByTestId("tl-cell").nth(2).click();
      await page.getByTestId("tl-pin-here").click();
      await page.getByTestId("tl-pin").click();
      await page.getByTestId("tl-card-name").fill("two moves in");
      await page.getByTestId("tl-card-save").click();
      // It holds: nothing to look at, and it can be kept as a witness round, once.
      const before = Number((await page.getByTestId("ws-state").getAttribute("data-look"))!);
      await page.getByTestId("ws-face-checks").click();
      const scenario = page.getByTestId("ck-scenario");
      await expect(scenario).toHaveAttribute("data-state", "holds");
      await expect(scenario).toContainText("two moves in");
      const kept = Number((await page.getByTestId("ck-witnesses").getByTestId("ck-witness").count()));
      await page.getByTestId("ck-keep").click();
      await expect(page.getByTestId("ck-witness")).toHaveCount(kept + 1);
      await expect(page.getByTestId("ck-keep")).toBeDisabled();
      await expect(page.getByTestId("ck-keep")).toHaveAttribute("aria-label", "Kept as a witness round");
      // A row's buttons are icons, each saying what it does to a reader and on hover.
      await expect(page.getByTestId("ck-open")).toHaveText("");
      await expect(page.getByTestId("ck-open")).toHaveAttribute("aria-label", "Open on the timeline");
      // A change to the deal moves it: the chip counts it, Checks marks it, and Accept there makes now its record.
      await chapter(page, "deal");
      await page.getByTestId("input-startRods").fill("3");
      await expect(scenario).not.toHaveAttribute("data-state", "holds");
      expect(Number((await page.getByTestId("ws-state").getAttribute("data-look"))!)).toBeGreaterThan(before);
      await expect(page.getByTestId("ws-state")).toContainText("to look at");
      await expect(page.getByTestId("ck-keep")).toHaveCount(0);
      if ((await scenario.getAttribute("data-state")) === "diverges") {
        await page.getByTestId("ck-accept").click();
        await expect(scenario).toHaveAttribute("data-state", "holds");
      }
      // Opened, it is a take on the timeline and the board is back.
      await page.getByTestId("ck-open").click();
      await expect(page.getByTestId("ws-faces")).toHaveAttribute("data-face", "board");
      await expect(page.locator("[data-testid=tl-row][data-on='1']")).toContainText("two moves in");
    });

    test("Rules holds the parts file in the editor with its preview: checked as it is typed, built and played only when the file is saved", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap");
      await settled(page);
      await code(page, "parts");
      const editor = page.getByTestId("code-editor");
      // The editor wraps long lines where its font runs out of room, and a runner without the page's
      // fonts wraps inside a call, so the file is read with its whitespace taken out.
      await expect.poll(async () => (await editor.textContent())?.replace(/\s+/g, "")).toContain("rules(document,[swap(),lines(),refill()])");
      await expect(page.getByTestId("code-problems")).toHaveAttribute("data-count", "0");
      // The preview beside the file: the parts it composes, and which part answers each hook.
      await expect(page.getByTestId("rules-parts")).toContainText("swap");
      await expect(page.getByTestId("rules-hooks")).toContainText("onCascade");
      const type = async (text: string): Promise<void> => {
        await editor.locator(".view-lines").click();
        await page.keyboard.press("ControlOrMeta+A");
        await page.keyboard.insertText(text);
      };
      const save = (): Promise<void> => page.keyboard.press("ControlOrMeta+S");
      const swap = swapFiles()["parts.ts"]!;

      // A type error is shown where it is as it is typed, against the engine's own types.
      await type(`${swap}\nconst wrong: number = "five";\n`);
      await expect(page.getByTestId("code-problems")).toHaveAttribute("data-count", "1", { timeout: 15_000 });
      await expect(page.getByTestId("code-problems")).toContainText("1");

      // Nothing typed reaches the board until the file is saved: a rule that reaches for chance changes nothing yet.
      await type(`${swap}\nexport const roll = Math.random();\n`);
      await expect(page.getByTestId("code-build")).toHaveAttribute("data-build", "unsaved");
      await expect(page.getByTestId("code-preview")).toHaveAttribute("data-stale", "");
      await page.waitForTimeout(900);
      await expect(page.getByTestId("ws-project")).toHaveAttribute("data-state", "valid");
      await expect(page.getByTestId("ws-edit")).toHaveClass(/is-merged/);
      expect(s.writes).toHaveLength(0);

      // Saved, it is built: the project is invalid, and Rules stays open to fix it.
      await save();
      await expect(page.getByTestId("ws-project")).toHaveAttribute("data-state", "invalid");
      await expect(page.getByTestId("ws-invalid")).toContainText("names Math.random");
      await expect(page.getByTestId("ws-state")).toHaveText("Invalid");
      await expect(page.getByTestId("ws-panel-code")).toBeVisible();
      await expect(page.getByTestId("preview-none")).toBeVisible();

      // A rule of its own is built and played when saved, by the button too, and written to the working copy.
      await type(swap.replace("refill()])", "refill()], { pointsFor: (_event, paid) => paid * 2 })"));
      await page.getByTestId("code-save").click();
      await expect(page.getByTestId("ws-project")).toHaveAttribute("data-state", "valid");
      await expect(page.getByTestId("ws-edit")).toHaveClass(/is-saved/);
      await expect(page.getByTestId("code-problems")).toHaveAttribute("data-count", "0");
      await expect(page.getByTestId("code-build")).toHaveAttribute("data-build", "built");
      expect(s.copies.get("swap")!.files["parts.ts"]).toContain("paid * 2");
      expect(s.writes.at(-1)).toMatchObject({ file: "parts.ts" });

      // Dropping the part that deals again leaves a board that cannot be dealt, and says so in the engine's words.
      await type(swap.replace("lines(), refill()", "lines()").replace("lines, refill, rules", "lines, rules"));
      await save();
      await expect(page.getByTestId("ws-invalid")).toContainText("no onFallback");
      // The page stands through every build: the editor that was typed in is the one still there.
      await expect(page.getByTestId("code-build")).toHaveAttribute("data-build", "refused");
      await expect(page.getByTestId("code-problem-list")).toContainText("no onFallback");
    });

    test("Board holds the board file with its preview: a project with none is offered the stock board written out, typed against the board SDK", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap");
      await settled(page);

      // Swap brings no board file: the stock board draws it, and Board says so, shows its parts and offers a file.
      await code(page, "board");
      await expect(page.getByTestId("code-no-board")).toContainText("stock board");
      await expect(page.getByTestId("board-parts")).toContainText("grid");
      await expect(page.getByTestId("board-parts")).toContainText("drag");
      await expect(page.getByTestId("board-scene")).toContainText("6 by 7 cells");
      await page.getByTestId("code-start-board").click();
      const editor = page.getByTestId("code-editor");
      await expect(editor.locator(".view-lines")).toContainText('board(document, [grid(), drag("swap")])');
      await expect(page.getByTestId("code-build")).toHaveAttribute("data-build", "built");
      await expect(page.getByTestId("code-problems")).toHaveAttribute("data-count", "0");
      await expect(page.getByTestId("ws-edit")).toHaveClass(/is-saved/);
      expect(s.copies.get("swap")!.files["board.ts"]).toContain("@openseas/board");
      const board = s.copies.get("swap")!.files["board.ts"]!;
      const type = async (text: string): Promise<void> => {
        await editor.locator(".view-lines").click();
        await page.keyboard.press("ControlOrMeta+A");
        await page.keyboard.insertText(text);
      };
      const save = (): Promise<void> => page.keyboard.press("ControlOrMeta+S");

      // The board file is checked against the board SDK's own types as it is typed.
      await type(board.replace('drag("swap")', "drag(5)"));
      await expect(page.getByTestId("code-problems")).toHaveAttribute("data-count", "1", { timeout: 15_000 });

      // A board may name no clock: saved, it is not built, the stock board draws the puzzle meanwhile, and the round plays on.
      await type(`${board}const now = Date.now();\n`);
      await expect(page.getByTestId("code-build")).toHaveAttribute("data-build", "unsaved");
      await save();
      await expect(page.getByTestId("code-build")).toHaveAttribute("data-build", "refused");
      await expect(page.getByTestId("code-problem-list")).toContainText("names Date");
      await expect(page.getByTestId("ws-project")).toHaveAttribute("data-state", "valid");
      await expect(page.getByTestId("ws-canvas")).toBeVisible();

      // Each file comes back as it was left, with what was typed and not saved.
      await type(`${board}// not saved yet\n`);
      await code(page, "parts");
      await expect(editor.locator(".view-lines")).toContainText("rules(document");
      await page.getByTestId("ws-panel-close").click();
      await code(page, "board");
      await expect(editor.locator(".view-lines")).toContainText("not saved yet");
      await expect(page.getByTestId("code-file")).toHaveAttribute("data-unsaved", "");

      // Put right and saved, it is built again, and written to the working copy.
      await type(board);
      await save();
      await expect(page.getByTestId("code-build")).toHaveAttribute("data-build", "built");
      await expect(page.getByTestId("code-problems")).toHaveAttribute("data-count", "0");
      await expect(page.getByTestId("board-parts")).toContainText("drag");
      expect(s.writes.at(-1)).toMatchObject({ file: "board.ts" });

      // The preview is put away and brought back.
      await page.getByTestId("code-preview-toggle").click();
      await expect(page.getByTestId("code-preview")).toHaveCount(0);
      await page.getByTestId("code-preview-toggle").click();
      await expect(page.getByTestId("code-preview")).toBeVisible();
    });

    test("the edge between the code and the board is dragged, and moved by the arrow keys", async ({ page }) => {
      await page.goto("/projects/swap");
      await settled(page);
      await code(page, "parts");
      const panel = page.getByTestId("ws-panel-code");
      const before = (await panel.boundingBox())!.width;
      const divider = page.getByTestId("code-divider");
      await divider.focus();
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowLeft");
      await expect.poll(async () => (await panel.boundingBox())!.width).toBeLessThan(before - 40);
      // The board keeps its room however far the edge is pushed.
      for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowRight");
      const stage = (await page.locator(".studio-stage").boundingBox())!.width;
      expect(stage).toBeGreaterThan(250);
    });

    test("is laid out as the older page is: the bar, the rail of modes, the panel, the board's device and its transport", async ({ page }) => {
      await page.goto("/projects/swap?seed=7");
      const first = await settled(page);
      await expect(page.getByTestId("ws-project")).toHaveClass(/studio/);
      await expect(page.getByTestId("ws-seed")).toHaveValue("7");
      // The menu on the project's name lists no project (ADR 0172): another is found by name, from the menu or by Ctrl K, and the bar's arrow leads home.
      await page.getByTestId("menu-project").click();
      await expect(page.getByTestId("ws-sheet").getByRole("link")).toHaveCount(1);
      await page.getByTestId("sheet-switch").click();
      await page.getByTestId("ws-switch-name").fill("cool");
      await expect(page.getByTestId("ws-goto-cooling")).toHaveAttribute("aria-current", "true");
      await expect(page.getByTestId("ws-switch").getByRole("link")).toHaveCount(2);
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("ws-switch")).toHaveCount(0);
      await page.keyboard.press("Control+k");
      await expect(page.getByTestId("ws-switch-name")).toBeFocused();
      await page.keyboard.press("Escape");
      // The transport deals a new round, and the same round again.
      await page.getByTestId("ws-new-round").click();
      await expect(page.getByTestId("ws-seed")).toHaveValue("8");
      const next = await settled(page);
      expect(next.view).not.toBe(first.view);
      await page.getByTestId("ws-restart").click();
      expect((await settled(page)).view).toBe(next.view);
      // A whole number steps by one, and stops at its bounds.
      await chapter(page, "round");
      await page.getByTestId("less-moves").click();
      await expect(page.getByTestId("ws-moves")).toHaveText("19");
      await page.getByTestId("ws-back").click();
      await expect(page.getByTestId("ws-projects")).toBeVisible();
    });

    test("the transport holds a round on a clock under a veil, steps it on a tick and runs it at a speed, by button and by key (ADR 0138)", async ({ page }) => {
      await page.goto("/projects/gunnery");
      const bar = page.getByTestId("ws-transport");
      const time = async (): Promise<number> => Number(await page.getByTestId("ws-time").textContent());
      await expect(bar).toHaveAttribute("data-paused", "0");
      await expect(page.getByTestId("ws-step")).toBeDisabled();
      // Held: the board is under a veil that takes every press, and the clock stands still.
      await page.getByTestId("ws-play").click();
      await expect(bar).toHaveAttribute("data-paused", "1");
      await expect(page.getByTestId("ws-held")).toBeVisible();
      const held = await time();
      await page.waitForTimeout(1500);
      expect(await time()).toBe(held);
      // A step moves the held clock on a tick, and no further.
      for (let i = 0; i < 12; i++) await page.getByTestId("ws-step").click();
      await expect.poll(time).toBeLessThan(held);
      const stepped = await time();
      await page.waitForTimeout(1200);
      expect(await time()).toBe(stepped);
      // The veil lets the round go on; Alt P holds it again, and the speed sticks.
      await page.getByTestId("ws-held").click();
      await expect(bar).toHaveAttribute("data-paused", "0");
      await page.getByTestId("ws-speed-2").click();
      await expect(page.getByTestId("ws-speed-2")).toHaveAttribute("aria-checked", "true");
      await expect.poll(time, { timeout: 10_000 }).toBeLessThan(stepped);
      await page.keyboard.press("Alt+KeyP");
      await expect(bar).toHaveAttribute("data-paused", "1");
      // A new round starts running, at the speed the last one had.
      await page.keyboard.press("Alt+KeyN");
      await expect(page.getByTestId("ws-seed")).toHaveValue("2");
      await expect(bar).toHaveAttribute("data-paused", "0");
      await expect(page.getByTestId("ws-speed-2")).toHaveAttribute("aria-checked", "true");
      // A round that waits on its moves has no clock to hold.
      await page.goto("/projects/swap");
      await settled(page);
      await expect(page.getByTestId("ws-new-round")).toBeVisible();
      await expect(page.getByTestId("ws-play")).toHaveCount(0);
      await expect(page.getByTestId("ws-speed-1")).toHaveCount(0);
    });

    test("keeps each round as a take: scrubbed back move by move, the board locked, branched, and played back at a gap (ADR 0147)", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/projects/reactor?seed=3");
      const canvas = page.getByTestId("ws-canvas");
      const line = page.getByTestId("ws-timeline");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      await expect(line).toHaveAttribute("data-take", /\d+/);
      const first = Number(await line.getAttribute("data-take"));
      // Each move played at the end extends the take, a cell a move.
      await canvas.focus();
      for (let i = 0; i < 8 && Number(await line.getAttribute("data-end")) < 3; i++)
        for (const key of ["ArrowDown", "ArrowLeft", "ArrowUp", "ArrowRight"]) {
          await page.keyboard.press(key);
          await expect(canvas).toHaveAttribute("data-busy", "0");
        }
      const end = Number(await line.getAttribute("data-end"));
      expect(end).toBeGreaterThanOrEqual(3);
      await expect(line).toHaveAttribute("data-reviewing", "0");
      const atEnd = await settled(page);
      // A move back: the board is drawn as that move left it, and takes no touch.
      await page.getByTestId("tl-prev").click();
      await expect(line).toHaveAttribute("data-head", String(end - 1));
      await expect(line).toHaveAttribute("data-reviewing", "1");
      await expect(page.getByTestId("ws-says")).toContainText("Branch");
      // The timeline's label says the take is reviewed (ADR 0155), and nothing under the board moves it (ADR 0152).
      await expect(page.getByTestId("tl-where")).toContainText("Reviewing");
      // The board says itself that it is locked: a badge on its edge, over a ring that is hard to miss.
      await expect(page.getByTestId("ws-locked")).toContainText("board locked");
      await expect(page.getByTestId("ws-hint")).toHaveCount(0);
      const back = await settled(page);
      await canvas.focus();
      for (const key of ["ArrowDown", "ArrowLeft", "ArrowUp", "ArrowRight"]) await page.keyboard.press(key);
      await expect(line).toHaveAttribute("data-end", String(end));
      expect((await settled(page)).board).toBe(back.board);
      // To the deal and on again by the keys of the track, and to the end, where the board is the one played.
      await page.getByTestId("tl-start").click();
      await expect(line).toHaveAttribute("data-head", "0");
      await expect(page.getByTestId("ws-score")).toHaveText("0");
      await page.getByTestId("tl-track").press("ArrowRight");
      await expect(line).toHaveAttribute("data-head", "1");
      // A press on a cell sets the playhead on that move, however little of the track the cells fill.
      await page.getByTestId("tl-cell").nth(end - 1).click();
      await expect(line).toHaveAttribute("data-head", String(end - 1));
      await page.getByTestId("tl-end").click();
      await expect(line).toHaveAttribute("data-reviewing", "0");
      expect((await settled(page)).board).toBe(atEnd.board);
      // Branch: a new take at the playhead, sharing what came before it, played on from there.
      await page.getByTestId("tl-prev").click();
      await page.getByTestId("tl-prev").click();
      await page.getByTestId("tl-branch").click();
      await expect(line).toHaveAttribute("data-take", String(first + 1));
      await expect(line).toHaveAttribute("data-reviewing", "0");
      await expect(line).toHaveAttribute("data-end", String(end - 2));
      await expect(page.getByTestId("tl-row")).toHaveCount(2);
      // The take branched from is kept as it was, a track over the branch, and opened again on its seed.
      await page.locator(`[data-testid=tl-row][data-take="${first}"] .tl-n`).click();
      await expect(line).toHaveAttribute("data-take", String(first));
      await expect(line).toHaveAttribute("data-end", String(end));
      await expect(page.getByTestId("ws-seed")).toHaveValue("3");
      // Played back from its deal at the bench's gap, it comes to its end and can be played on.
      await page.getByTestId("ws-gap").selectOption("500");
      await page.getByTestId("tl-play").click();
      await expect(line).toHaveAttribute("data-playing", "1");
      await expect(line).toHaveAttribute("data-head", "1", { timeout: 3_000 });
      await expect(line).toHaveAttribute("data-reviewing", "0", { timeout: 10_000 });
      expect((await settled(page)).board).toBe(atEnd.board);
    });

    test("stands a pin on its move, runs the snippet from one pinned move to the next, and keeps it while the playhead rests on its last move (ADR 0167)", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/projects/reactor?seed=3");
      const canvas = page.getByTestId("ws-canvas");
      const line = page.getByTestId("ws-timeline");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      await canvas.focus();
      for (let i = 0; i < 8 && Number(await line.getAttribute("data-end")) < 5; i++)
        for (const key of ["ArrowDown", "ArrowLeft", "ArrowUp", "ArrowRight"]) {
          await page.keyboard.press(key);
          await expect(canvas).toHaveAttribute("data-busy", "0");
        }
      expect(Number(await line.getAttribute("data-end"))).toBeGreaterThanOrEqual(5);
      const cell = (i: number) => page.locator(`[data-testid=tl-cell][data-i="${i}"]`);
      const box = async (of: ReturnType<typeof cell>) => (await of.boundingBox())!;
      // A pin is drawn inside its move's cell, over its middle, not on the line between two moves.
      await cell(1).click();
      await page.getByTestId("tl-pin-here").click();
      await expect(cell(1).getByTestId("tl-pin")).toHaveCount(1);
      const on = await box(cell(1));
      const pin = await box(cell(1).getByTestId("tl-pin"));
      expect(Math.abs(pin.x + pin.width / 2 - (on.x + on.width / 2))).toBeLessThan(2);
      // A second pin ends the snippet the first starts: it runs under both pinned moves and what is between them.
      await cell(3).click();
      await page.getByTestId("tl-pin-here").click();
      await page.getByTestId("tl-loop").click();
      const spans = async (from: number, to: number) => {
        const snip = await box(page.getByTestId("tl-snip"));
        const a = await box(cell(from));
        const b = await box(cell(to));
        expect(Math.abs(snip.x - a.x)).toBeLessThan(2);
        expect(Math.abs(snip.x + snip.width - (b.x + b.width))).toBeLessThan(2);
      };
      await expect(line).toHaveAttribute("data-head", "3");
      await spans(1, 3);
      // Played from its last move it starts again on the first pinned move, and paused it is still that snippet.
      await page.getByTestId("ws-gap").selectOption("500");
      await page.getByTestId("tl-play").click();
      await expect(line).toHaveAttribute("data-head", "1", { timeout: 4_000 });
      await expect(line).toHaveAttribute("data-head", "3", { timeout: 4_000 });
      await page.getByTestId("tl-play").click();
      await spans(1, 3);
      // Stepped onto its last move it is kept, and the next snippet is the playhead's only once it has left this one.
      await cell(2).click();
      await page.getByTestId("tl-next").click();
      await expect(line).toHaveAttribute("data-head", "3");
      await spans(1, 3);
      await cell(4).click();
      await spans(3, Number(await line.getAttribute("data-end")));
    });

    test("stacks its takes as tracks: pinned, a snippet repeated, a press on any track, and a take marked where it diverges until accepted (ADR 0147, ADR 0148)", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/projects/reactor?seed=3");
      const canvas = page.getByTestId("ws-canvas");
      const line = page.getByTestId("ws-timeline");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      await expect(line).toHaveAttribute("data-take", /\d+/);
      const first = Number(await line.getAttribute("data-take"));
      const row = (n: number) => page.locator(`[data-testid=tl-row][data-take="${n}"]`);
      await canvas.focus();
      for (let i = 0; i < 8 && Number(await line.getAttribute("data-end")) < 4; i++)
        for (const key of ["ArrowDown", "ArrowLeft", "ArrowUp", "ArrowRight"]) {
          await page.keyboard.press(key);
          await expect(canvas).toHaveAttribute("data-busy", "0");
        }
      const end = Number(await line.getAttribute("data-end"));
      expect(end).toBeGreaterThanOrEqual(4);
      // The readouts follow the playhead: the move under it beside the board, and the deal at the start.
      await expect(page.getByTestId("ws-bench-paid").locator("[data-index]")).toHaveAttribute("data-index", String(end - 1));
      await page.getByTestId("tl-start").click();
      await expect(page.getByTestId("ws-bench-line")).toHaveCount(0);
      await expect(page.getByTestId("ws-bench-score")).toHaveText("0");
      // With no pin there is no snippet to repeat. A pin marks the playhead, and the pins around it make the snippet.
      await expect(page.getByTestId("tl-loop")).toBeDisabled();
      await page.getByTestId("tl-cell").nth(end - 2).click();
      await expect(line).toHaveAttribute("data-head", String(end - 2));
      await page.getByTestId("tl-pin-here").click();
      await expect(row(first)).toHaveAttribute("data-pins", "1");
      await expect(page.getByTestId("tl-pin")).toHaveCount(1);
      await page.getByTestId("tl-loop").click();
      await expect(line).toHaveAttribute("data-loop", "1");
      await expect(page.getByTestId("tl-snip")).toBeVisible();
      // Played, the snippet runs to the take's end and starts again at the pin: the board stays reviewed.
      await page.getByTestId("ws-gap").selectOption("500");
      await page.getByTestId("tl-play").click();
      await expect(line).toHaveAttribute("data-head", String(end), { timeout: 4_000 });
      await expect(line).toHaveAttribute("data-head", String(end - 2), { timeout: 4_000 });
      await expect(line).toHaveAttribute("data-playing", "1");
      await expect(line).toHaveAttribute("data-reviewing", "1");
      await page.getByTestId("tl-play").click();
      await page.getByTestId("tl-loop").click();
      // A branch is a track under the take it left, and a press on a move of the other track opens that take there.
      await page.getByTestId("tl-cell").nth(2).click();
      await page.getByTestId("tl-branch").click();
      await expect(page.getByTestId("tl-row")).toHaveCount(2);
      await expect(row(first + 1)).toHaveAttribute("data-on", "1");
      await row(first).locator('[data-i="1"]').click();
      await expect(line).toHaveAttribute("data-take", String(first));
      await expect(line).toHaveAttribute("data-head", "1");
      // A record of another board: the take diverges there, marked on its track, until Accept makes now its record.
      // A record of another score alone still holds, and says so by a dot at the track's end.
      await page.evaluate((n) => {
        const key = "openseas.studio.takes.reactor";
        const takes = JSON.parse(window.localStorage.getItem(key)!) as { n: number; records: { score: number; board: string }[] }[];
        const take = takes.find((t) => t.n === n)!;
        take.records = take.records.map((r, i) => (i >= 2 ? { ...r, board: `${r.board}x` } : { ...r, score: r.score + 5 }));
        window.localStorage.setItem(key, JSON.stringify(takes.filter((t) => t.n === n)));
      }, first);
      await page.goto("/projects/reactor?seed=3");
      await expect(row(first)).toHaveAttribute("data-state", "diverges");
      await expect(row(first).getByTestId("tl-diverged")).toHaveCount(1);
      await expect(page.getByTestId("tl-accept")).toHaveCount(0);
      await row(first).locator(".tl-n").click();
      await expect(line).toHaveAttribute("data-take", String(first));
      await page.getByTestId("tl-accept").click();
      await expect(row(first)).toHaveAttribute("data-state", "holds");
      await expect(page.getByTestId("tl-accept")).toHaveCount(0);
      // A take can be discarded from its track.
      const rows = await page.getByTestId("tl-row").count();
      await row(first).hover();
      await row(first).getByTestId("tl-discard").click();
      await expect(page.getByTestId("tl-row")).toHaveCount(rows > 1 ? rows - 1 : 1);
      await expect(row(first)).toHaveCount(0);
    });

    test("a pin is named and saved as a scenario from its card, found again in the menu and opened as a take (ADR 0149)", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/projects/reactor?seed=3");
      const canvas = page.getByTestId("ws-canvas");
      const line = page.getByTestId("ws-timeline");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      await expect(line).toHaveAttribute("data-take", /\d+/);
      const first = Number(await line.getAttribute("data-take"));
      await canvas.focus();
      for (let i = 0; i < 8 && Number(await line.getAttribute("data-end")) < 4; i++)
        for (const key of ["ArrowDown", "ArrowLeft", "ArrowUp", "ArrowRight"]) {
          await page.keyboard.press(key);
          await expect(canvas).toHaveAttribute("data-busy", "0");
        }
      // No scenario yet: the menu is not there. A pin pressed opens its card.
      await expect(page.getByTestId("menu-scenarios")).toHaveCount(0);
      await page.getByTestId("tl-cell").nth(2).click();
      await page.getByTestId("tl-pin-here").click();
      await expect(page.getByTestId("tl-card")).toHaveCount(0);
      const before = await page.getByTestId("ws-timeline").boundingBox();
      await page.getByTestId("tl-pin").click();
      await expect(page.getByTestId("tl-card")).toBeVisible();
      // The card floats at its pin: the timeline under it does not move.
      expect(await page.getByTestId("ws-timeline").boundingBox()).toEqual(before);
      // A pin with no name cannot be saved. Named, it is saved into the project's files, which is an edit.
      await expect(page.getByTestId("tl-card-save")).toBeDisabled();
      await page.getByTestId("tl-card-name").fill("two moves in");
      await page.getByTestId("tl-card-save").click();
      await expect(page.getByTestId("tl-card")).toHaveCount(0);
      await expect(page.getByTestId("ws-project")).not.toHaveAttribute("data-edit", "merged");
      // It is listed in the menu with how it stands, and opened it is a take of its own, named for it, at its end.
      await page.getByTestId("menu-scenarios").click();
      const listed = page.getByTestId("tl-scenario");
      await expect(listed).toHaveCount(1);
      await expect(listed).toHaveAttribute("data-state", "holds");
      await expect(listed).toContainText("two moves in");
      await listed.locator(".tl-scenario").click();
      await expect(line).toHaveAttribute("data-take", String(first + 1));
      await expect(line).toHaveAttribute("data-end", "2");
      await expect(line).toHaveAttribute("data-reviewing", "0");
      await expect(page.locator(`[data-testid=tl-row][data-take="${first + 1}"]`)).toContainText("two moves in");
      // Saving under its name again asks before it replaces, and the pin's card removes the pin.
      await page.locator(`[data-testid=tl-row][data-take="${first}"]`).getByTestId("tl-pin").click();
      await page.getByTestId("tl-card-save").click();
      await expect(page.getByTestId("tl-card-save")).toHaveAttribute("aria-label", "Replace the scenario");
      await page.getByTestId("tl-card-remove").click();
      await expect(page.locator(`[data-testid=tl-row][data-take="${first}"]`)).toHaveAttribute("data-pins", "0");
      // Removed from the menu, it is gone from the project, and the menu with it.
      await page.getByTestId("menu-scenarios").click();
      await page.getByTestId("tl-scenario-remove").click();
      await expect(page.getByTestId("menu-scenarios")).toHaveCount(0);
    });

    test("Measure stands in the board's place: three bots over the seeds, tier starts set from the run, a change marks it, and a round opens as a take (ADR 0153)", async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/projects/reactor?seed=3");
      const canvas = page.getByTestId("ws-canvas");
      const line = page.getByTestId("ws-timeline");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      // The switch over the board: Measure takes the board's place and the transport's, and the timeline stays.
      await expect(page.getByTestId("ws-faces")).toHaveAttribute("data-face", "board");
      await page.getByTestId("ws-face-measure").click();
      const measure = page.getByTestId("ws-measure");
      await expect(measure).toBeVisible();
      await expect(canvas).toBeHidden();
      // The timeline stands under every face, and the round's transport in its bar (ADR 0152).
      await expect(line).toBeVisible();
      await expect(line.getByTestId("ws-transport")).toHaveCount(1);
      // Nothing is played until it is asked for.
      await expect(page.getByTestId("ms-empty")).toBeVisible();
      await expect(page.getByTestId("ms-seeds")).toHaveValue("12");
      await page.getByTestId("ms-run").click();
      await expect(measure).toHaveAttribute("data-rounds", "36", { timeout: 60_000 });
      await expect(measure).toHaveAttribute("data-running", "0");
      await expect(page.getByTestId("ms-row")).toHaveCount(3);
      await expect(page.getByTestId("ms-round")).toHaveCount(36);
      const rollout = Number(await page.getByTestId("ms-mean-rollout").getAttribute("data-mean"));
      expect(rollout).toBeGreaterThan(Number(await page.getByTestId("ms-mean-careless").getAttribute("data-mean")));
      // The table of seeds reads the same run, a row a seed.
      await page.getByTestId("ms-table-toggle").click();
      await expect(page.getByTestId("ms-cell")).toHaveCount(36);
      // The table scrolls in itself, so the strip stays in sight with every seed open (ADR 0154).
      await expect(page.getByTestId("ms-strip")).toBeInViewport({ ratio: 1 });
      // A seed picked is lit on the strip, and let go by a second press.
      await page.getByTestId("ms-seed").first().click();
      await expect(page.getByTestId("ms-picked")).toHaveCount(1);
      await expect(page.locator(".ms-round.is-picked")).toHaveCount(3);
      await page.getByTestId("ms-seed").first().click();
      await expect(page.getByTestId("ms-picked")).toHaveCount(0);
      // Only the seeds out of order, where asked: as many rows as the switch counts.
      const odd = Number(((await page.getByTestId("ms-odd").textContent()) ?? "").replace(/\D/g, ""));
      if (odd > 0) {
        await page.getByTestId("ms-odd").click();
        await expect(page.getByTestId("ms-seed-row")).toHaveCount(odd);
        await page.getByTestId("ms-all").click();
      }
      await expect(page.getByTestId("ms-seed-row")).toHaveCount(12);
      // Its tier starts are not this run's: one press sets them by the rule, which is an edit and leaves the run current.
      await expect(page.getByTestId("ms-set-starts")).toHaveAttribute("data-owed", "differs");
      await page.getByTestId("ms-set-starts").click();
      await expect(page.getByTestId("ms-starts-match")).toBeVisible();
      await expect(page.getByTestId("ws-edit")).toHaveClass(/is-here/);
      await expect(measure).toHaveAttribute("data-stale", "0");
      await chapter(page, "judgement");
      await expect(page.getByTestId("tier-masterful")).toHaveValue(String(rollout > 200 ? Math.round(rollout / 10) * 10 : rollout));
      // A change to a number marks the run out of date and plays nothing; run again and the run before stands hollow behind.
      await chapter(page, "scoring");
      await page.getByTestId("input-dischargePoints").fill("150");
      await expect(page.getByTestId("ms-stale")).toBeVisible();
      await expect(measure).toHaveAttribute("data-running", "0");
      await page.getByTestId("ms-run").click();
      await expect(measure).toHaveAttribute("data-stale", "0");
      await expect(measure).toHaveAttribute("data-running", "0", { timeout: 60_000 });
      await expect(measure.locator(".ms-was")).toHaveCount(36);
      // A round pressed is a take on the timeline, named for its bot and seed, and the board is back.
      const dot = page.locator('[data-testid=ms-round][data-bot="rollout"][data-seed="starts-2"]');
      const score = await dot.getAttribute("data-score");
      await dot.click();
      await expect(page.getByTestId("ws-faces")).toHaveAttribute("data-face", "board");
      await expect(canvas).toBeVisible();
      await expect(page.getByTestId("ws-score")).toHaveText(score!);
      await expect(page.getByTestId("ws-seed")).toHaveValue("starts-2");
      await expect(page.locator("[data-testid=tl-row][data-on='1']")).toContainText("Rollout 2");
      await expect(page.locator("[data-testid=tl-row][data-on='1']")).toHaveAttribute("data-state", "holds");
    });

    test("Play is apart: a fresh round or on from the playhead, the board alone, and back to the bench with the take kept (ADR 0146, ADR 0149)", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/projects/reactor?seed=3");
      const project = page.getByTestId("ws-project");
      const canvas = page.getByTestId("ws-canvas");
      const line = page.getByTestId("ws-timeline");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      await expect(line).toHaveAttribute("data-take", /\d+/);
      const first = Number(await line.getAttribute("data-take"));
      // The bench has no entry on the rail (ADR 0156); Play is the pair in the top bar.
      await expect(page.getByTestId("ws-tab-play")).toHaveCount(0);
      await expect(page.getByTestId("ws-play-here")).toHaveText("From the deal");
      await canvas.focus();
      for (let i = 0; i < 8 && Number(await line.getAttribute("data-end")) < 3; i++)
        for (const key of ["ArrowDown", "ArrowLeft", "ArrowUp", "ArrowRight"]) {
          await page.keyboard.press(key);
          await expect(canvas).toHaveAttribute("data-busy", "0");
        }
      const end = Number(await line.getAttribute("data-end"));
      // From the middle of a take it branches at the playhead, and everything but the board is gone.
      await page.getByTestId("tl-cell").nth(1).click();
      await expect(page.getByTestId("ws-play-here")).toHaveText("From move 1");
      await page.getByTestId("ws-play-here").click();
      await expect(project).toHaveAttribute("data-playing", "1");
      await expect(line).toHaveAttribute("data-take", String(first + 1));
      await expect(line).toBeHidden();
      await expect(page.getByTestId("ws-transport")).toBeHidden();
      await expect(page.locator(".studio-rail")).toBeHidden();
      await expect(canvas).toBeVisible();
      await expect(canvas).toHaveAttribute("data-busy", "0");
      // It takes moves there, and Escape goes back to the bench, where what was played is a take.
      await expect(line).toHaveAttribute("data-take", String(first + 1));
      await canvas.focus();
      for (let i = 0; i < 8 && Number(await line.getAttribute("data-end")) < 2; i++)
        for (const key of ["ArrowDown", "ArrowLeft", "ArrowUp", "ArrowRight"]) {
          await page.keyboard.press(key);
          await expect(canvas).toHaveAttribute("data-busy", "0");
        }
      await page.keyboard.press("Escape");
      await expect(project).toHaveAttribute("data-playing", "0");
      await expect(line).toBeVisible();
      await expect(page.getByTestId("tl-row")).toHaveCount(2);
      // It is left to where it was entered: that take on the board, the playhead on that move, and what was played a branch under it.
      await expect(line).toHaveAttribute("data-take", String(first));
      await expect(line).toHaveAttribute("data-head", "1");
      await expect(line).toHaveAttribute("data-reviewing", "1");
      await expect(page.locator(`[data-testid=tl-row][data-take="${first}"]`)).toHaveAttribute("data-on", "1");
      await expect(page.locator(`[data-testid=tl-row][data-take="${first + 1}"] [data-testid=tl-cell-off]`).first()).toBeVisible();
      // A fresh round is a new take on the same seed, and the button there leaves Play.
      await page.getByTestId("ws-play-fresh").click();
      await expect(project).toHaveAttribute("data-playing", "1");
      await expect(line).toHaveAttribute("data-take", String(first + 2));
      await expect(line).toHaveAttribute("data-end", "0");
      await page.getByTestId("ws-play-leave").click();
      await expect(project).toHaveAttribute("data-playing", "0");
      await expect(page.getByTestId("ws-seed")).toHaveValue("3");
      // At a take's end the second button plays on and extends that take: it branches nothing.
      await page.locator(`[data-testid=tl-row][data-take="${first}"] .tl-n`).click();
      await expect(line).toHaveAttribute("data-end", String(end));
      const rows = await page.getByTestId("tl-row").count();
      await page.getByTestId("ws-play-here").click();
      await expect(project).toHaveAttribute("data-playing", "1");
      await expect(line).toHaveAttribute("data-take", String(first));
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("tl-row")).toHaveCount(rows);
    });

    test("a ticking take is measured in its own time: scrubbed, played back, and held at its end for its clock (ADR 0147)", async ({ page }) => {
      await page.goto("/projects/gunnery");
      const line = page.getByTestId("ws-timeline");
      const bar = page.getByTestId("ws-transport");
      await expect(line).toHaveAttribute("data-unit", "time");
      await expect.poll(async () => Number(await line.getAttribute("data-end"))).toBeGreaterThan(1500);
      // Pressed halfway along, the board is shown there and its clock stands.
      const box = (await page.getByTestId("tl-track").boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(line).toHaveAttribute("data-reviewing", "1");
      await expect(page.getByTestId("ws-play")).toBeDisabled();
      await expect(page.getByTestId("ws-held")).toHaveCount(0);
      const head = Number(await line.getAttribute("data-head"));
      const end = Number(await line.getAttribute("data-end"));
      await page.waitForTimeout(600);
      await expect(line).toHaveAttribute("data-head", String(head));
      // Played back, it runs on to where it was left, and waits there held.
      await page.getByTestId("tl-play").click();
      await expect.poll(async () => Number(await line.getAttribute("data-head"))).toBeGreaterThan(head);
      await expect(line).toHaveAttribute("data-reviewing", "0", { timeout: 10_000 });
      await expect(bar).toHaveAttribute("data-paused", "1");
      expect(Number(await line.getAttribute("data-head"))).toBe(end);
      await page.getByTestId("ws-held").click();
      await expect(bar).toHaveAttribute("data-paused", "0");
      await expect.poll(async () => Number(await line.getAttribute("data-head"))).toBeGreaterThan(end);
    });

    test("Play is the board alone: no panel, the stage and the seed on the transport, and what the round paid beside it (ADR 0141)", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/projects/reactor");
      const project = page.getByTestId("ws-project");
      const canvas = page.getByTestId("ws-canvas");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      await expect(project).toHaveAttribute("data-chapter", "");
      await expect(page.locator(".studio-panel")).toHaveCount(0);
      // The board stands in the middle of what the rail leaves.
      const stage = (await page.locator(".studio-stage").boundingBox())!;
      const box = (await canvas.boundingBox())!;
      expect(Math.abs(box.x + box.width / 2 - (stage.x + stage.width / 2))).toBeLessThan(2);
      // A ladder of one stage has no stage to pick.
      await expect(page.getByTestId("ws-stage")).toHaveCount(0);
      // The seed is on the transport: entered, it deals that round and gives the focus back.
      const seed = page.getByTestId("ws-transport").getByTestId("ws-seed");
      await seed.fill("9");
      await seed.press("Enter");
      await expect(seed).not.toBeFocused();
      await page.getByTestId("ws-new-round").click();
      await expect(seed).toHaveValue("10");
      // What the round paid is read beside the board, a line each time the score moves, and takes no press.
      await expect(page.getByTestId("ws-bench-line")).toHaveCount(0);
      await expect(canvas).toHaveAttribute("data-busy", "0");
      await canvas.focus();
      for (let i = 0; i < 6 && Number(await page.getByTestId("ws-score").textContent()) === 0; i++)
        for (const key of ["ArrowDown", "ArrowLeft", "ArrowUp", "ArrowRight"]) {
          await page.keyboard.press(key);
          await expect(canvas).toHaveAttribute("data-busy", "0");
        }
      await expect(page.getByTestId("ws-bench-line").first()).toContainText("+");
      await expect(canvas).toBeFocused();
      await expect(page.getByTestId("ws-bench-paid")).toHaveCSS("pointer-events", "none");
      // With a chapter open the panel is back, the bench is gone, and the transport keeps the seed.
      await chapter(page, "board");
      await expect(page.getByTestId("ws-panel-board")).toBeVisible();
      await expect(page.getByTestId("ws-bench-paid")).toHaveCount(0);
      await expect(page.getByTestId("ws-seed")).toHaveValue("10");

      // A ladder of several stages is picked from on the transport, and picking hands the focus back.
      await page.goto("/projects/salvage");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      const pick = page.getByTestId("ws-stage");
      const full = await pick.inputValue();
      const first = await pick.locator("option").first().getAttribute("value");
      expect(first).not.toBe(full);
      await pick.selectOption(first!);
      await expect(pick).toHaveValue(first!);
      await expect(pick).not.toBeFocused();
      await expect(canvas).toHaveAttribute("data-busy", "0");
    });

    test("a layer's link to its part lands on the line the part's definition begins on, a picker's list stays inside its panel, and Skin's pinned preview stands outside what scrolls (ADR 0169)", async ({ page }) => {
      await page.goto("/projects/salvage?chapter=judgement");
      await settled(page);
      await page.getByTestId("layer-chip-paths").click();
      await page.getByTestId("layer-part-paths").click();
      await expect(page.getByTestId("ws-code")).toHaveAttribute("data-file", "parts.ts");
      // The first line that says "paths" is a helper above it: the link lands on `const paths = part`.
      await expect(page.locator(".ws-code-at")).toContainText("Ln 45,", { timeout: 20_000 });
      // A picker's list opens inside the panel: neither the panel nor the page scrolls sideways.
      await page.goto("/projects/cooling?chapter=deal");
      await settled(page);
      if (await page.getByTestId("ws-project").evaluate((el) => el.classList.contains("is-wide"))) await page.getByTestId("ws-panel-wide").click();
      const pick = page.locator(".ch-pick > button").first();
      await pick.click();
      const list = page.locator(".ch-listbox");
      await expect(list).toBeVisible();
      expect(await list.evaluate((el) => { const body = el.closest(".panel-body")!; return el.getBoundingClientRect().right <= body.getBoundingClientRect().right && body.scrollWidth <= body.clientWidth; })).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.keyboard.press("Escape");
      // As a sidebar, Motion's strip is no part of what scrolls: the panel's body does not scroll, the list under the strip does.
      await page.goto("/projects/salvage?chapter=skin&part=motion");
      await settled(page);
      if (await page.getByTestId("ws-project").evaluate((el) => el.classList.contains("is-wide"))) await page.getByTestId("ws-panel-wide").click();
      const stage = page.locator(".mo-stage");
      const top = (await stage.boundingBox())!.y;
      expect(await page.locator(".mo-scroll").evaluate((el) => { el.scrollTop = 300; return el.scrollTop > 0 && !el.contains(document.querySelector(".mo-stage")) && getComputedStyle(el.closest(".panel-body")!).overflowY === "hidden"; })).toBe(true);
      expect((await stage.boundingBox())!.y).toBe(top);
    });

    test("the rail is seven chapters and the files: each opens as a sidebar and widens over the middle, the open one's entry closes it, and an older link opens the chapter that took its mode in (ADR 0156)", async ({ page }) => {
      await page.goto("/projects/swap");
      await settled(page);
      const project = page.getByTestId("ws-project");
      // The bench alone: no chapter is open, and the rail has no entry for it.
      await expect(project).toHaveAttribute("data-chapter", "");
      await expect(page.locator(".studio-panel")).toHaveCount(0);
      await expect(page.locator("[data-testid^=ws-tab-]:not([data-testid^=ws-tab-dot-])")).toHaveCount(8);
      // A chapter opens as a sidebar, never wider than this, and the round on the board carries on.
      const beside = 384;
      const round = (await shown(page)).board;
      for (const c of ["round", "board", "deal", "scoring", "judgement", "skin"] as const) {
        await chapter(page, c);
        await expect(project).toHaveAttribute("data-chapter", c);
        await expect(page.getByTestId(`ws-tab-${c}`)).toHaveAttribute("aria-pressed", "true");
        await expect(project).toHaveAttribute("data-wide", "0");
        await expect.poll(async () => (await page.getByTestId(`ws-panel-${c}`).boundingBox())!.width).toBeLessThan(beside + 2);
      }
      expect((await shown(page)).board).toBe(round);
      // Widened by its button it lies over the middle, and stays so from chapter to chapter.
      await chapter(page, "round");
      await page.getByTestId("ws-panel-wide").click();
      await expect(project).toHaveAttribute("data-wide", "1");
      await expect.poll(async () => (await page.getByTestId("ws-panel-round").boundingBox())!.width).toBeGreaterThan(beside + 60);
      await chapter(page, "scoring");
      await expect(project).toHaveAttribute("data-wide", "1");
      // The board is where it is beside the code: the rail is turned without it moving.
      const canvas = page.getByTestId("ws-canvas");
      // Once it has flown to its place beside the panel (ADR 0138).
      await page.waitForTimeout(700);
      const wide = (await canvas.boundingBox())!;
      await code(page, "parts");
      await expect(async () => {
        const coded = (await canvas.boundingBox())!;
        expect(Math.abs(coded.x - wide.x)).toBeLessThan(2);
        expect(Math.abs(coded.width - wide.width)).toBeLessThan(2);
      }).toPass({ timeout: 3000 });
      // Code has no button to widen: its editor is always over the middle.
      await expect(page.getByTestId("ws-panel-wide")).toHaveCount(0);
      // Narrowed by key, it stays narrow in every chapter.
      await chapter(page, "round");
      await page.keyboard.press("Alt+Backslash");
      await expect(project).toHaveAttribute("data-wide", "0");
      await skin(page, "words");
      await expect(project).toHaveAttribute("data-wide", "0");
      // Skin's parts are a switch at its head, and Code's files.
      await skin(page, "sounds");
      await expect(page.getByTestId("ws-part-sounds")).toHaveAttribute("aria-selected", "true");
      await code(page, "board");
      await expect(page.getByTestId("ws-file-board")).toHaveAttribute("aria-selected", "true");
      // The open chapter's entry closes it, and so does the panel's own button: the bench alone again.
      await page.getByTestId("ws-tab-code").click();
      await expect(project).toHaveAttribute("data-chapter", "");
      await chapter(page, "deal");
      await page.getByTestId("ws-panel-close").click();
      await expect(project).toHaveAttribute("data-chapter", "");
      await expect(page.getByTestId("ws-bench-paid")).toBeVisible();
      // An address opens on its chapter, and an older link on the chapter that took its mode in.
      await page.goto("/projects/swap?chapter=deal");
      await expect(page.getByTestId("ws-panel-deal")).toBeVisible();
      await page.goto("/projects/swap?mode=tuning");
      await expect(page.getByTestId("ws-panel-deal")).toBeVisible();
      await page.goto("/projects/swap?mode=text");
      await expect(page.getByTestId("ws-panel-skin")).toBeVisible();
      await expect(project).toHaveAttribute("data-part", "words");
      await page.goto("/projects/swap?mode=rules");
      await expect(project).toHaveAttribute("data-part", "parts.ts");
    });

    test("a chapter draws what the document declares: a fixed choice by its glyph, a list with nothing in it still drawn, and each declaration in its place (ADR 0156)", async ({ page }) => {
      await page.goto("/projects/swap?chapter=round");
      await settled(page);
      // Round: its tempo, how it ends, its moves and its events; controls are a key the shape keeps empty.
      await expect(page.getByTestId("tempo-kind")).toHaveAttribute("data-value", "still");
      await expect(page.getByTestId("ending-moves").getByTestId("setting-moves")).toBeVisible();
      await expect(page.getByTestId("move-swap")).toBeVisible();
      await expect(page.getByTestId("event-clear")).toBeVisible();
      await expect(page.getByTestId("sec-controls")).toHaveClass(/is-none/);
      await expect(page.getByTestId("sec-controls")).toContainText("Nothing declared");
      // Deal: a draw's three choices are glyphs, each named to a reader. They are changed there since ADR 0159.
      await chapter(page, "deal");
      const by = page.getByTestId("by-fill");
      await expect(by.locator("svg")).toHaveCount(4);
      const held = await by.getAttribute("data-value");
      await expect(by.getByRole("radio", { checked: true })).toHaveAttribute("aria-label", held!);
      await expect(page.getByTestId("ws-edit")).toHaveClass(/is-merged/);
      // Board: a schematic of its shape, by the numbers that size it.
      await chapter(page, "board");
      await expect(page.getByTestId("board-schematic")).toHaveAttribute("data-cells", /^\d+x\d+$/);
      await expect(page.getByTestId("board-shape")).toHaveAttribute("data-value", "grid");
      await expect(page.getByTestId("sec-zones")).toHaveClass(/is-none/);
      // Scoring: how a payout grows is still chosen here, now by its glyph.
      await chapter(page, "scoring");
      await page.getByTestId("growth-clear-flat").click();
      await expect(page.getByTestId("growth-clear")).toHaveAttribute("data-value", "flat");
      await expect(page.getByTestId("ws-tab-dot-scoring")).toBeVisible();
      await page.getByTestId("ws-discard").click();
      await page.getByTestId("ws-discard").click();
    });

    test("Round and Board change what a declaration fixes by itself: a choice, a flag and a whole number, each marked and put back (ADR 0157)", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap?chapter=round");
      await settled(page);
      const copy = (): { round: { tempo: { kind: string; tickMs?: number }; ends: { by: string }[]; logLimit: number }; verb: string; moves: { gesture: string }[]; teaching: { preview: boolean }; board: { touch: number; rim: boolean } } => JSON.parse(s.copies.get("swap")?.files["puzzle.json"] ?? swapFiles()["puzzle.json"]!);
      // The tempo set ticking is given a tick, which is stepped; put back, the round is still again.
      await page.getByTestId("tempo-kind-ticking").click();
      await expect(page.getByTestId("tempo-kind")).toHaveAttribute("data-value", "ticking");
      await expect(page.getByTestId("input-tick")).toHaveValue("200");
      await page.getByTestId("more-tick").click();
      await expect.poll(() => copy().round.tempo).toEqual({ kind: "ticking", tickMs: 201 });
      await expect(page.getByTestId("ws-tab-dot-round")).toBeVisible();
      await expect(page.getByTestId("was-tempo-kind")).toContainText("was still");
      await page.getByTestId("reset-tempo-kind").click();
      await expect(page.getByTestId("tempo-kind")).toHaveAttribute("data-value", "still");
      await expect(page.getByTestId("input-tick")).toHaveCount(0);
      await expect(page.getByTestId("ws-tab-dot-round")).toHaveCount(0);
      // What an ending counts, and the log cap, which says a change to it is a major version.
      await page.getByTestId("ends-moves-clock").click();
      await expect.poll(() => copy().round.ends[0]!.by).toBe("clock");
      await page.getByTestId("reset-ends-moves").click();
      await expect(page.getByTestId("ends-moves")).toHaveAttribute("data-value", "budget");
      await page.getByTestId("input-log-cap").fill("50");
      await expect.poll(() => copy().round.logLimit).toBe(50);
      await expect(page.getByTestId("log-cap-major")).toBeVisible();
      await page.getByTestId("input-log-cap").fill("0");
      await expect(page.getByTestId("input-log-cap")).toHaveAttribute("aria-invalid", "true");
      await expect(page.getByTestId("wrong-log-cap")).toContainText("Still 50");
      expect(copy().round.logLimit).toBe(50);
      await page.getByTestId("reset-log-cap").click();
      await expect(page.getByTestId("log-cap-major")).toHaveCount(0);
      // The verb is one of the puzzle's own moves, and a move's gesture one of the eight.
      await expect(page.getByTestId("verb-is")).toHaveAttribute("data-value", "swap");
      await page.getByTestId("gesture-swap-hold").click();
      await expect.poll(() => copy().moves[0]!.gesture).toBe("hold");
      await page.getByTestId("reset-gesture-swap").click();
      // Teaching is two switches.
      await page.getByTestId("flag-preview").click();
      await expect.poll(() => copy().teaching.preview).toBe(true);
      await expect(page.getByTestId("teaching-preview")).toHaveAttribute("data-changed", "1");
      await page.getByTestId("reset-teaching-preview").click();
      await expect(page.getByTestId("flag-preview")).not.toBeChecked();
      // Board: how a cell is touched redraws the schematic's neighbours, and the rim is a switch.
      await chapter(page, "board");
      await expect(page.locator("[data-testid=board-schematic] .is-near")).toHaveCount(4);
      await page.getByTestId("board-touch-8").click();
      await expect(page.locator("[data-testid=board-schematic] .is-near")).toHaveCount(8);
      await page.getByTestId("board-rim").click();
      await expect.poll(() => copy().board).toMatchObject({ touch: 8, rim: true });
      await expect(page.getByTestId("ws-tab-dot-board")).toBeVisible();
      await page.getByTestId("reset-board-touch").click();
      await page.getByTestId("reset-board-rim").click();
      await expect(page.getByTestId("ws-tab-dot-board")).toHaveCount(0);
      await expect.poll(() => copy()).toEqual(JSON.parse(swapFiles()["puzzle.json"]!));
    });

    test("Round and Board add, rename and remove a declaration in its list, refuse a remove while anything names it, and put one back (ADR 0158)", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap?chapter=round");
      await settled(page);
      type Doc = { moves: { id: string }[]; events: { id: string; description: string; fields: Record<string, string>; changes?: string[]; mistake?: boolean }[]; round: { ends: { id: string; setting: string }[] }; terrain: { id: string; states?: string[] }[]; pieces: { id: string }[] };
      const copy = (): Doc => JSON.parse(s.copies.get("swap")?.files["puzzle.json"] ?? swapFiles()["puzzle.json"]!);
      const event = (id: string): Doc["events"][number] | undefined => copy().events.find((e) => e.id === id);
      // An event is added by its id: one that is taken or is no id is refused in words, and Enter adds one that is neither.
      await page.getByTestId("add-event").click();
      await page.getByTestId("new-event").fill("clear");
      await expect(page.getByTestId("new-event-wrong")).toContainText("already");
      await page.getByTestId("new-event").fill("Not an id");
      await expect(page.getByTestId("new-event-wrong")).toBeVisible();
      await page.getByTestId("new-event").fill("spark");
      await page.getByTestId("new-event").press("Enter");
      await expect.poll(() => event("spark")).toEqual({ id: "spark", description: "", fields: {} });
      await expect(page.getByTestId("ws-state")).not.toHaveText("Invalid");
      // What it is, what it carries, what it does on the board and its marks are each changed on its row.
      await page.getByTestId("says-event-spark").fill("a spark flew");
      await page.getByTestId("says-event-spark").press("Enter");
      await expect.poll(() => event("spark")?.description).toBe("a spark flew");
      await page.getByTestId("add-fields-event-spark").click();
      await page.getByTestId("new-fields-event-spark").fill("size");
      await page.getByTestId("new-fields-event-spark").press("Enter");
      await expect.poll(() => event("spark")?.fields).toEqual({ size: "number" });
      await page.getByTestId("fields-event-spark-type-flag").click();
      await expect.poll(() => event("spark")?.fields).toEqual({ size: "flag" });
      await page.getByTestId("fields-event-spark-name").click();
      await page.getByTestId("fields-event-spark-name-input").fill("big");
      await page.getByTestId("fields-event-spark-name-input").press("Enter");
      await expect.poll(() => event("spark")?.fields).toEqual({ big: "flag" });
      await page.getByTestId("changes-spark-arrive").click();
      await page.getByTestId("marks-spark-mistake").click();
      await expect.poll(() => event("spark")).toMatchObject({ changes: ["arrive"], mistake: true });
      await page.getByTestId("fields-event-spark-remove").click();
      await expect.poll(() => event("spark")?.fields).toEqual({});
      // Typed over, its id is renamed, and the row says what it was.
      await page.getByTestId("id-event-spark").click();
      await page.getByTestId("id-event-spark-input").fill("flash");
      await page.getByTestId("id-event-spark-input").press("Enter");
      await expect.poll(() => event("flash")?.description).toBe("a spark flew");
      await expect(page.getByTestId("event-flash")).toContainText("was spark");
      // Nothing names it, so it is removed at once, and put back as it was, where it was.
      await page.getByTestId("remove-event-flash").click();
      await expect(page.getByTestId("gone-event-flash")).toBeVisible();
      await expect.poll(() => event("flash")).toBeUndefined();
      await page.getByTestId("back-event-flash").click();
      await expect.poll(() => event("flash")).toMatchObject({ description: "a spark flew", changes: ["arrive"], mistake: true });
      await expect(page.getByTestId("gone-event-flash")).toHaveCount(0);
      await page.getByTestId("remove-event-flash").click();
      await expect.poll(() => copy().events).toEqual(JSON.parse(swapFiles()["puzzle.json"]!).events);
      // An event a payout pays on stays: its row says what names it, each a link to where, and its points stay too.
      await page.getByTestId("remove-event-clear").click();
      await expect(page.getByTestId("held-event-clear")).toContainText("clear stays");
      await expect(page.getByTestId("held-links-event-clear")).toContainText("payout");
      await page.getByTestId("fields-event-clear-points").click();
      await page.getByTestId("fields-event-clear-remove").click();
      await expect(page.getByTestId("fields-event-clear-held")).toContainText("payout clear");
      expect(event("clear")?.fields.points).toBe("points");
      await page.getByTestId("held-links-event-clear").getByRole("button").first().click();
      await expect(page.getByTestId("ws-panel-scoring")).toBeVisible();
      await chapter(page, "round");
      // The one move a puzzle has stays.
      await page.getByTestId("remove-move-swap").click();
      await expect(page.getByTestId("held-move-swap")).toBeVisible();
      expect(copy().moves).toHaveLength(1);
      // The setting an ending reads is picked from the whole settings.
      await page.getByTestId("reads-moves").click();
      await page.getByTestId("reads-moves-lineMin").click();
      await expect.poll(() => copy().round.ends[0]!.setting).toBe("lineMin");
      await page.getByTestId("reads-moves").click();
      await page.getByTestId("reads-moves-moves").click();
      await expect.poll(() => copy().round.ends[0]!.setting).toBe("moves");
      // Board: a list with nothing declared still offers its add. A terrain is added, given states, and removed.
      await chapter(page, "board");
      await expect(page.getByTestId("sec-terrain")).toHaveClass(/is-none/);
      await page.getByTestId("add-terrain").click();
      await page.getByTestId("new-terrain").fill("ice");
      await page.getByTestId("new-terrain").press("Enter");
      for (const state of ["thin", "thick"]) {
        await page.getByTestId("add-states-terrain-ice").click();
        await page.getByTestId("new-states-terrain-ice").fill(state);
        await page.getByTestId("new-states-terrain-ice").press("Enter");
      }
      await expect.poll(() => copy().terrain).toEqual([{ id: "ice", states: ["thin", "thick"] }]);
      await page.getByTestId("states-terrain-ice-remove-thin").click();
      await expect.poll(() => copy().terrain).toEqual([{ id: "ice", states: ["thick"] }]);
      await page.getByTestId("remove-terrain-ice").click();
      await expect.poll(() => copy().terrain).toEqual([]);
      await expect(page.getByTestId("gone-terrain-ice")).toBeVisible();
      // A piece only its layer lists is removed with its place in the layer, and put back into both.
      await page.getByTestId("remove-piece-kind").click();
      await expect.poll(() => copy().pieces).toEqual([]);
      await page.getByTestId("back-piece-kind").click();
      await expect.poll(() => copy()).toEqual(JSON.parse(swapFiles()["puzzle.json"]!));
    });

    test("a rename goes through where the code still says the old id: the page says which lines, and Round stays open to put it back (ADR 0158)", async ({ page }) => {
      await page.goto("/projects/cooling?chapter=round");
      await settled(page);
      await page.getByTestId("id-move-swap").click();
      await page.getByTestId("id-move-swap-input").fill("trade");
      await page.getByTestId("id-move-swap-input").press("Enter");
      await expect(page.getByTestId("verb-is")).toHaveAttribute("data-value", "trade");
      await expect(page.getByTestId("move-trade")).toContainText("was swap");
      // The verb only followed its move: what changed, and its undo, are on the move's own row.
      await expect(page.getByTestId("was-verb")).toHaveCount(0);
      await expect(page.getByTestId("reset-move-trade")).toBeVisible();
      await expect(page.getByTestId("stale-move-trade")).toContainText("The code still says swap");
      await expect(page.getByTestId("stale-links-move-trade")).toContainText("board.ts");
      // The parts still work the move by its old id, so the project is invalid, and Round is where it is put back.
      await expect(page.getByTestId("ws-state")).toHaveText("Invalid");
      await expect(page.getByTestId("ws-panel-round")).toBeVisible();
      await expect(page.getByTestId("ws-tab-skin")).toBeDisabled();
      await page.getByTestId("id-move-trade").click();
      await page.getByTestId("id-move-trade-input").fill("swap");
      await page.getByTestId("id-move-trade-input").press("Enter");
      await expect(page.getByTestId("ws-state")).not.toHaveText("Invalid");
      await expect(page.getByTestId("stale-move-swap")).toHaveCount(0);
      await expect(page.getByTestId("move-swap")).not.toContainText("was");
    });

    test("Deal and Scoring change their declarations in place: a draw, a check, a payout and a multiplier, each added, pointed at what it names, and held by what names it (ADR 0159)", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap?chapter=deal");
      await settled(page);
      type Doc = { deal: { draws: { id: string; by: string; when: unknown; reads: string[] }[]; checks: { id: string; draws: string[]; tries: number; needs?: string }[] }; payouts: { id: string; on: string[]; counts?: string }[]; multipliers: { id: string; scales: string[]; on: string; by: unknown }[]; stats: { id: string; description: string }[]; gauges: { id: string; most?: number }[] };
      const merged: Doc = JSON.parse(swapFiles()["puzzle.json"]!);
      const copy = (): Doc => JSON.parse(s.copies.get("swap")?.files["puzzle.json"] ?? swapFiles()["puzzle.json"]!);
      // A draw's three choices are pressed, and one drawn every so often reads a whole setting picked from a list.
      await page.getByTestId("by-fill-bag").click();
      await expect.poll(() => copy().deal.draws[0]!.by).toBe("bag");
      await page.getByTestId("when-rise-every").click();
      await expect.poll(() => copy().deal.draws[1]).toMatchObject({ when: { every: "width" }, reads: ["kinds", "width"] });
      await page.getByTestId("every-rise").click();
      await page.getByTestId("every-rise-lineMin").click();
      await expect.poll(() => copy().deal.draws[1]).toMatchObject({ when: { every: "lineMin" }, reads: ["kinds", "lineMin"] });
      await page.getByTestId("when-rise-refill").click();
      await page.getByTestId("by-fill-even").click();
      await expect.poll(() => copy().deal.draws).toEqual(merged.deal.draws);
      // A draw a check covers stays, and a new one is added and removed.
      await page.getByTestId("remove-draw-fill").click();
      await expect(page.getByTestId("held-links-draw-fill")).toContainText("check");
      await page.getByTestId("add-draw").click();
      await page.getByTestId("new-draw").fill("bonus");
      await page.getByTestId("new-draw").press("Enter");
      await expect.poll(() => copy().deal.draws.map((d) => d.id)).toEqual(["fill", "rise", "bonus"]);
      // The check covers it by a press, its tries are stepped, and it asks for a settled board by a switch.
      await page.getByTestId("covers-playable-bonus").click();
      await page.getByTestId("more-tries-playable").click();
      await page.getByTestId("settled-playable").click();
      await expect.poll(() => copy().deal.checks[0]).toMatchObject({ draws: ["fill", "bonus"], tries: 51, needs: "settled" });
      await page.getByTestId("covers-playable-bonus").click();
      await page.getByTestId("less-tries-playable").click();
      await page.getByTestId("settled-playable").click();
      await page.getByTestId("remove-draw-bonus").click();
      await expect.poll(() => copy().deal).toEqual(merged.deal);
      // Scoring: a payout pays on at least one event, and counts by a field of the event it pays on.
      await chapter(page, "scoring");
      await page.getByTestId("pays-clear-clear").click();
      await expect(page.getByTestId("pays-clear-refused")).toContainText("at least one");
      await page.getByTestId("counts-clear").click();
      await page.getByTestId("counts-clear-size").click();
      await expect.poll(() => copy().payouts[0]!.counts).toBe("size");
      await page.getByTestId("counts-clear").click();
      await page.getByTestId("counts-clear-pieces").click();
      // A multiplier is added scaling the first payout, and then holds that payout from being removed.
      await page.getByTestId("add-multiplier").click();
      await page.getByTestId("new-multiplier").fill("combo");
      await page.getByTestId("new-multiplier").press("Enter");
      await expect.poll(() => copy().multipliers).toEqual([{ id: "combo", description: "", scales: ["clear"], on: "clear", by: { percent: "width" } }]);
      await page.getByTestId("scales-combo-clear").click();
      await expect(page.getByTestId("scales-combo-refused")).toBeVisible();
      await page.getByTestId("remove-payout-clear").click();
      await expect(page.getByTestId("held-links-payout-clear")).toContainText("combo");
      await page.getByTestId("remove-multiplier-combo").click();
      await expect.poll(() => copy().multipliers).toEqual([]);
      // A stat and a gauge are added by an id, said in a line, and removed.
      await page.getByTestId("add-stat").click();
      await page.getByTestId("new-stat").fill("lines");
      await page.getByTestId("new-stat").press("Enter");
      await page.getByTestId("says-stat-lines").fill("lines cleared");
      await page.getByTestId("says-stat-lines").press("Enter");
      await expect.poll(() => copy().stats).toEqual([{ id: "lines", description: "lines cleared" }]);
      await page.getByTestId("add-gauge").click();
      await page.getByTestId("new-gauge").fill("heat");
      await page.getByTestId("new-gauge").press("Enter");
      await page.getByTestId("most-heat").fill("9");
      await expect.poll(() => copy().gauges).toEqual([{ id: "heat", description: "", most: 9 }]);
      await page.getByTestId("remove-gauge-heat").click();
      await page.getByTestId("remove-stat-lines").click();
      await expect.poll(() => copy()).toEqual(merged);
    });

    test("Scoring sets how a task ends and what it is graded against, each refused in words where the document cannot hold it (ADR 0177)", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap?chapter=scoring");
      await settled(page);
      type Doc = { tasks: { id: string; ends: string[]; graded: string; setting?: string; control?: string; steps?: string }[]; events: { id: string }[] };
      const copy = (): Doc => JSON.parse(s.copies.get("swap")?.files["puzzle.json"] ?? swapFiles()["puzzle.json"]!);
      await page.getByTestId("add-task").click();
      await page.getByTestId("new-task").fill("order");
      await page.getByTestId("new-task").press("Enter");
      await expect(page.getByTestId("task-ends-order")).toHaveAttribute("data-value", "done");
      // Swap has no control, so nothing gives the order up: said in words, and nothing changes.
      await page.getByTestId("task-ends-order-given-up").click();
      await expect(page.getByTestId("task-ends-order-refused")).toContainText("control");
      // Out of time reads a whole setting, a chip that picks, and the ending is reported on an event of the task's id.
      await page.getByTestId("task-ends-order-out-of-time").click();
      await expect.poll(() => copy().tasks[0]).toMatchObject({ ends: ["done", "out-of-time"], setting: "width" });
      await expect.poll(() => copy().events.some((e) => e.id === "order")).toBe(true);
      await page.getByTestId("task-setting-order").click();
      await page.getByTestId("task-setting-order-moves").click();
      await expect.poll(() => copy().tasks[0]?.setting).toBe("moves");
      // A task ends some way: its last ending stays.
      await page.getByTestId("task-ends-order-done").click();
      await expect.poll(() => copy().tasks[0]?.ends).toEqual(["out-of-time"]);
      await page.getByTestId("task-ends-order-out-of-time").click();
      await expect(page.getByTestId("task-ends-order-refused")).toContainText("at least one way");
      // Graded takes two grades at least, and Swap's order has none.
      await page.getByTestId("task-graded-order-par").click();
      await expect(page.getByTestId("task-graded-order-refused")).toContainText("two grades");
      await expect.poll(() => copy().tasks[0]?.graded).toBe("none");
    });

    test("Scoring adds and removes the streak and the moment, and changes what a multiplier scales by, each refused in words where the document cannot hold it (ADR 0174)", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap?chapter=scoring");
      await settled(page);
      type Doc = { multipliers: { id: string; by: unknown }[]; streak?: { builds: { event: string }; grace: number | string; breaksOn: string[]; counts?: string }; moment?: { event: string; size: string; most: number | string; when?: string } };
      const merged: Doc = JSON.parse(swapFiles()["puzzle.json"]!);
      const copy = (): Doc => JSON.parse(s.copies.get("swap")?.files["puzzle.json"] ?? swapFiles()["puzzle.json"]!);
      // Swap has no streak: one button adds the least that plays, and its grace is a number or a setting.
      await page.getByTestId("add-streak").click();
      await expect.poll(() => copy().streak).toEqual({ builds: { event: "clear" }, grace: 0, breaksOn: [] });
      await page.getByTestId("streak-grace").fill("2");
      await expect.poll(() => copy().streak?.grace).toBe(2);
      await page.getByTestId("streak-grace-holds-setting").click();
      await page.getByTestId("streak-grace-setting").click();
      await page.getByTestId("streak-grace-setting-moves").click();
      await expect.poll(() => copy().streak?.grace).toBe("moves");
      // A multiplier scales by a percent. Swap holds no list, so a table is refused in words and nothing changes.
      await page.getByTestId("add-multiplier").click();
      await page.getByTestId("new-multiplier").fill("combo");
      await page.getByTestId("new-multiplier").press("Enter");
      await expect(page.getByTestId("scales-by-combo")).toHaveAttribute("data-value", "percent");
      await page.getByTestId("scales-by-combo-streak").click();
      await expect(page.getByTestId("scales-by-combo-refused")).toContainText("list");
      await page.getByTestId("reads-combo").click();
      await page.getByTestId("reads-combo-lineMin").click();
      await expect.poll(() => copy().multipliers[0]?.by).toEqual({ percent: "lineMin" });
      await page.getByTestId("remove-multiplier-combo").click();
      // The moment: added on the first event that can size one, then its size, its condition and its biggest.
      await page.getByTestId("add-moment").click();
      await expect.poll(() => copy().moment).toEqual({ event: "clear", size: "pieces", most: 1 });
      await page.getByTestId("moment-size").click();
      await page.getByTestId("moment-size-together").click();
      await page.getByTestId("moment-most").fill("4");
      await page.getByTestId("moment-when-add").click();
      await expect.poll(() => copy().moment).toEqual({ event: "clear", size: "together", most: 4, when: "together > 0" });
      await page.getByTestId("moment-when-value").fill("nothing");
      await expect(page.getByTestId("moment-when-wrong")).toBeVisible();
      await page.getByTestId("moment-when-value").fill("lineMin");
      await page.getByTestId("moment-when-op").click();
      await page.getByTestId("moment-when-op->=").click();
      await expect.poll(() => copy().moment?.when).toBe("together >= lineMin");
      await page.getByTestId("moment-when-remove").click();
      await expect.poll(() => "when" in copy().moment!).toBe(false);
      // Both are removed by the cross at their head, and the document is as merged.
      await page.getByTestId("remove-moment").click();
      await page.getByTestId("remove-streak").click();
      await expect.poll(() => copy()).toEqual(merged);
      // Reactor's streak is scaled by: it stays, and says which multiplier holds it. What it scales by is a switch.
      await page.goto("/projects/reactor?chapter=scoring");
      await settled(page);
      const reactor = (): Doc => JSON.parse(s.copies.get("reactor")?.files["puzzle.json"] ?? "{}");
      await page.getByTestId("remove-streak").click();
      await expect(page.getByTestId("held-links-streak")).toContainText("pipeline");
      await page.getByTestId("scales-by-pipeline-step").click();
      await expect(page.getByTestId("scales-by-pipeline-refused")).toContainText("step");
      await page.getByTestId("scales-by-pipeline-field").click();
      await expect.poll(() => reactor().multipliers?.[0]?.by).toEqual({ table: "pipelinePercent", index: "field", field: "side" });
      await page.getByTestId("by-field-pipeline").click();
      await page.getByTestId("by-field-pipeline-out").click();
      await expect.poll(() => reactor().multipliers?.[0]?.by).toEqual({ table: "pipelinePercent", index: "field", field: "out" });
      // With nothing scaling by it, the streak goes.
      await page.getByTestId("remove-streak").click();
      await expect.poll(() => "streak" in reactor()).toBe(false);
    });

    test("the five lists the shape admits are changed in place: a relation held and broken, a bound, a control and its key, a signal out and a zone, with the control and the zone on the board (ADR 0165, ADR 0166, ADR 0173)", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap?chapter=deal");
      await settled(page);
      type Doc = { relations: Record<string, string>[]; deal: { bounds: { setting: string; caps: string }[] }; controls: { id: string; move: string; key: string }[]; signals: { out: { id: string; type: string; min?: number }[] }; zones: { id: string; holds: number; player: string; each?: string; seenBy?: string }[] };
      const copy = (): Doc => JSON.parse(s.copies.get("swap")?.files["puzzle.json"] ?? swapFiles()["puzzle.json"]!);
      // A relation is added as the first the settings can hold, and says what it keeps.
      await page.getByTestId("add-relation").click();
      await expect.poll(() => copy().relations).toEqual([{ is: "at-most", a: "width", b: "height" }]);
      await expect(page.getByTestId("relation-0")).toHaveAttribute("data-broken", "0");
      await expect(page.getByTestId("relation-says-0")).toHaveText("width is never more than height.");
      // Pointed at a setting that breaks it, it says so in red, as a round would be refused.
      await page.getByTestId("relation-a-0").click();
      await page.getByTestId("relation-a-0-moves").click();
      await expect.poll(() => copy().relations).toEqual([{ is: "at-most", a: "moves", b: "height" }]);
      await expect(page.getByTestId("relation-0")).toHaveAttribute("data-broken", "1");
      await expect(page.getByTestId("relation-says-0")).toContainText("moves is 20, and must be at most height, which is 7");
      await expect(page.getByTestId("ws-project")).toHaveAttribute("data-state", "invalid");
      // Its kind is a glyph: against the board it holds again, and its second setting is gone.
      await page.getByTestId("relation-is-0-fits").click();
      await expect.poll(() => copy().relations).toEqual([{ is: "fits", a: "moves", b: "board" }]);
      await expect(page.getByTestId("relation-0")).toHaveAttribute("data-broken", "0");
      await expect(page.getByTestId("relation-0")).toContainText("20 of 42 cells");
      await expect(page.getByTestId("ws-project")).toHaveAttribute("data-state", "valid");
      // Removed, and put back where it was.
      await page.getByTestId("remove-relation-0").click();
      await expect.poll(() => copy().relations).toEqual([]);
      await page.getByTestId("back-relation").click();
      await expect.poll(() => copy().relations).toEqual([{ is: "fits", a: "moves", b: "board" }]);
      // A bound names a setting and a draw, and the draw it caps stays while it does.
      await page.getByTestId("add-bound").click();
      await expect.poll(() => copy().deal.bounds).toEqual([{ setting: "width", caps: "fill" }]);
      await page.getByTestId("bound-caps-0").click();
      await page.getByTestId("bound-caps-0-rise").click();
      await expect.poll(() => copy().deal.bounds).toEqual([{ setting: "width", caps: "rise" }]);
      await page.getByTestId("remove-draw-rise").click();
      await expect(page.getByTestId("held-links-draw-rise")).toContainText("bound");
      await page.getByTestId("remove-bound-0").click();
      await expect.poll(() => copy().deal.bounds).toEqual([]);
      // Round: a control is a switch with a letter of its own, and a letter the scheme keeps is refused in words.
      await page.getByTestId("ws-tab-round").click();
      await page.getByTestId("add-control").click();
      await page.getByTestId("new-control").fill("pass");
      await page.getByTestId("new-control").press("Enter");
      await expect.poll(() => copy().controls).toEqual([{ id: "pass", move: "none", key: "N" }]);
      await page.getByTestId("control-key-pass").fill("w");
      await expect(page.getByTestId("control-key-wrong-pass")).toBeVisible();
      expect(copy().controls[0]!.key).toBe("N");
      await page.getByTestId("control-key-pass").fill("x");
      await expect.poll(() => copy().controls[0]!.key).toBe("X");
      // The control is on the board (ADR 0173): a button under it, and a switch its letter turns over.
      const canvas = page.getByTestId("ws-canvas");
      await expect(canvas).toHaveAttribute("data-controls", "pass");
      await expect(canvas).toHaveAttribute("data-busy", "0");
      await canvas.press("x");
      await expect(canvas).toHaveAttribute("data-controls", "pass*");
      // A signal out is added under Out, and one that carries a flag has no least or most.
      await page.getByTestId("add-signal_out").click();
      await page.getByTestId("new-signal_out").fill("heat");
      await page.getByTestId("new-signal_out").press("Enter");
      await expect.poll(() => copy().signals.out.map((x) => x.id)).toEqual(["heat"]);
      await page.getByTestId("signal-min-heat").fill("2");
      await page.getByTestId("signal-min-heat").press("Enter");
      await expect.poll(() => copy().signals.out[0]!.min).toBe(2);
      await page.getByTestId("signal-type-heat-flag").click();
      await expect.poll(() => copy().signals.out[0]).toEqual({ id: "heat", description: "", type: "flag", when: "on-change" });
      await expect(page.getByTestId("signal-min-heat")).toHaveCount(0);
      // Board: a zone holds a number of pieces, and who sees it is narrowed by whose it is.
      await page.getByTestId("ws-tab-board").click();
      await page.getByTestId("add-zone").click();
      await page.getByTestId("new-zone").fill("tray");
      await page.getByTestId("new-zone").press("Enter");
      await expect.poll(() => copy().zones).toEqual([{ id: "tray", holds: 1, player: "watches" }]);
      await page.getByTestId("more-zone-holds-tray").click();
      await page.getByTestId("zone-player-tray-takes").click();
      await expect(page.getByTestId("zone-seen-tray-seat")).toHaveCount(0);
      await page.getByTestId("zone-each-tray-seat").click();
      await page.getByTestId("zone-seen-tray-seat").click();
      await expect.poll(() => copy().zones).toEqual([{ id: "tray", holds: 2, player: "takes", each: "seat", seenBy: "seat" }]);
      await page.getByTestId("zone-each-tray-round").click();
      await expect.poll(() => copy().zones).toEqual([{ id: "tray", holds: 2, player: "takes" }]);
      // And the zone is on the board, a strip of the spots it holds.
      await expect(canvas).toHaveAttribute("data-zones", "tray:2");
      // The project is still one the studio plays: what was declared breaks nothing.
      await expect(page.getByTestId("ws-project")).toHaveAttribute("data-state", "valid");
    });

    test("Judgement changes the ladder in place: a stage added, renamed and removed, a layer moved, a rule worded and a bar set (ADR 0160)", async ({ page }) => {
      await page.goto("/projects/salvage?chapter=judgement");
      await settled(page);
      const stages = (): Promise<string[]> => page.locator(".ch-stage").evaluateAll((all) => all.map((el) => el.getAttribute("data-testid")!.replace("stage-", "")));
      expect(await stages()).toEqual(["paths", "streak", "loops", "full"]);
      // The whole puzzle is the last stage: it has no rename, no remove and no bar.
      await expect(page.getByTestId("id-stage-full")).toHaveCount(0);
      await expect(page.getByTestId("remove-stage-full")).toHaveCount(0);
      await expect(page.getByTestId("measure-full")).toHaveCount(0);
      // A bar is what is measured, a glyph each, and the number to reach. A changed number says what it was.
      await expect(page.getByTestId("measure-paths").locator("svg")).toHaveCount(4);
      await page.getByTestId("measure-paths-wins").click();
      await expect(page.getByTestId("measure-paths")).toHaveAttribute("data-value", "wins");
      await page.getByTestId("input-bar-paths").fill("3");
      await expect(page.getByTestId("stage-paths")).toContainText("Passed by 3 wins.");
      await expect(page.getByTestId("was-bar-paths")).toContainText("120");
      await expect(page.getByTestId("ws-tab-dot-judgement")).toBeVisible();
      await page.getByTestId("reset-bar-paths").click();
      await page.getByTestId("measure-paths-best-round").click();
      await expect(page.getByTestId("stage-paths")).toContainText("Passed by a best round of 120.");
      // A stage is added by its id, just before the whole puzzle. It says what it still owes: a layer, and its two texts.
      await page.getByTestId("add-stage").click();
      await page.getByTestId("new-stage").fill("full");
      await expect(page.getByTestId("new-stage-wrong")).toBeVisible();
      await page.getByTestId("new-stage").fill("chains");
      await page.getByTestId("new-stage").press("Enter");
      expect(await stages()).toEqual(["paths", "streak", "loops", "chains", "full"]);
      await expect(page.getByTestId("teaches-nothing-chains")).toBeVisible();
      await expect(page.getByTestId("owes-links-chains")).toContainText("stage.chains_intro");
      // A layer is a chip in its stage. Pressed, it opens: its rule typed in place, its part in Code, and the stage that teaches it.
      await page.getByTestId("layer-chip-prizes").click();
      await expect(page.getByTestId("layer-part-prizes")).toContainText("parts.ts");
      await page.getByTestId("rule-prizes").fill("crates sink as you dig under them");
      await page.getByTestId("rule-prizes").press("Enter");
      await expect(page.getByTestId("taught-prizes")).toHaveAttribute("data-value", "streak");
      await page.getByTestId("taught-prizes-chains").click();
      await expect(page.getByTestId("teaches-chains").getByTestId("layer-chip-prizes")).toBeVisible();
      await expect(page.getByTestId("rule-prizes")).toHaveValue("crates sink as you dig under them");
      await expect(page.getByTestId("teaches-nothing-chains")).toHaveCount(0);
      // A stage that teaches a layer stays, and says which. Once it teaches nothing it goes, and is put back.
      await page.getByTestId("remove-stage-chains").click();
      await expect(page.getByTestId("held-links-stage-chains")).toContainText("prizes");
      await page.getByTestId("taught-prizes-streak").click();
      await page.getByTestId("remove-stage-chains").click();
      expect(await stages()).toEqual(["paths", "streak", "loops", "full"]);
      await page.getByTestId("back-stage-chains").click();
      expect(await stages()).toEqual(["paths", "streak", "loops", "chains", "full"]);
      // A stage is renamed by typing over its id, and says what it was.
      await page.getByTestId("id-stage-chains").click();
      await page.getByTestId("id-stage-chains-input").fill("nets");
      await page.getByTestId("id-stage-chains-input").press("Enter");
      expect(await stages()).toEqual(["paths", "streak", "loops", "nets", "full"]);
      await expect(page.getByTestId("stage-nets")).toContainText("chains");
      await expect(page.getByTestId("owes-links-nets")).toContainText("stage.nets");
      // The project is still one that plays.
      await expect(page.getByTestId("ws-invalid")).toHaveCount(0);
      // A link to a text opens that text in Words, not the first one in the list.
      await page.getByTestId("owes-links-nets").locator("button").last().click();
      await expect(page.getByTestId("wd-detail")).toHaveAttribute("data-key", /^stage\.nets/);
    });

    test("a project whose rules are one layer has one stage, and words its rule there (ADR 0160)", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap?chapter=judgement");
      await settled(page);
      await expect(page.getByTestId("add-stage")).toHaveCount(0);
      await expect(page.getByTestId("layer-chip-full")).toHaveCount(0);
      await expect(page.getByTestId("taught-full")).toHaveCount(0);
      await page.getByTestId("rule-full").fill("trade two pieces to make a line");
      await page.getByTestId("rule-full").press("Enter");
      await expect.poll(() => (JSON.parse(s.copies.get("swap")?.files["puzzle.json"] ?? "{}") as { layers?: { rule: string }[] }).layers?.[0]?.rule).toBe("trade two pieces to make a line");
    });

    test("Motion is the fourth part of Skin: a board change timed, eased and left to the theme again, and a length named (ADR 0161)", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap?chapter=skin&part=motion");
      await settled(page);
      type Skin = { motion?: { changes?: Record<string, { ms: number; ease?: string; as?: string }>; lengths?: Record<string, number> } };
      const copy = (): Skin => JSON.parse(s.copies.get("swap")?.files["skin.json"] ?? swapFiles()["skin.json"]!);
      await expect(page.getByTestId("ws-part-motion")).toHaveAttribute("aria-selected", "true");
      // Every change plays as the theme does until the skin says otherwise, and a change of state is made at once.
      for (const kind of ["travel", "arrive", "leave"]) await expect(page.getByTestId(`mo-change-${kind}`)).toHaveAttribute("data-own", "0");
      await expect(page.getByTestId("mo-change-change")).toContainText("instant, no motion");
      await expect(page.getByTestId("mo-to-theme")).toHaveCount(0);
      // A leave is timed, eased and told how it leaves. Each is written to the skin, and marks Motion on the switch and Skin on the rail.
      await page.getByTestId("mo-pick-leave").click();
      await expect(page.getByTestId("mo-detail")).toHaveAttribute("data-change", "leave");
      await page.getByTestId("mo-ms").fill("90");
      await expect.poll(() => copy().motion?.changes?.leave).toEqual({ ms: 90, ease: "out", as: "shrink" });
      await page.getByTestId("mo-ease-in-out").click();
      await page.getByTestId("mo-as-fade").click();
      await expect.poll(() => copy().motion?.changes?.leave).toEqual({ ms: 90, ease: "in-out", as: "fade" });
      await expect(page.getByTestId("mo-dot-leave")).toBeVisible();
      await expect(page.getByTestId("ws-part-dot-motion")).toBeVisible();
      await expect(page.getByTestId("ws-tab-dot-skin")).toBeVisible();
      await expect(page.getByTestId("ws-part-dot-drawings")).toHaveCount(0);
      await expect(page.getByTestId("mo-notes")).toContainText("Shorter than the theme's 160 ms.");
      // Only a leave says how it leaves.
      await page.getByTestId("mo-pick-travel").click();
      await expect(page.getByTestId("mo-as")).toHaveCount(0);
      await page.getByTestId("mo-slider").fill("200");
      await expect.poll(() => copy().motion?.changes?.travel).toEqual({ ms: 200, ease: "out" });
      // The strip plays it, slowly and in a loop if asked, and not at all for reduced motion.
      await page.getByTestId("mo-play").click();
      await page.getByTestId("mo-speed-quarter").click();
      await page.getByTestId("mo-reduced").check();
      await expect(page.getByTestId("mo-preview")).toHaveAttribute("data-kind", "travel");
      // Left to the theme, each is gone from the skin.
      await page.getByTestId("mo-to-theme").click();
      await page.getByTestId("mo-pick-leave").click();
      await page.getByTestId("mo-to-theme").click();
      await expect.poll(() => copy().motion).toBeUndefined();
      // A length is named, timed and removed. A name that is none is refused.
      await page.getByTestId("add-length").click();
      await page.getByTestId("new-length").fill("Two Words");
      await expect(page.getByTestId("new-length-wrong")).toBeVisible();
      await page.getByTestId("new-length").fill("burst");
      await page.getByTestId("new-length").press("Enter");
      await page.getByTestId("mo-length-ms-burst").fill("240");
      await expect.poll(() => copy().motion?.lengths).toEqual({ burst: 240 });
      await page.getByTestId("mo-length-remove-burst").click();
      await expect.poll(() => copy().motion).toBeUndefined();
      // The events that move pieces are listed with the changes each plays, set in Round.
      await expect(page.getByTestId("mo-played").locator(".mo-event").first()).toBeVisible();
      await page.getByTestId("mo-round").click();
      await expect(page.getByTestId("ws-panel-round")).toBeVisible();
    });

    test("Motion lists the lengths a board file asks its skin for, each timed and put back (ADR 0161)", async ({ page }) => {
      await page.goto("/projects/cooling?chapter=skin&part=motion");
      await settled(page);
      for (const name of ["heat", "slow", "rise"]) await expect(page.getByTestId(`mo-length-${name}`)).toBeVisible();
      // A length the board file asks for is not removed here.
      await expect(page.getByTestId("mo-length-remove-heat")).toHaveCount(0);
      await page.getByTestId("mo-length-ms-heat").fill("900");
      await expect(page.getByTestId("mo-length-was-heat")).toContainText("600");
      await page.getByTestId("mo-length-reset-heat").click();
      await expect(page.getByTestId("mo-length-ms-heat")).toHaveValue("600");
      await page.getByTestId("mo-board-file").click();
      await expect(page.getByTestId("ws-panel-code")).toBeVisible();
      // The link lands on the line of the board file that first asks for a length, not at the file's head.
      await expect(page.locator(".ws-code-at")).toContainText("48", { timeout: 20_000 });
    });

    test("the project's sheet is its menu, read first: the mechanic typed in place, the version a change owes, and the history line that raises it (ADR 0159, ADR 0172)", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap?chapter=round");
      await settled(page);
      const merged = JSON.parse(swapFiles()["puzzle.json"]!) as { version: string; mechanic: string; history: { version: string; description: string }[] };
      const copy = (): typeof merged => JSON.parse(s.copies.get("swap")?.files["puzzle.json"] ?? swapFiles()["puzzle.json"]!);
      await page.getByTestId("menu-project").click();
      await expect(page.getByTestId("sheet-version")).toHaveAttribute("data-owes", "0");
      await expect(page.getByTestId("sheet-version")).toHaveText(merged.version);
      // The history is folded until asked for (ADR 0172).
      await expect(page.getByTestId("sheet-history")).toHaveCount(0);
      await page.getByTestId("sheet-history-fold").click();
      await expect(page.getByTestId("sheet-history").locator("li")).toHaveCount(merged.history.length);
      // The mechanic is wording, read as a line and typed over by its pencil: it owes the version nothing.
      await expect(page.getByTestId("sheet-mechanic-says")).toHaveText(merged.mechanic);
      await page.getByTestId("sheet-mechanic-edit").click();
      await page.getByTestId("sheet-mechanic").fill("Trade two touching pieces");
      await page.getByTestId("sheet-mechanic").blur();
      await expect.poll(() => copy().mechanic).toBe("Trade two touching pieces");
      await expect(page.getByTestId("sheet-version")).toHaveAttribute("data-owes", "0");
      await expect(page.getByTestId("sheet-line")).toHaveCount(0);
      // A number changed owes a minor, and the line written for it raises the version and joins the history.
      await page.keyboard.press("Escape");
      await page.getByTestId("more-moves").click();
      await page.getByTestId("menu-project").click();
      await expect(page.getByTestId("sheet-version")).toContainText("0.3");
      await page.getByTestId("sheet-line").fill("One more move in a round");
      await page.getByTestId("sheet-line").press("Enter");
      await expect.poll(() => copy().version).toBe("0.3");
      expect(copy().history.at(-1)).toEqual({ version: "0.3", description: "One more move in a round" });
      await expect(page.getByTestId("sheet-history").locator("li").first()).toContainText("One more move in a round");
      await expect(page.getByTestId("sheet-version")).toContainText("when this is saved and merged");
      // The line emptied, the version and the history are as merged again.
      await page.getByTestId("sheet-line").fill("");
      await page.getByTestId("sheet-line").press("Enter");
      await expect.poll(() => copy().version).toBe(merged.version);
      expect(copy().history).toEqual(merged.history);
    });

    test("marks what is changed from merged on its row and on the rail, puts one value back, and finds a declaration by a word (ADR 0138)", async ({ page }) => {
      await page.goto("/projects/swap");
      await settled(page);
      await chapter(page, "round");
      await expect(page.getByTestId("ws-tab-dot-round")).toHaveCount(0);
      await page.getByTestId("more-moves").click();
      await expect(page.getByTestId("ws-moves")).toHaveText("21");
      await expect(page.getByTestId("setting-moves")).toHaveAttribute("data-changed", "1");
      await expect(page.getByTestId("ws-tab-dot-round")).toBeVisible();
      await expect(page.getByTestId("ws-tab-dot-scoring")).toHaveCount(0);
      // The search keeps what says the word, by name or by what it does.
      await page.getByTestId("ws-find").fill("clear");
      await expect(page.getByTestId("event-clear")).toBeVisible();
      await expect(page.getByTestId("setting-moves")).toHaveCount(0);
      await page.getByTestId("ws-find").fill("no such thing");
      await expect(page.getByTestId("ws-find-none")).toContainText("no such thing");
      await page.getByTestId("ws-find").fill("");
      // One value put back as merged: the mark and the dot go with it.
      await page.getByTestId("reset-moves").click();
      await expect(page.getByTestId("ws-moves")).toHaveText("20");
      await expect(page.getByTestId("reset-moves")).toHaveCount(0);
      await expect(page.getByTestId("ws-tab-dot-round")).toHaveCount(0);
      // A word rewritten is Skin's, on its rail entry and on its part, and is put back the same way.
      await skin(page, "words");
      await page.getByTestId("input-text-name").fill("Trade");
      await expect(page.getByTestId("ws-tab-dot-skin")).toBeVisible();
      await expect(page.getByTestId("ws-part-dot-words")).toBeVisible();
      await page.getByTestId("reset-text-name").click();
      await expect(page.getByTestId("input-text-name")).toHaveValue("Swap");
      await expect(page.getByTestId("ws-tab-dot-skin")).toHaveCount(0);
      await page.getByTestId("ws-discard").click();
      await page.getByTestId("ws-discard").click();
    });

    test("says a project that is in no folder is not there", async ({ page }) => {
      await page.goto("/projects/nothing-here");
      await expect(page.getByTestId("ws-unknown")).toBeVisible();
    });
  });
});
