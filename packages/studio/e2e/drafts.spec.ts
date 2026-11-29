import { expect, test, type Page } from "@playwright/test";
import { SERVICE, draft, numbers, service } from "./standin.js";
import { shown } from "./helpers.js";

/**
 * Drafts kept by the service (ADR 0045). No service runs under the smoke: these tests answer for
 * it (e2e/standin.ts), as e2e/links.spec.ts does, with what the real one answers
 * (packages/studio-server holds it to the same shapes).
 */
const store = (page: Page) => page.getByTestId("draft-store");
const columns = (page: Page) => page.getByTestId("input-config.width");

/** What the page sends for a draft: its numbers, and since words (ADR 0057) those too, here none. */
const sent = (over: Parameters<typeof numbers>[0] = {}) => ({ ...numbers(over), words: { texts: {}, category: null }, look: { pieces: {}, cues: {} } });

test.describe("drafts in the service", () => {
  test.beforeEach(() => test.skip(test.info().project.name !== "desktop", "the studio is a desktop tool"));

  test("the owner's stored draft opens on a bare address, and a change is saved to it", async ({ page }) => {
    const s = await service(page, { login: "octo", drafts: [draft({ numbers: numbers({ seed: "kept-1", overrides: { width: 10 }, roundSeconds: 45 }) })] });
    await page.goto("/engines");
    await expect(store(page)).toHaveAttribute("data-status", "saved");
    await expect(columns(page)).toHaveValue("10");
    await expect(page.getByTestId("seed-input")).toHaveValue("kept-1");
    await expect(page.getByTestId("hud-time")).toHaveText("0:45");
    await expect(page.getByTestId("changed-count")).toContainText("2");
    // The service keeps it, so the address does not.
    await expect(page).toHaveURL(/\/engines$/);
    expect(s.writes).toEqual([]);

    await (await shown(page, "input-config.width")).fill("9");
    await expect(store(page)).toHaveAttribute("data-revision", "4");
    await expect(store(page)).toHaveAttribute("data-status", "saved");
    expect(s.writes).toEqual([{ call: "PUT /drafts/draftdraft", body: { numbers: sent({ seed: "kept-1", overrides: { width: 9 }, roundSeconds: 45 }), revision: 3 } }]);
    await expect(page).toHaveURL(/\/engines$/);

    // The draft follows the owner: a fresh load is on the saved numbers, and they play.
    await page.reload();
    await expect(columns(page)).toHaveValue("9");
    await page.getByTestId("play-start").click();
    await expect(page.getByTestId("engines-canvas")).toBeVisible();
  });

  test("the first change opens a draft, the home list marks it, and it is discarded only after a confirmation", async ({ page }) => {
    const s = await service(page, { login: "octo" });
    await page.goto("/engines");
    await expect(store(page)).toHaveAttribute("data-draft", "");
    await expect(page.getByTestId("draft-discard")).toHaveCount(0);
    await (await shown(page, "input-config.width")).fill("10");
    await expect(store(page)).toHaveAttribute("data-draft", "newdraft22");
    expect(s.writes).toEqual([{ call: "POST /drafts", body: { puzzle: "engines", numbers: sent({ overrides: { width: 10 } }) } }]);

    await page.goto("/legacy");
    await expect(page.getByTestId("draft-mark-engines")).toBeVisible();
    await expect(page.getByTestId("draft-mark-plating")).toHaveCount(0);

    // Reset all clears the numbers and keeps the draft.
    await page.getByTestId("tile-engines").click();
    await expect(columns(page)).toHaveValue("10");
    await (await shown(page, "reset-all")).click();
    await expect(store(page)).toHaveAttribute("data-revision", "2");
    expect(s.drafts[0]!.numbers).toEqual(numbers());

    await (await shown(page, "input-config.width")).fill("9");
    await expect(store(page)).toHaveAttribute("data-revision", "3");
    await (await shown(page, "draft-discard")).click();
    await (await shown(page, "draft-discard-no")).click();
    expect(s.drafts).toHaveLength(1);
    await (await shown(page, "draft-discard")).click();
    await (await shown(page, "draft-discard-yes")).click();
    await expect(store(page)).toHaveAttribute("data-draft", "");
    await expect(page.getByTestId("changed-count")).not.toContainText("1");
    expect(s.drafts).toEqual([]);
    await page.goto("/legacy");
    await expect(page.getByTestId("puzzle-list")).toBeVisible();
    await expect(page.getByTestId("draft-mark-engines")).toHaveCount(0);
  });

  test("a link's numbers never overwrite the stored draft unasked", async ({ page }) => {
    const s = await service(page, { login: "octo", drafts: [draft()] });
    await page.goto("/engines?c.width=9&seconds=45");
    await expect(store(page)).toHaveAttribute("data-state", "address");
    await expect(store(page)).toHaveAttribute("data-why", "link");
    // The page plays the link, and changing it saves nothing: the address goes on carrying it.
    await expect(columns(page)).toHaveValue("9");
    await (await shown(page, "input-roundSeconds")).fill("50");
    await expect(page).toHaveURL(/seconds=50/);
    await page.waitForTimeout(900);
    expect(s.writes).toEqual([]);

    await (await shown(page, "draft-open")).click();
    await expect(store(page)).toHaveAttribute("data-state", "stored");
    await expect(columns(page)).toHaveValue("10");
    await expect(page).toHaveURL(/\/engines$/);
    expect(s.writes).toEqual([]);

    await page.goto("/engines?c.width=9&seconds=45");
    await (await shown(page, "draft-keep")).click();
    await expect(store(page)).toHaveAttribute("data-state", "stored");
    await expect(page).toHaveURL(/\/engines$/);
    expect(s.writes).toEqual([{ call: "PUT /drafts/draftdraft", body: { numbers: sent({ overrides: { width: 9 }, roundSeconds: 45 }), revision: 3 } }]);
    await expect(columns(page)).toHaveValue("9");

    // An address that says what the draft already says is just the draft.
    await page.goto("/engines?c.width=9&seconds=45");
    await expect(store(page)).toHaveAttribute("data-state", "stored");
    await expect(page).toHaveURL(/\/engines$/);
  });

  test("a draft saved from somewhere else, or a service that stops answering, leaves the numbers in the address", async ({ page }) => {
    const s = await service(page, { login: "octo", drafts: [draft()] });
    await page.goto("/engines");
    await expect(columns(page)).toHaveValue("10");
    // Another page saved it meanwhile.
    s.drafts[0]!.revision = 9;
    s.drafts[0]!.numbers = numbers({ overrides: { width: 11 } });
    await (await shown(page, "input-config.width")).fill("9");
    await expect(store(page)).toHaveAttribute("data-why", "stale");
    await expect(page).toHaveURL(/c\.width=9/);
    expect(s.drafts[0]!.numbers.overrides).toEqual({ width: 11 });
    await (await shown(page, "draft-open")).click();
    await expect(columns(page)).toHaveValue("11");

    s.fail = "down";
    await (await shown(page, "input-config.width")).fill("8");
    await expect(store(page)).toHaveAttribute("data-why", "unsaved");
    await expect(page).toHaveURL(/c\.width=8/);
    // It still plays, and once the service is back the owner's word saves it.
    await page.getByTestId("play-start").click();
    await expect(page.getByTestId("engines-canvas")).toBeVisible();
    s.fail = null;
    await (await shown(page, "draft-keep")).click();
    await expect(store(page)).toHaveAttribute("data-state", "stored");
    expect(s.drafts[0]!.numbers.overrides).toEqual({ width: 8 });
  });

  test("signed out, or with the service down, the address is the draft as it always was", async ({ page }) => {
    const s = await service(page, { login: null });
    await page.goto("/engines");
    await expect(await shown(page, "sign-in-github")).toBeVisible();
    await (await shown(page, "input-config.width")).fill("10");
    await expect(page).toHaveURL(/c\.width=10/);
    await expect(store(page)).toHaveCount(0);
    expect(s.calls.filter((c) => c.includes("/drafts"))).toEqual([]);

    await page.unroute(`${SERVICE}/**`);
    await page.route(`${SERVICE}/**`, (route) => route.abort());
    await page.goto("/engines?c.width=10");
    await expect(await shown(page, "links-unreachable")).toBeVisible();
    await expect(columns(page)).toHaveValue("10");
    await (await shown(page, "input-config.width")).fill("9");
    await expect(page).toHaveURL(/c\.width=9/);
    await expect(store(page)).toHaveCount(0);
    await page.getByTestId("play-start").click();
    await expect(page.getByTestId("engines-canvas")).toBeVisible();
    await page.goto("/legacy");
    await expect(page.getByTestId("tile-engines")).toBeVisible();
  });

  test("signing out puts the stored draft's numbers back in the address", async ({ page }) => {
    await service(page, { login: "octo", drafts: [draft()] });
    await page.goto("/engines");
    await expect(columns(page)).toHaveValue("10");
    await (await shown(page, "sign-out")).click();
    await expect(store(page)).toHaveCount(0);
    await expect(page).toHaveURL(/c\.width=10/);
    await expect(columns(page)).toHaveValue("10");
  });
});

test("a /play page asks the service nothing, whoever is signed in", async ({ page }) => {
  const s = await service(page, { login: "octo", drafts: [draft()] });
  await page.goto("/play/engines?c.width=9");
  await expect(page.getByTestId("play")).toBeVisible();
  await page.getByTestId("play-start").click();
  await expect(page.getByTestId("engines-canvas")).toBeVisible();
  expect(s.calls).toEqual([]);
});
