import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Once the board settles, what the canvas draws must be the engine's board, piece for piece. Both
 * attributes are read in one evaluation so a board that advances on a clock cannot change between
 * the reads, and so a slow CI runner spends one round trip per poll, not two.
 */
export async function expectViewMatchesState(page: Page, puzzle: string): Promise<void> {
  await expect(async () => {
    const [want, shown] = await page.evaluate(
      (id) => [
        document.querySelector(`[data-testid="${id}-board"]`)?.getAttribute("data-board") ?? null,
        document.querySelector(`[data-testid="${id}-canvas"]`)?.getAttribute("data-view") ?? null,
      ],
      puzzle,
    );
    expect(want).toBeTruthy();
    expect(shown).toBe(want);
  }).toPass({ timeout: 15_000 });
}

/** Where a kit board's grid sits on the page, from the `data-geom` its canvas publishes: the origin and the cell size in page pixels. */
export async function boardGeom(page: Page, puzzle: string): Promise<{ ox: number; oy: number; cell: number }> {
  const canvas = page.getByTestId(`${puzzle}-canvas`);
  await expect(canvas).toHaveAttribute("data-geom", /^-?\d+,-?\d+,[\d.]+$/);
  const [gx, gy, cell] = ((await canvas.getAttribute("data-geom")) ?? "").split(",").map(Number) as [number, number, number];
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas box");
  return { ox: box.x + gx, oy: box.y + gy, cell };
}

/**
 * The studio shows one mode's panel and one menu at a time (ADR 0056), and keeps the rest in the
 * page out of sight. Bring forward whatever holds this control, the mode on the rail or the menu
 * off the top bar, and hand the control back to act on.
 */
export async function shown(page: Page, testId: string): Promise<Locator> {
  const control = page.getByTestId(testId).first();
  await control.waitFor({ state: "attached" });
  if (await control.isVisible()) return control;
  const held = await control.evaluate((el) => ({
    mode: el.closest("[data-mode-panel]")?.getAttribute("data-mode-panel") ?? null,
    menu: el.closest("[data-menu]")?.getAttribute("data-menu") ?? null,
  }));
  if (held.mode) await page.getByTestId(`tab-${held.mode}`).click();
  if (held.menu) await page.locator(`.menu:has(> [data-menu="${held.menu}"]) [aria-haspopup]`).click();
  return control;
}

/**
 * Every board draws its pieces in code (ADR 0062). Started before the page opens, so it hears every
 * request and error; `check` then proves the board says its pieces are drawn, names no atlas, asks
 * the network for no image, shows the engine's board, and survives a resize. Each board's own
 * "plays alone" test runs it once its canvas shows, before it plays.
 */
export function watchDrawn(page: Page, puzzle: string): { check: () => Promise<void> } {
  const errors: string[] = [];
  const images: string[] = [];
  page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
  page.on("request", (r) => {
    // A legend's pictogram is a data URL the page made itself: only what is asked of the network counts.
    if (r.resourceType() === "image" && /^https?:/.test(r.url())) images.push(r.url());
  });
  return {
    async check() {
      const canvas = page.getByTestId(`${puzzle}-canvas`);
      await expect(canvas).toBeVisible();
      await expect(canvas).toHaveAttribute("data-view", /.+/);
      await expect(canvas).toHaveAttribute("data-pieces", "drawn");
      // No board names an atlas any more.
      await expect(canvas).not.toHaveAttribute("data-sprite-atlas");
      await expectViewMatchesState(page, puzzle);
      // A new size bakes every piece again. A sprite left on a texture the resize destroyed throws
      // when it is next drawn, so resize twice and give the board frames to draw in.
      const viewport = page.viewportSize()!;
      for (const by of [12, 120, 0]) {
        await page.setViewportSize({ width: viewport.width - by, height: viewport.height - by });
        await page.waitForTimeout(250);
      }
      await expect(canvas).toBeVisible();
      await expectViewMatchesState(page, puzzle);
      expect(images).toEqual([]);
      expect(errors).toEqual([]);
    },
  };
}
