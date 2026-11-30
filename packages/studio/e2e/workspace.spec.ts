import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { SERVICE } from "./standin.js";

/**
 * The puzzle workspace (ADR 0102): the home list found by reading the folders, a project's page with the
 * each board drawn from events, panels built from the document, a working copy written as you edit, Save to
 * a pull request, New as a copy, and the read-only Rules and Ready modes. The stand-in below answers for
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
    // The studio's home is the list of projects (ADR 0108).
    await page.goto("/");
    await expect(page.getByTestId("ws-card-swap")).toHaveAttribute("data-state", "valid");
    await page.getByTestId("ws-card-swap").getByRole("link").click();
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
    await expect(page.getByTestId("ws-card-cooling")).toHaveAttribute("data-state", /valid|ready/);
    await page.getByTestId("ws-card-cooling").getByRole("link").click();
    await expect(page).toHaveURL(/\/projects\/cooling$/);
    const dealt = await settled(page);
    expect(dealt.score).toBe(0);
    expect(dealt.view.split("/")).toHaveLength(12);
  });

  test.describe("on a desktop", () => {
    test.beforeEach(() => test.skip(test.info().project.name !== "desktop", "the workspace's panels are a desktop tool"));

    test("builds Setup from the document, holds a value to its bounds, and keeps an edit in the browser without a service", async ({ page }) => {
      await page.goto("/projects/swap");
      await settled(page);
      await page.getByTestId("ws-tab-setup").click();
      await expect(page.getByTestId("setting-moves")).toContainText("Moves in a round");
      await expect(page.getByTestId("setting-moves")).toContainText("moves in a round");
      await page.getByTestId("input-moves").fill("7");
      await expect(page.getByTestId("ws-moves")).toHaveText("7");
      await expect(page.getByTestId("ws-edit")).toHaveClass(/is-here/);
      await page.getByTestId("input-kinds").fill("12");
      await expect(page.getByTestId("wrong-kinds")).toContainText("from 2 to 8");
      await expect(page.getByTestId("ws-save")).toBeDisabled();
      await page.getByTestId("ws-discard").click();
      await page.getByTestId("ws-discard").click();
      await expect(page.getByTestId("ws-moves")).toHaveText("20");
    });

    test("writes each edit to a working copy, saves it to a pull request, and opens on it again", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap");
      await settled(page);
      await expect(page.getByTestId("ws-edit")).toHaveText("As merged");
      await page.getByTestId("ws-tab-setup").click();
      await page.getByTestId("input-moves").fill("12");
      await expect(page.getByTestId("ws-edit")).toHaveClass(/is-saved/);
      expect(s.writes).toEqual([{ project: "swap", file: "puzzle.json", summary: "moves: 20 -> 12" }]);
      expect(JSON.parse(s.copies.get("swap")!.files["puzzle.json"]!).settings.find((x: { id: string }) => x.id === "moves").default).toBe(12);

      await page.getByTestId("ws-tab-text").click();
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
      await expect(page.getByTestId("ws-copy-swap")).toBeVisible();
    });

    test("starts a new project as a copy under a free id, and opens it", async ({ page }) => {
      await workspaceService(page, { login: "octo" });
      await page.goto("/projects");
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

    test("shows the rules read-only, and what the project lacks to be ready, and records a witness round", async ({ page }) => {
      await page.goto("/projects/swap");
      await settled(page);
      await page.getByTestId("ws-tab-rules").click();
      await expect(page.getByTestId("rules-parts")).toContainText("swap");
      await expect(page.getByTestId("rules-hooks")).toContainText("onCascade");
      await expect(page.getByTestId("rules-source")).toContainText("rules(document, [swap(), lines(), refill()])");
      await page.getByTestId("ws-tab-ready").click();
      await expect(page.getByTestId("ready-state")).toContainText("Valid");
      await expect(page.getByTestId("ready-lacks")).toContainText("it keeps no witness rounds");
      await page.getByTestId("record-witness").click();
      await expect(page.getByTestId("witness-count")).toContainText("1");
      await expect(page.getByTestId("ready-lacks")).not.toContainText("it keeps no witness rounds");
    });

    test("edits the parts file in Code, typed against the engine, built in the page and played at once", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap");
      await settled(page);
      await page.getByTestId("ws-tab-code").click();
      const editor = page.getByTestId("code-editor");
      await expect(editor).toContainText("rules(document, [swap(), lines(), refill()])");
      await expect(page.getByTestId("code-problems")).toHaveAttribute("data-count", "0");
      const type = async (text: string): Promise<void> => {
        await editor.locator(".view-lines").click();
        await page.keyboard.press("ControlOrMeta+A");
        await page.keyboard.insertText(text);
      };
      const swap = swapFiles()["parts.ts"]!;

      // A type error is shown where it is, against the engine's own types.
      await type(`${swap}\nconst wrong: number = "five";\n`);
      await expect(page.getByTestId("code-problems")).toHaveAttribute("data-count", "1", { timeout: 15_000 });
      await expect(page.getByTestId("code-problems")).toContainText("1");

      // A rule may not reach for chance of its own: the project is invalid, and Code stays open to fix it.
      await type(`${swap}\nexport const roll = Math.random();\n`);
      await expect(page.getByTestId("ws-project")).toHaveAttribute("data-state", "invalid");
      await expect(page.getByTestId("ws-invalid")).toContainText("names Math.random");
      await expect(page.getByTestId("ws-panel-code")).toBeVisible();

      // A rule of its own is built and played at once, and written to the working copy.
      await type(swap.replace("refill()])", "refill()], { pointsFor: (_event, paid) => paid * 2 })"));
      await expect(page.getByTestId("ws-project")).toHaveAttribute("data-state", "valid");
      await expect(page.getByTestId("ws-edit")).toHaveClass(/is-saved/);
      await expect(page.getByTestId("code-problems")).toHaveAttribute("data-count", "0");
      expect(s.copies.get("swap")!.files["parts.ts"]).toContain("paid * 2");
      expect(s.writes.at(-1)).toMatchObject({ file: "parts.ts" });

      // Dropping the part that deals again leaves a board that cannot be dealt, and says so in the engine's words.
      await type(swap.replace("lines(), refill()", "lines()").replace("lines, refill, rules", "lines, rules"));
      await expect(page.getByTestId("ws-invalid")).toContainText("no onFallback");
      // The page stands through every build: the editor that was typed in is the one still there.
      await expect(page.getByTestId("code-build")).toHaveAttribute("data-build", "refused");
      await expect(page.getByTestId("code-problem-list")).toContainText("no onFallback");
    });

    test("Code holds the board file beside the rules: a project with none is offered the stock board written out, typed against the board SDK", async ({ page }) => {
      const s = await workspaceService(page, { login: "octo" });
      await page.goto("/projects/swap");
      await settled(page);
      await page.getByTestId("ws-tab-code").click();
      await expect(page.getByTestId("code-tab-parts")).toHaveAttribute("aria-selected", "true");
      const editor = page.getByTestId("code-editor");
      await expect(editor.locator(".view-lines")).toContainText("rules(document, [swap(), lines(), refill()])");

      // Swap brings no board file: the stock board draws it, and Code says so and offers one.
      await page.getByTestId("code-tab-board").click();
      await expect(page.getByTestId("code-no-board")).toContainText("stock board");
      await page.getByTestId("code-start-board").click();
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

      // The board file is checked against the board SDK's own types, and the problem is counted on its tab.
      await type(board.replace('drag("swap")', "drag(5)"));
      await expect(page.getByTestId("code-problems")).toHaveAttribute("data-count", "1", { timeout: 15_000 });
      await expect(page.getByTestId("code-tab-board")).toContainText("1");

      // A board may name no clock: it is not built, the stock board draws the puzzle meanwhile, and the round plays on.
      await type(`${board}const now = Date.now();\n`);
      await expect(page.getByTestId("code-build")).toHaveAttribute("data-build", "refused");
      await expect(page.getByTestId("code-problem-list")).toContainText("names Date");
      await expect(page.getByTestId("ws-project")).toHaveAttribute("data-state", "valid");
      await expect(page.getByTestId("ws-canvas")).toBeVisible();

      // Each file comes back as it was left, and the tab last open is the one Code opens on.
      await page.getByTestId("code-tab-parts").click();
      await expect(editor.locator(".view-lines")).toContainText("rules(document");
      await page.getByTestId("ws-tab-play").click();
      await page.getByTestId("ws-tab-code").click();
      await expect(page.getByTestId("code-tab-parts")).toHaveAttribute("aria-selected", "true");
      await page.getByTestId("code-tab-board").click();
      await expect(editor.locator(".view-lines")).toContainText("Date.now()");

      // Put right, it is built again, and written to the working copy.
      await type(board);
      await expect(page.getByTestId("code-build")).toHaveAttribute("data-build", "built");
      await expect(page.getByTestId("code-problems")).toHaveAttribute("data-count", "0");
      expect(s.writes.at(-1)).toMatchObject({ file: "board.ts" });
    });

    test("the edge between the code and the board is dragged, and moved by the arrow keys", async ({ page }) => {
      await page.goto("/projects/swap");
      await settled(page);
      await page.getByTestId("ws-tab-code").click();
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
      await expect(page.getByTestId("ws-status")).toContainText("Seed 7");
      // The menu on the project's name lists every project, and the bar's arrow leads home.
      await page.getByTestId("menu-project").click();
      await expect(page.getByTestId("ws-goto-swap")).toHaveAttribute("aria-current", "page");
      await page.keyboard.press("Escape");
      // The transport deals a new round, and the same round again.
      await page.getByTestId("ws-new-round").click();
      await expect(page.getByTestId("ws-status")).toContainText("Seed 8");
      const next = await settled(page);
      expect(next.view).not.toBe(first.view);
      await page.getByTestId("ws-restart").click();
      expect((await settled(page)).view).toBe(next.view);
      // A whole number steps by one, and stops at its bounds.
      await page.getByTestId("ws-tab-setup").click();
      await page.getByTestId("less-moves").click();
      await expect(page.getByTestId("ws-moves")).toHaveText("19");
      await page.getByTestId("ws-back").click();
      await expect(page.getByTestId("ws-projects")).toBeVisible();
    });

    test("says a project that is in no folder is not there", async ({ page }) => {
      await page.goto("/projects/nothing-here");
      await expect(page.getByTestId("ws-unknown")).toBeVisible();
    });
  });
});
