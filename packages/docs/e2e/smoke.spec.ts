import { expect, test, type Page } from "@playwright/test";
import { PUZZLE_IDS } from "@openseas/engine";
// The pages of prose are listed here, not imported: their module reads Markdown files, which only Vite can load.
const PROSE_PAGES = [
  { path: "/guides", title: "Getting started" },
  { path: "/reference", title: "Reference" },

  { path: "/guides/quickstart", title: "Quickstart" },
  { path: "/guides/tune", title: "Tune" },
  { path: "/guides/own-rule", title: "Write a rule" },
  { path: "/guides/depth", title: "Add depth" },
  { path: "/guides/seats", title: "Seat more players" },
  { path: "/guides/write-a-puzzle", title: "The whole thing" },
  { path: "/guides/ship", title: "Ship it" },
  { path: "/guides/paths", title: "Paths, in full" },
  { path: "/guides/rules", title: "Writing rules" },
  { path: "/guides/board", title: "Drawing the board" },
];
import { DOMAIN_PAGES, domainPath } from "../src/domain/pages.js";

/**
 * Smoke: the site builds, its four areas open from the front page, every page of the domain, the
 * guides and the reference renders, every puzzle's page renders with its pictures loaded, old
 * addresses lead to new ones, and nothing spills sideways.
 */

const fits = (page: Page): Promise<boolean> => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

/** Opens the side list where it is a drawer, as on a phone. */
async function openNav(page: Page): Promise<void> {
  const menu = page.getByTestId("open-menu");
  if (await menu.isVisible()) await menu.click();
}

test("the front page leads to all four areas", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Puzzles, from the rules up" })).toBeVisible();
  for (const area of ["domain", "guides", "reference", "puzzles"]) {
    await expect(page.getByTestId(`card-${area}`)).toBeVisible();
    await expect(page.getByTestId(`area-${area}`).first()).toBeAttached();
  }
  expect(await fits(page)).toBe(true);
  await page.getByTestId("start").click();
  await expect(page).toHaveURL(/\/domain$/);
  await expect(page.getByRole("heading", { level: 1, name: "What a puzzle is" })).toBeVisible();
  await page.getByTestId("brand").click();
  await expect(page).toHaveURL(/\/$/);
});

test("the domain section reads from page to page", async ({ page }) => {
  await page.goto("/domain");
  await openNav(page);
  await page.getByTestId("side-nav").getByRole("link", { name: "The round" }).click();
  await expect(page).toHaveURL(/\/domain\/round$/);
  await expect(page.getByRole("heading", { level: 1, name: "The round" })).toBeVisible();
  // A link inside the guide leads to the page its heading is on.
  await page.getByRole("link", { name: "The deal" }).first().click();
  await expect(page).toHaveURL(/\/domain\/deal$/);
  await page.getByTestId("pager-next").click();
  await expect(page).toHaveURL(/\/domain\/sides$/);
});

for (const p of DOMAIN_PAGES) {
  test(`the domain page "${p.title}" renders`, async ({ page }) => {
    await page.goto(domainPath(p.slug));
    await expect(page.getByRole("heading", { level: 1, name: p.title })).toBeVisible();
    await expect(page.locator(".prose")).toContainText(/\w{4}/);
    expect(await fits(page)).toBe(true);
  });
}

for (const p of PROSE_PAGES) {
  test(`the page "${p.title}" renders`, async ({ page }) => {
    await page.goto(p.path);
    await expect(page.getByRole("heading", { level: 1, name: p.title })).toBeVisible();
    await expect(page.locator(".prose h2").first()).toBeVisible();
    expect(await fits(page)).toBe(true);
  });
}

// The reference is listed here for the same reason: the three objects, and how many objects each holds.
const OBJECTS = [
  { root: "puzzle", sections: 28 },
  { root: "skin", sections: 6 },
  { root: "theme", sections: 6 },
];

for (const o of OBJECTS) {
  test(`the ${o.root} object is one page, with a section for every object inside it`, async ({ page }) => {
    await page.goto(`/reference/${o.root}`);
    await expect(page.getByTestId(`ref-${o.root}`)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(o.root);
    expect(await fits(page)).toBe(true);
    const sections = page.locator(".ref-section");
    expect(await sections.count()).toBe(o.sections);
    // Its table of contents leads to every section.
    for (const id of await sections.evaluateAll((els) => els.map((e) => e.id))) await expect(page.getByTestId("ref-toc").locator(`a[href="#${id}"]`)).toHaveCount(1);
    // Every section has its fields and an example beside them, and no two things on the page share an anchor.
    expect(await sections.filter({ has: page.getByTestId("ref-fields") }).filter({ has: page.locator(".ref-side .code") }).count()).toBe(o.sections);
    const twice = await page.evaluate(() => {
      const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
      return ids.filter((id, i) => ids.indexOf(id) !== i);
    });
    expect(twice).toEqual([]);
    // An address under the object has no page.
    await page.goto(`/reference/${o.root}/nope`);
    await expect(page.getByTestId("not-found")).toBeVisible();
  });
}

test("an object's page names every value an enum takes, and opens at a field", async ({ page }) => {
  await page.goto("/reference/puzzle#round-tempo-kind");
  const field = page.locator("#round-tempo-kind");
  await expect(field).toBeInViewport();
  for (const value of ["still", "ticking"]) await expect(field.locator(".values")).toContainText(value);
  await page.goto("/reference/types");
  await expect(page.getByTestId("ref-types")).toBeVisible();
  expect(await fits(page)).toBe(true);
});

test("the search finds a field of the reference", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("open-search").click();
  await page.getByTestId("search").getByRole("searchbox").fill("logLimit");
  await expect(page.getByTestId("search-hit").first()).toContainText("logLimit");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/reference\/puzzle#round-loglimit$/);
  await expect(page.locator("#round-loglimit")).toBeInViewport();
});

test("the glossary narrows as it is typed into", async ({ page }) => {
  await page.goto("/domain/glossary");
  const all = await page.getByTestId("term").count();
  expect(all).toBeGreaterThan(100);
  await page.getByTestId("glossary-filter").fill("tally");
  await expect(page.getByTestId("term").first()).toContainText("Tally");
  expect(await page.getByTestId("term").count()).toBeLessThan(all);
});

test("an address with an anchor opens at its heading", async ({ page }) => {
  await page.goto("/guides/rules#the-loop");
  await expect(page.locator("#the-loop")).toBeInViewport();
});

// The rules SDK is listed here as the reference is: its three objects, and how many members each writes out in full.
const SDK = [
  { root: "hooks", sections: 22 },
  { root: "view", sections: 7 },
  { root: "context", sections: 2 },
  // The board SDK: a part's four hooks, and the members of its context written out in full, a zone and a switch among
  // them (ADR 0173).
  { root: "board", sections: 4 },
  { root: "board-context", sections: 7 },
];

for (const o of SDK) {
  test(`the SDK's ${o.root} page is one page, with a section and a signature for each member`, async ({ page }) => {
    await page.goto(`/reference/${o.root}`);
    await expect(page.getByTestId(`sdk-${o.root}`)).toBeVisible();
    expect(await fits(page)).toBe(true);
    const sections = page.locator(".ref-section");
    expect(await sections.count()).toBe(o.sections);
    const names = await page.getByTestId("sdk-child").evaluateAll((as) => as.map((a) => a.textContent!));
    for (const name of names) await expect(page.getByTestId(`sdk-${o.root}-${name}`).locator(".sig").first()).toContainText(name);
    const twice = await page.evaluate(() => {
      const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
      return ids.filter((id, i) => ids.indexOf(id) !== i);
    });
    expect(twice).toEqual([]);
    await page.goto(`/reference/${o.root}/nope`);
    await expect(page.getByTestId("not-found")).toBeVisible();
  });
}

test("a hook's section says when it is asked, what it is given and what each answer means", async ({ page }) => {
  await page.goto("/reference/hooks#canmove");
  const hook = page.getByTestId("sdk-hooks-canMove");
  await expect(hook).toBeInViewport();
  await expect(hook.getByTestId("sdk-stage")).toContainText("Check");
  await expect(hook.getByTestId("sdk-params")).toContainText("View<P, S>");
  for (const value of ["null", "string"]) await expect(hook.getByTestId("sdk-returns").locator(".values")).toContainText(value);
  // A name in a signature leads to where it is defined.
  await hook.locator(".sig").first().getByRole("link", { name: "Move", exact: true }).click();
  await expect(page).toHaveURL(/\/reference\/sdk#move$/);
  await expect(page.locator("#move")).toBeInViewport();
});

test("an event's builder is defined in the section of emit, and the SDK's types on one page", async ({ page }) => {
  await page.goto("/reference/context#e-arrive");
  await expect(page.locator("#e-arrive")).toBeInViewport();
  await expect(page.locator("#e-arrive .values")).toContainText("in place");
  expect(await page.getByTestId("sdk-context-emit").getByTestId("sdk-inner").count()).toBe(15);
  await page.goto("/reference/sdk");
  await expect(page.getByTestId("sdk-types")).toBeVisible();
  expect(await page.getByTestId("sdk-type").count()).toBeGreaterThan(25);
  expect(await fits(page)).toBe(true);
});

test("the search finds a hook and opens it", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("open-search").click();
  await page.getByTestId("search").getByRole("searchbox").fill("onMoveEnd");
  await expect(page.getByTestId("search-hit").first()).toContainText("onMoveEnd");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/reference\/hooks#onmoveend$/);
  await expect(page.getByTestId("search")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 3, name: "onMoveEnd", exact: true })).toBeInViewport();
});

test("the puzzles list every puzzle and link to Cooling", async ({ page }) => {
  await page.goto("/puzzles");
  await expect(page.getByRole("heading", { level: 1, name: "Puzzles" })).toBeVisible();
  for (const id of PUZZLE_IDS) await expect(page.getByTestId(`puzzle-${id}`)).toBeVisible();
  await page.getByTestId("puzzle-cooling").click();
  await expect(page).toHaveURL(/\/puzzles\/cooling$/);
  await expect(page.getByRole("heading", { level: 1, name: "Cooling" })).toBeVisible();
  await page.getByTestId("back-home").click();
  await expect(page).toHaveURL(/\/puzzles$/);
});

for (const id of PUZZLE_IDS) {
  test(`the ${id} guide renders every rung and loads its pictures`, async ({ page }) => {
    await page.goto(`/puzzles/${id}`);
    await expect(page.getByTestId(`guide-page-${id}`)).toBeVisible();
    for (const level of ["beginner", "intermediate", "advanced", "expert"]) {
      await page.getByTestId(`level-${level}`).click();
      await expect(page.getByTestId(`level-${level}`)).toHaveAttribute("aria-selected", "true");
      await expect(page.getByTestId("rung").locator(".tip").first()).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`#${level}$`));
    }
    // Every picture on the page is a real file: a still decodes, a clip's poster and source answer.
    const broken = await page.evaluate(async () => {
      const urls = [
        ...[...document.querySelectorAll("img")].map((i) => i.src),
        ...[...document.querySelectorAll("video")].flatMap((v) => [v.src, v.poster]),
      ];
      const bad: string[] = [];
      for (const url of urls) {
        const res = await fetch(url);
        const type = res.headers.get("content-type") ?? "";
        if (!res.ok || !/^(image|video)\//.test(type)) bad.push(url);
      }
      return bad;
    });
    expect(broken).toEqual([]);
    // Nothing spills sideways on a phone.
    expect(await fits(page)).toBe(true);
  });
}

test("a puzzle's old addresses lead to its new one", async ({ page }) => {
  for (const old of ["/cooling#expert", "/guides/cooling#expert"]) {
    await page.goto(old);
    await expect(page).toHaveURL(/\/puzzles\/cooling#expert$/);
    await expect(page.getByTestId("level-expert")).toHaveAttribute("aria-selected", "true");
  }
});

test("the old API addresses lead to the guides and the reference", async ({ page }) => {
  await page.goto("/api");
  await expect(page).toHaveURL(/\/guides$/);
  await page.goto("/api/tune");
  await expect(page).toHaveURL(/\/guides\/tune$/);
  await page.goto("/api/hooks#canmove");
  await expect(page).toHaveURL(/\/reference\/hooks#canmove$/);
  await expect(page.getByRole("heading", { level: 3, name: "canMove", exact: true })).toBeInViewport();
  await page.goto("/api/puzzle#round");
  await expect(page).toHaveURL(/\/reference\/puzzle#round$/);
});

test("the reference lists only the documents and the SDK", async ({ page }) => {
  await page.goto("/reference");
  await openNav(page);
  const nav = page.getByTestId("side-nav");
  for (const name of ["Overview", "Types", "Types and functions"]) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  for (const name of ["Quickstart", "Tune", "Writing rules"]) await expect(nav.getByRole("link", { name, exact: true })).toHaveCount(0);
});

test("an address with no page says so", async ({ page }) => {
  await page.goto("/nope");
  await expect(page.getByTestId("not-found")).toBeVisible();
  await page.goto("/domain/nope");
  await expect(page.getByTestId("not-found")).toBeVisible();
});

test("a board hook's section defines what it is handed, and a name in it leads to the board SDK's own types", async ({ page }) => {
  await page.goto("/reference/board#play");
  const hook = page.getByTestId("sdk-board-play");
  await expect(hook).toBeInViewport();
  await expect(hook.getByTestId("sdk-params")).toContainText("Playback");
  for (const value of ["boolean", "void"]) await expect(hook.getByTestId("sdk-returns").locator(".values")).toContainText(value);
  // A board hook is asked outside the rules' loop, so it names no stage of it.
  await expect(hook.getByTestId("sdk-stage")).toHaveCount(0);
  expect(await hook.getByTestId("sdk-inner").count()).toBe(7);
  await page.goto("/reference/board#playback-changes");
  await expect(page.locator("#playback-changes")).toBeInViewport();
  // An event is the board SDK's own shape, not the rules SDK's.
  await page.goto("/reference/board#play");
  await hook.locator(".sig").first().getByRole("link", { name: "Event", exact: true }).click();
  await expect(page).toHaveURL(/\/reference\/board-sdk#event$/);
  await expect(page.locator("#event")).toBeInViewport();
  await expect(page.getByTestId("board-types")).toBeVisible();
  expect(await page.getByTestId("sdk-function").count()).toBe(8);
  expect(await page.getByTestId("sdk-type").count()).toBeGreaterThan(25);
  expect(await fits(page)).toBe(true);
});

test("the board guide leads into the board SDK's reference", async ({ page }) => {
  await page.goto("/guides/board");
  await expect(page.getByRole("heading", { level: 1, name: "Drawing the board" })).toBeVisible();
  await page.getByRole("link", { name: "arrange", exact: true }).first().click();
  await expect(page).toHaveURL(/\/reference\/board#arrange$/);
  await expect(page.getByTestId("sdk-board-arrange")).toBeInViewport();
  expect(await fits(page)).toBe(true);
});
