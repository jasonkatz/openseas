/**
 * The workspace's working copies (ADR 0102), against a real `git` and two stand-ins: a bare repository on
 * this disk for the remote, and a forge that records what GitHub would have been asked. No database: a
 * working copy is a branch and nothing else.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createLogger } from "../src/log.js";
import type { Forge } from "../src/save/forge.js";
import { createRepo } from "../src/save/repo.js";
import { WorkspaceRefused, createWorkspace, type Workspace } from "../src/workspace/workspace.js";

const ROOT = join(fileURLToPath(import.meta.url), "../../../..");
/** A folder of the real repository, as files, so the stand-in remote holds what the real one does. */
const real = (dir: string): Record<string, string> => Object.fromEntries(readdirSync(join(ROOT, dir)).map((n) => [n, readFileSync(join(ROOT, dir, n), "utf8")]));

describe("the workspace", () => {
  const tmp = mkdtempSync(join(tmpdir(), "studio-workspace-"));
  const origin = join(tmp, "origin.git");
  const seed = join(tmp, "seed");
  const git = (cwd: string, ...args: string[]): string =>
    execFileSync("git", args, { cwd, encoding: "utf8", env: { PATH: process.env.PATH, HOME: tmp, GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } }).trim();
  const remote = (branch: string, path: string): string => git(origin, "show", `${branch}:${path}`);
  const remoteLog = (branch: string): string[] => git(origin, "log", "--format=%s", branch).split("\n");
  const hasRemote = (branch: string): boolean => git(origin, "branch", "--list", branch) !== "";

  const gh = { opened: [] as Array<{ head: string; title: string; body: string }>, described: [] as number[], closed: [] as number[], open: new Map<string, { number: number; url: string }>() };
  const forge: Forge = {
    token: async () => "unused",
    openPull: async (o) => {
      gh.opened.push(o);
      const pull = { number: 200 + gh.opened.length, url: `https://github.test/pull/${200 + gh.opened.length}` };
      gh.open.set(o.head, pull);
      return pull;
    },
    findPull: async (head) => gh.open.get(head) ?? null,
    pullState: async () => "open",
    describePull: async (n) => void gh.described.push(n),
    closePull: async (n) => {
      gh.closed.push(n);
      for (const [head, p] of gh.open) if (p.number === n) gh.open.delete(head);
    },
  };
  let ws: Workspace;

  beforeAll(() => {
    git(tmp, "init", "--quiet", "--bare", "-b", "main", origin);
    git(tmp, "clone", "--quiet", origin, seed);
    for (const [dir, files] of [["puzzles/swap", real("puzzles/swap")], ["packages/projects/starter", real("packages/projects/starter")]] as const) {
      mkdirSync(join(seed, dir), { recursive: true });
      for (const [name, text] of Object.entries(files)) writeFileSync(join(seed, dir, name), text);
    }
    git(seed, "add", "--all");
    git(seed, "commit", "--quiet", "-m", "projects");
    git(seed, "push", "--quiet", "origin", "HEAD:main");
    const repo = createRepo({ dir: join(tmp, "volume"), url: origin, base: "main", author: { name: "studio", email: "studio@test" }, token: async () => null, log: createLogger("silent", false) });
    ws = createWorkspace({ repo, forge, base: "main", studioOrigin: "https://studio.test", log: createLogger("silent", false) });
  });
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));

  it("keeps no working copy for anyone until a first change", async () => {
    expect(await ws.list("Octo")).toEqual([]);
  });

  it("opens a working copy of a merged project as it stands, every file of its folder", async () => {
    const copy = await ws.open("Octo", "swap");
    expect(copy.branch).toBe("workspace/octo/swap");
    expect(Object.keys(copy.files).sort()).toEqual(["design.md", "parts.ts", "puzzle.json", "skin.json", "words.json"]);
    expect(copy.files["puzzle.json"]).toBe(real("puzzles/swap")["puzzle.json"]);
    expect(copy.unsaved).toBe(0);
    expect(copy.pull).toBeNull();
    expect((await ws.list("octo")).map((c) => c.project)).toEqual(["swap"]);
  });

  it("writes each edit as one commit, at once, and says how many are not saved", async () => {
    const doc = JSON.parse(real("puzzles/swap")["puzzle.json"]!) as { settings: Array<{ id: string; default: unknown }> };
    doc.settings.find((s) => s.id === "moves")!.default = 25;
    const copy = await ws.write("Octo", "swap", "puzzle.json", `${JSON.stringify(doc, null, 2)}\n`, "moves: 20 -> 25");
    expect(JSON.parse(copy.files["puzzle.json"]!).settings.find((s: { id: string }) => s.id === "moves").default).toBe(25);
    expect(copy.unsaved).toBe(1);
    expect((await ws.write("Octo", "swap", "words.json", '{"name":"Swap!"}\n')).unsaved).toBe(2);
  });

  it("writes the parts file the code editor sends, and refuses a file the workspace does not write, and a document that is not JSON", async () => {
    expect((await ws.write("Octo", "swap", "parts.ts", "export default 1\n", "parts.ts edited")).files["parts.ts"]).toBe("export default 1\n");
    await expect(ws.write("Octo", "swap", "design.md" as never, "# Swap")).rejects.toMatchObject({ code: "bad_request" });
    await expect(ws.write("Octo", "swap", "puzzle.json", "{")).rejects.toBeInstanceOf(WorkspaceRefused);
    await expect(ws.write("Octo", "nothing", "puzzle.json", "{}")).rejects.toMatchObject({ code: "not_found" });
  });

  it("saves to a draft pull request, and a later Save brings the same one up to date", async () => {
    const pull = await ws.save("Octo", "swap");
    expect(pull.number).toBe(201);
    expect(gh.opened[0]!.head).toBe("workspace/octo/swap");
    expect(gh.opened[0]!.body).toContain("puzzles/swap/puzzle.json");
    expect(gh.opened[0]!.body).toContain("https://studio.test/projects/swap");
    expect(remoteLog("workspace/octo/swap").slice(0, 3)).toEqual(["Edit swap: parts.ts edited", "Edit swap's words.json", "Edit swap: moves: 20 -> 25"]);
    const [copy] = await ws.list("Octo");
    expect(copy!.unsaved).toBe(0);
    expect(copy!.pull).toEqual(pull);

    await ws.write("Octo", "swap", "words.json", '{"name":"Swap again"}\n');
    expect(await ws.save("Octo", "swap")).toEqual(pull);
    expect(gh.opened).toHaveLength(1);
    expect(gh.described).toEqual([201]);
    expect(JSON.parse(remote("workspace/octo/swap", "puzzles/swap/words.json")).name).toBe("Swap again");
    await expect(ws.save("Octo", "swap")).resolves.toEqual(pull);
  });

  it("starts a new project as a copy of another under a free id, renamed and without witness rounds", async () => {
    const copy = await ws.open("Octo", "swap-two", "swap");
    expect(JSON.parse(copy.files["puzzle.json"]!).id).toBe("swap-two");
    expect(copy.files["parts.ts"]).toBe(real("puzzles/swap")["parts.ts"]);
    expect(copy.from).toBe("swap");
    expect(copy.unsaved).toBe(1);
    await expect(ws.open("Octo", "swap", "swap")).rejects.toMatchObject({ code: "conflict" });
    await expect(ws.open("Octo", "swap-two", "swap")).rejects.toMatchObject({ code: "conflict" });
    await expect(ws.open("Octo", "never", "nowhere")).rejects.toMatchObject({ code: "not_found" });
    await expect(ws.open("Octo", "Bad Id", "swap")).rejects.toMatchObject({ code: "bad_request" });
  });

  it("starts a new project from the stock starter", async () => {
    const copy = await ws.open("Octo", "mine", "starter");
    expect(JSON.parse(copy.files["puzzle.json"]!).id).toBe("mine");
    expect(JSON.parse(copy.files["words.json"]!).name).toBe("New puzzle");
  });

  it("keeps each person's working copy their own", async () => {
    expect((await ws.list("someone")).map((c) => c.project)).toEqual([]);
    await ws.open("someone", "swap");
    expect((await ws.list("someone"))[0]!.files["words.json"]).toBe(real("puzzles/swap")["words.json"]);
  });

  it("discards a working copy: its pull request closed and its branch gone", async () => {
    await ws.discard("Octo", "swap");
    expect(gh.closed).toEqual([201]);
    expect(hasRemote("workspace/octo/swap")).toBe(false);
    expect((await ws.list("Octo")).map((c) => c.project).sort()).toEqual(["mine", "swap-two"]);
  });
});
