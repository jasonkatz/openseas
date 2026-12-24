import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { skin as openSkin } from "./helpers.js";
import { SERVICE } from "./standin.js";

/**
 * The Sprites and Sounds modes of a project's page (ADR 0136): the older page's editors, on the project's
 * skin file. A piece redrawn is written to the working copy and drawn on the board at once. A cue is copied
 * from the theme, named for an event, and heard when the board plays that event. workspace.spec.ts holds
 * the rest of the page.
 */

const SWAP = join(fileURLToPath(import.meta.url), "../../../../puzzles/swap");
const swapFiles = (): Record<string, string> => Object.fromEntries(readdirSync(SWAP).map((n) => [n, readFileSync(join(SWAP, n), "utf8")]));

/** A stand-in service that keeps one working copy of Swap and every write made to it. */
async function service(page: Page): Promise<{ writes: Array<{ file: string; text: string; summary?: string }> }> {
  const s = { writes: [] as Array<{ file: string; text: string; summary?: string }> };
  const copy = { project: "swap", branch: "workspace/octo/swap", files: swapFiles(), from: null, pull: null, unsaved: 0 };
  let made = false;
  await page.route(`${SERVICE}/**`, async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const cors = { "Access-Control-Allow-Origin": req.headers().origin ?? "*", "Access-Control-Allow-Credentials": "true" };
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS" } });
    if (path === "/auth/me") return json(200, { login: "octo", signIn: true, dev: false, save: true, chat: false, words: true, look: true, workspace: true });
    if (path === "/workspace" && req.method() === "GET") return json(200, { copies: made ? [copy] : [] });
    if (path === "/workspace" && req.method() === "POST") {
      made = true;
      return json(201, copy);
    }
    const file = /^\/workspace\/swap\/files\/([^/]+)$/.exec(path);
    if (file && req.method() === "PUT") {
      const { text, summary } = req.postDataJSON() as { text: string; summary?: string };
      s.writes.push({ file: file[1]!, text, ...(summary ? { summary } : {}) });
      copy.files = { ...copy.files, [file[1]!]: text };
      copy.unsaved += 1;
      return json(200, copy);
    }
    return json(404, { error: "not_found" });
  });
  return s;
}

interface Shown {
  board: string;
  view: string;
  busy: boolean;
}
/** Once the board has played out, what the events drew is what the round holds. */
async function settled(page: Page): Promise<Shown> {
  let last!: Shown;
  await expect(async () => {
    last = await page.evaluate(() => {
      const hud = document.querySelector<HTMLElement>('[data-testid="ws-board"]')!;
      const canvas = document.querySelector<HTMLElement>('[data-testid="ws-canvas"]')!;
      return { board: hud.dataset.board!, view: canvas.dataset.view!, busy: canvas.dataset.busy === "1" };
    });
    expect(last.busy).toBe(false);
    expect(last.view).toBe(last.board);
  }).toPass({ timeout: 15_000 });
  return last;
}

/** A swap that lines up three, found on the board as the page shows it. */
function scoringSwap(board: string): { a: [number, number]; b: [number, number] } {
  const g = board.split("/").map((row) => [...row].map(Number));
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

/** A hash of the board's pixels, every one: it changes when a piece is drawn another way, at whatever size the board stands. */
const inked = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('[data-testid="ws-canvas"]')!;
    const data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let h = 0;
    for (let i = 0; i < data.length; i += 1) h = (Math.imul(h, 31) + data[i]!) | 0;
    return h;
  });

/**
 * The board's pixels once they hold still. The canvas holds a pixel for each of the screen's, so a board laid out
 * anew (a panel opened beside it) is drawn on another number of them: read it in the layout it is compared in.
 */
async function steady(page: Page): Promise<number> {
  let last = await inked(page);
  for (;;) {
    await page.waitForTimeout(150);
    const now = await inked(page);
    if (now === last) return now;
    last = now;
  }
}

test.describe("a project's skin in the workspace", () => {
  test.beforeEach(() => test.skip(test.info().project.name !== "desktop", "the workspace's panels are a desktop tool"));

  test("lays Drawings out as the design canvas draws it: the kinds told apart without colour, the checks as lines, and a tint picked (ADR 0163)", async ({ page }) => {
    const s = await service(page);
    await page.goto("/projects/swap");
    await settled(page);
    await openSkin(page, "drawings");
    // The kinds, and under them the whole set with its colour taken away and what that proves.
    await expect(page.getByTestId("sprites")).toHaveClass(/is-designed/);
    await expect(page.getByTestId("sprites-apart")).toHaveAttribute("data-alike", "0");
    await expect(page.locator(".sprite-strip canvas")).toHaveCount(await page.locator("[data-testid^=piece-]:not([data-testid^=piece-dot-])").count());
    // The open drawing at three sizes, each named, and what was checked said in a line.
    await page.getByTestId("piece-kind-2").click();
    await expect(page.locator(".sprite-shot figcaption")).toHaveText(["24 px", "48 px", "no colour"]);
    await expect(page.getByTestId("sprite-ok").or(page.getByTestId("sprite-notes"))).toBeVisible();
    // A layer is added by its kind's tile, each a mark and its name.
    for (const k of ["rect", "disc", "poly", "bar", "arc", "path"]) await expect(page.getByTestId(`layer-add-${k}`)).toHaveText(k);
    // The tint is one of the palette's tokens, picked by its dot and written to the skin.
    const merged = JSON.parse(swapFiles()["skin.json"]!) as { pieces: Record<string, { tint?: string }> };
    const to = merged.pieces["kind-2"]!.tint === "rose" ? "sky" : "rose";
    await expect(page.getByTestId("sprite-tint")).toHaveAttribute("data-value", merged.pieces["kind-2"]!.tint ?? "cream");
    await page.getByTestId(`tint-${to}`).click();
    await expect(page.getByTestId("sprite-tint")).toHaveAttribute("data-value", to);
    await expect(page.getByTestId(`tint-${to}`)).toHaveAttribute("aria-checked", "true");
    await expect.poll(() => s.writes.length).toBe(1);
    expect((JSON.parse(s.writes[0]!.text) as typeof merged).pieces["kind-2"]!.tint).toBe(to);
    await expect(page.getByTestId("piece-dot-kind-2")).toBeVisible();
  });

  test("redraws a piece in Sprites: written to the working copy's skin file, drawn on the board at once, and put back", async ({ page }) => {
    const s = await service(page);
    await page.goto("/projects/swap");
    await settled(page);
    await openSkin(page, "drawings");
    // Every drawing in the skin, the older page's editor for one, and the board still beside it.
    await expect(page.locator("[data-testid^=piece-kind-]")).toHaveCount(8);
    await expect(page.getByTestId("sprite-editor")).toBeVisible();
    await expect(page.getByTestId("ws-canvas")).toBeVisible();
    const before = await steady(page);
    await expect(page.getByTestId("ws-undrawn")).toHaveCount(0);
    await page.getByTestId("piece-kind-1").click();
    await page.getByTestId("layer-add-rect").click();
    await expect(page.getByTestId("piece-dot-kind-1")).toBeVisible();
    await expect(page.getByTestId("ws-edit")).toHaveClass(/is-saved/);
    expect(s.writes.map((w) => [w.file, w.summary])).toEqual([["skin.json", "piece kind-1: redrawn"]]);
    const skin = JSON.parse(s.writes[0]!.text) as { theme: string; pieces: Record<string, { layers: unknown[] }> };
    const merged = JSON.parse(swapFiles()["skin.json"]!) as typeof skin;
    expect(skin.pieces["kind-1"]!.layers).toHaveLength(merged.pieces["kind-1"]!.layers.length + 1);
    expect({ ...skin.pieces, "kind-1": null }).toEqual({ ...merged.pieces, "kind-1": null });
    await expect.poll(() => inked(page)).not.toBe(before);
    // Reset: the piece as it is merged, and the board as it was.
    await page.getByTestId("sprite-reset").click();
    await expect(page.getByTestId("piece-dot-kind-1")).toHaveCount(0);
    await expect.poll(() => s.writes.at(-1)?.summary).toBe("piece kind-1: reset");
    expect(JSON.parse(s.writes.at(-1)!.text)).toEqual(merged);
    await expect.poll(() => inked(page)).toBe(before);
    // The chapter widens from beside the board to over the middle, and stays so from part to part.
    await expect(page.getByTestId("ws-project")).toHaveAttribute("data-wide", "0");
    await page.getByTestId("ws-panel-wide").click();
    await expect(page.getByTestId("ws-project")).toHaveAttribute("data-wide", "1");
    await openSkin(page, "sounds");
    await expect(page.getByTestId("ws-project")).toHaveAttribute("data-wide", "1");
  });

  test("copies a cue from the theme in Sounds, names it for an event, and the board sounds it when that event plays (ADR 0164)", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
    // Count the tones the page asks the browser for: a cue played is at least one.
    await page.addInitScript(() => {
      const w = window as unknown as { tones: number };
      w.tones = 0;
      const make = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function (this: AudioContext) {
        w.tones++;
        return make.call(this);
      };
    });
    const tones = (): Promise<number> => page.evaluate(() => (window as unknown as { tones: number }).tones);
    await page.goto("/projects/swap");
    const dealt = await settled(page);
    await openSkin(page, "sounds");
    // A skin starts silent: no cue, and every event of the puzzle and the host's two moments to voice.
    await expect(page.getByTestId("ws-cues-none")).toBeVisible();
    await expect(page.getByTestId("cue-editor")).toHaveCount(0);
    for (const moment of ["swap", "clear", "fill", "rise", "reshuffle", "start", "end"]) await expect(page.getByTestId(`voiced-${moment}`)).toBeVisible();
    await page.getByTestId("ws-cue-pick").selectOption("clear");
    await page.getByTestId("ws-cue-add").click();
    await expect(page.getByTestId("cue-clear")).toBeVisible();
    await expect(page.getByTestId("ws-cues-none")).toHaveCount(0);
    // The cue's row: its name, its shape and how long it lasts. And the count beside the heading.
    await expect(page.getByTestId("ws-cues-count")).toHaveText("1");
    await expect(page.getByTestId("cue-edit-clear")).toContainText(/\d+ ms/);
    // The open cue as the canvas draws it (ADR 0164): the skin's own copy, the row it is heard with, how long it
    // lasts of what it may, and its voices as a strip with one open.
    await expect(page.getByTestId("cue-editor")).toContainText("Swap's own copy");
    await expect(page.getByTestId("cue-probe").locator("option").first()).toHaveText("as step 1 · size 3");
    const lasts = Number(await page.getByTestId("cue-lasts").getAttribute("data-ms"));
    expect(lasts).toBeGreaterThan(0);
    expect(lasts).toBeLessThanOrEqual(400);
    await expect(page.getByTestId("cue-lasts")).toContainText("of 400 ms");
    await expect(page.getByTestId("voice-tab-0")).toHaveAttribute("aria-selected", "true");
    const voices = await page.locator("[data-testid^=voice-tab-]").count();
    await page.getByTestId(`voice-tab-${voices - 1}`).click();
    await expect(page.getByTestId(`voice-tab-${voices - 1}`)).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("voice-sound")).toHaveAttribute("data-value", /sine|triangle|air/);
    await expect(page.getByTestId("cue-whole").getByTestId("cue-level")).toBeVisible();
    await expect(page.getByTestId("cue-problems")).toHaveCount(0);
    // A voice's times are dragged or typed in milliseconds, its note is stepped along the scale, and each rule is a
    // sentence with its values set in it (ADR 0175). A drag is one step back, written when it is let go.
    await page.getByTestId("voice-tab-0").click();
    await page.getByTestId("voice-sound-sine").click();
    const note = Number(await page.getByTestId("voice-note").getAttribute("data-value"));
    await page.getByTestId(note < 15 ? "voice-note-up" : "voice-note-down").click();
    await expect(page.getByTestId("voice-note")).toHaveAttribute("data-value", String(note < 15 ? note + 1 : note - 1));
    await page.getByTestId("voice-release").fill("60");
    await expect(page.getByTestId("voice-release-slider")).toHaveValue("60");
    const starts = Number(await page.getByTestId("voice-at").inputValue());
    await page.getByTestId("voice-at-slider").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("voice-at")).toHaveValue(String(starts + 5));
    await expect(page.getByTestId("say-plays")).toHaveText(/^Plays on/);
    await page.getByTestId("voice-when-param").selectOption("size");
    await expect(page.getByTestId("say-plays")).toHaveText(/^Plays when/);
    await expect(page.getByTestId("voice-when-from")).toHaveValue("1");
    await page.getByTestId("voice-repeat-add").click();
    await expect(page.getByTestId("say-repeats")).toContainText("times");
    await expect(page.getByTestId("voice-repeat-gap")).toHaveValue("50");
    await page.getByTestId("say-repeats-remove").click();
    await expect(page.getByTestId("say-repeats")).toHaveCount(0);
    await expect(page.getByTestId("cue-whole").getByTestId("cue-cutoff-slider")).toBeVisible();
    // Undo takes each of them back, to the cue as it was copied.
    const undo = page.getByTestId("cue-undo");
    for (let n = 0; n < 12 && (await undo.isEnabled()); n++) await undo.click();
    await expect(page.getByTestId("voice-at")).toHaveValue(String(starts));
    await expect(page.getByTestId("say-plays")).toHaveText(/^Plays on/);
    const heard = await tones();
    await page.getByTestId("cue-audition").click();
    await expect.poll(tones, "Play plays the open cue").toBeGreaterThan(heard);
    // An event that plays nothing says so, and the host's two moments are marked as its own.
    await expect(page.getByTestId("voiced-clear")).toContainText("silent");
    await expect(page.getByTestId("voiced-start")).toContainText("host");
    await expect(page.getByTestId("voiced-clear")).not.toContainText("host");
    let before = await tones();
    await page.getByTestId("cue-play-clear").click();
    await expect.poll(tones, "the cue plays from the list").toBeGreaterThan(before);
    // Held by no event, it is not heard on the board.
    const first = scoringSwap(dealt.view);
    const tap = async (board: string, [x, y]: [number, number]): Promise<void> => {
      const box = (await page.getByTestId("ws-canvas").boundingBox())!;
      const g = board.split("/");
      await page.mouse.click(box.x + ((x + 0.5) * box.width) / g[0]!.length, box.y + ((y + 0.5) * box.height) / g.length);
    };
    before = await tones();
    // The board is laid again when the skin is written, and a touch that lands as it is goes nowhere: the swap
    // is made again until the board has moved. A touch left holding one cell still swaps the same pair.
    await expect(async () => {
      if ((await settled(page)).view !== dealt.view) return;
      await tap(dealt.view, first.a);
      await tap(dealt.view, first.b);
      await expect.poll(async () => (await settled(page)).view, { timeout: 2_000 }).not.toBe(dealt.view);
    }, "the swap plays").toPass({ timeout: 20_000 });
    expect(await tones()).toBe(before);
    // Named for the clear, it sounds when a line clears.
    await page.getByTestId("voiced-add-clear").selectOption("clear");
    await expect(page.getByTestId("voiced-clear-clear")).toBeVisible();
    await expect(page.getByTestId("voiced-clear")).not.toContainText("silent");
    await expect(page.getByTestId("ws-edit")).toHaveClass(/is-here/);
    const again = await settled(page);
    const next = scoringSwap(again.view);
    before = await tones();
    await tap(again.view, next.a);
    await tap(again.view, next.b);
    await expect.poll(tones, "the clear sounds its cue").toBeGreaterThan(before);
    await settled(page);
    // A voice moved breaks no rule and is the skin's; the cue removed is played by no event.
    await page.getByTestId("voice-add-tone").click();
    await expect(page.locator("[data-testid^=voice-tab-]")).toHaveCount(voices + 1);
    await expect(page.getByTestId("cue-problems")).toHaveCount(0);
    await page.getByTestId("cue-remove-clear").click();
    await expect(page.getByTestId("ws-cues-none")).toBeVisible();
    await expect(page.getByTestId("voiced-clear-clear")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
