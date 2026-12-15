import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { skin } from "./helpers.js";
import { SERVICE } from "./standin.js";

/**
 * The chat on a project's page (ADR 0137): the older page's chat, sat on the project's working copy. A message
 * goes to the working copy's own address and makes the copy; when the agent's turn ends the page reads the
 * copy again and shows what it wrote. The agent, its worktree and its scope are proven in
 * packages/studio-server (test/chat.test.ts), and the chat itself in chat.spec.ts.
 */

const SWAP = join(fileURLToPath(import.meta.url), "../../../../puzzles/swap");
const swapFiles = (): Record<string, string> => Object.fromEntries(readdirSync(SWAP).map((n) => [n, readFileSync(join(SWAP, n), "utf8")]));

type Item = { id: number; turn: number; at: string; kind: string } & Record<string, unknown>;
interface Standin {
  copy: { project: string; branch: string; files: Record<string, string>; from: null; pull: null; unsaved: number };
  made: boolean;
  chat: { id: string; title: string; draft: string | null; items: Item[]; running: boolean; turn: number } | null;
  sent: Array<Record<string, unknown>>;
  calls: string[];
  say(kind: string, data: Record<string, unknown>): void;
}

/** A stand-in service that keeps one working copy of Swap and one chat on it, and says a turn runs until the test ends it. */
async function service(page: Page, o: { chat: boolean }): Promise<Standin> {
  let lines = 0;
  const s: Standin = {
    copy: { project: "swap", branch: "workspace/octo/swap", files: swapFiles(), from: null, pull: null, unsaved: 0 },
    made: false,
    chat: null,
    sent: [],
    calls: [],
    say(kind, data) {
      s.chat!.items.push({ id: ++lines, turn: s.chat!.turn, at: "2026-11-30T12:00:00.000Z", kind, ...data });
    },
  };
  const cap = { spentUsd: 0, capUsd: 20 };
  const summary = () => ({ id: s.chat!.id, puzzle: "swap", title: s.chat!.title, draft: s.chat!.draft, turns: s.chat!.turn, spentUsd: 0, running: s.chat!.running, createdAt: "2026-11-30T12:00:00.000Z", updatedAt: "2026-11-30T12:00:00.000Z" });
  const state = () => ({ chat: summary(), items: s.chat!.items, busy: false, live: "", cap, draft: null });
  await page.route(`${SERVICE}/**`, async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const cors = { "Access-Control-Allow-Origin": req.headers().origin ?? "*", "Access-Control-Allow-Credentials": "true" };
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS" } });
    s.calls.push(`${req.method()} ${path}`);
    if (path === "/auth/me") return json(200, { login: "octo", signIn: true, dev: false, save: true, chat: o.chat, words: true, look: true, workspace: true });
    if (path === "/workspace" && req.method() === "GET") return json(200, { copies: s.made ? [s.copy] : [] });
    if (path === "/workspace" && req.method() === "POST") {
      s.made = true;
      return json(201, s.copy);
    }
    if (path === "/workspace/swap/chats") return json(200, { chats: s.chat ? [summary()] : [], cap, home: s.made && s.chat ? "copyhome01" : null });
    if (path === "/workspace/swap/chat" && req.method() === "POST") {
      const body = req.postDataJSON() as { chat: string | null; text: string; model: string };
      s.sent.push(body);
      // A message makes the working copy, as an edit does.
      s.made = true;
      s.chat ??= { id: "copychat01", title: body.text, draft: "copyhome01", items: [], running: false, turn: 0 };
      s.chat.turn += 1;
      s.say("user", { text: body.text, model: body.model, steer: false });
      s.chat.running = true;
      return json(202, { chat: s.chat.id });
    }
    if (path === "/chats/copychat01" && s.chat) return json(200, state());
    // The stream, as a route can answer it: the whole chat, and the connection ends. The page asks again.
    if (path === "/chats/copychat01/events" && s.chat) return route.fulfill({ status: 200, contentType: "text/event-stream", headers: cors, body: `data: ${JSON.stringify({ type: "state", state: state() })}\n\n` });
    const file = /^\/workspace\/swap\/files\/([^/]+)$/.exec(path);
    if (file && req.method() === "PUT") {
      // The worktree is one writer's: an edit waits while a turn runs.
      if (s.chat?.running) return json(409, { error: "busy" });
      s.copy.files = { ...s.copy.files, [file[1]!]: (req.postDataJSON() as { text: string }).text };
      s.copy.unsaved += 1;
      return json(200, s.copy);
    }
    return json(404, { error: "not_found" });
  });
  return s;
}

test.describe("the chat on a project's page", () => {
  test.beforeEach(() => test.skip(test.info().project.name !== "desktop", "the workspace's panels are a desktop tool"));

  test("sends a message to the working copy's agent, and shows what it wrote when its turn ends", async ({ page }) => {
    const s = await service(page, { chat: true });
    await page.goto("/projects/swap");
    const project = page.getByTestId("ws-project");
    await expect(project).toHaveAttribute("data-edit", "merged");
    const column = page.getByTestId("ws-chat");
    await expect(column).toBeVisible();
    // The chat says a working copy where the older page says a draft.
    await expect(column.locator(".chat-empty")).toContainText("this project's folder");
    await expect(page.getByTestId("ws-canvas")).toBeVisible();

    await page.getByTestId("chat-input").fill("Call it Trade.");
    await page.getByTestId("chat-send").click();
    await expect(page.getByTestId("chat-user")).toContainText("Call it Trade.");
    await expect(page.getByTestId("chat-working")).toBeVisible();
    expect(s.sent).toEqual([{ chat: null, text: "Call it Trade.", model: "sonnet", rounds: [], refusals: [] }]);

    // The agent writes the project's words in the working copy, and its turn ends.
    const words = JSON.parse(s.copy.files["words.json"]!) as Record<string, string>;
    s.copy.files = { ...s.copy.files, "words.json": `${JSON.stringify({ ...words, name: "Trade" }, null, 2)}\n` };
    s.copy.unsaved = 1;
    s.say("reply", { text: "Renamed to **Trade**." });
    s.say("turn", { status: "done", commit: "abc1234", costUsd: 0.02, reverted: false });
    s.chat!.running = false;

    await expect(page.getByTestId("chat-reply")).toContainText("Renamed to Trade.");
    await expect(page.getByTestId("chat-turn")).toContainText("a commit in the working copy");
    // The page read the working copy again: the project says its new name, and its edits stand in the copy.
    await expect(page.locator(".ws-name")).toHaveText("Trade", { timeout: 20_000 });
    await expect(project).toHaveAttribute("data-edit", "saved");
    await expect(page.getByTestId("ws-save")).toBeEnabled();

    // The panel opened wide leaves the chat under the board.
    await skin(page, "drawings");
    await page.getByTestId("ws-panel-wide").click();
    await expect(project).toHaveAttribute("data-wide", "1");
    // Once the board has flown to its place beside the panel (ADR 0138).
    await expect(async () => {
      const board = (await page.getByTestId("ws-canvas").boundingBox())!;
      const chat = (await column.boundingBox())!;
      expect(chat.y).toBeGreaterThan(board.y + board.height - 1);
    }).toPass({ timeout: 5_000 });
    await expect(page.getByTestId("chat-reply")).toBeVisible();
  });

  test("is not shown where the service runs no chat", async ({ page }) => {
    await service(page, { chat: false });
    await page.goto("/projects/swap");
    await expect(page.getByTestId("ws-canvas")).toBeVisible();
    await expect(page.getByTestId("ws-chat")).toHaveCount(0);
  });
});
