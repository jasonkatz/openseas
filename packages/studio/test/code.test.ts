import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { stockBoard } from "@openseas/board";
import { buildBoard, boardProblems, buildParts, openProject } from "@openseas/projects";
import type { Document } from "@openseas/puzzle";
import { lineOf, starterBoard } from "../src/workspace/code/files.js";
import { boardOutline, rulesOutline } from "../src/workspace/code/outline.js";

/**
 * The code editor's own pure parts (ADR 0105, ADR 0109 decision 10): the board file a project is offered to start
 * from, and where a build's refusal points.
 */

const PUZZLES = join(import.meta.dirname, "..", "..", "..", "puzzles");
const documents = readdirSync(PUZZLES, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(PUZZLES, d.name, "puzzle.json")))
  .map((d) => JSON.parse(readFileSync(join(PUZZLES, d.name, "puzzle.json"), "utf8")) as Document);

describe("the board file a project starts from", () => {
  it.each(documents.map((d) => [d.id, d] as const))("for %s keeps a board file's rules, and builds to the stock board's own parts", (_id, doc) => {
    const text = starterBoard(doc, "Its name");
    expect(boardProblems(text)).toEqual([]);
    const built = buildBoard(text, doc);
    if ("problem" in built) throw new Error(built.problem);
    expect(built.parts.map((p) => p.name)).toEqual(stockBoard(doc).parts.map((p) => p.name));
  });

  it("is the grid alone for a document with no move a place or two can make", () => {
    const doc = { ...documents[0]!, moves: [] } as Document;
    expect(starterBoard(doc, "None")).toContain("board(document, [grid()])");
    expect(starterBoard(null, "None")).toContain('import { board, grid } from "@openseas/board";');
  });
});

describe("where a refusal points", () => {
  it("reads the line a build names, and none where it names none", () => {
    expect(lineOf("line 12 names Math.random: a rule is handed everything it may use")).toBe(12);
    expect(lineOf("the board file does not parse: Unexpectedly reached the end of input. (164:6)")).toBe(164);
    expect(lineOf("no part answers onFallback")).toBeNull();
  });
});

describe("the preview beside a file", () => {
  const files = (id: string): Record<string, string> => Object.fromEntries(readdirSync(join(PUZZLES, id)).map((n) => [n, readFileSync(join(PUZZLES, id, n), "utf8")]));
  const opened = (id: string, board?: string) => {
    const f = files(id);
    const built = buildParts(f["parts.ts"]!, JSON.parse(f["puzzle.json"]!));
    if ("problem" in built) throw new Error(built.problem);
    const text = board ?? f["board.ts"];
    return openProject(id, text === undefined ? f : { ...f, "board.ts": text }, built, undefined, text === undefined ? null : buildBoard(text, JSON.parse(f["puzzle.json"]!)));
  };

  it("says the rules as composed: the parts in order, and which part answers each hook", () => {
    const outline = rulesOutline(opened("swap"))!;
    expect(outline.parts.map((p) => p.name)).toEqual(["swap", "lines", "refill"]);
    expect(outline.parts[0]!.rule).toBeTruthy();
    const cascade = outline.hooks.find((h) => h.hook === "onCascade")!;
    expect(cascade.parts).toBe("lines, then refill");
    expect(cascade.merge).toBeTruthy();
    expect(outline.hooks.find((h) => h.hook === "onFallback")).toMatchObject({ parts: "refill", merge: null });
  });

  it("says the stock board's parts and scene for a project with no board file", () => {
    const outline = boardOutline(opened("swap"))!;
    expect(outline.own).toBe(false);
    expect(outline.parts).toEqual([
      { name: "grid", hooks: ["arrange"] },
      { name: "drag", hooks: ["arrange", "touch", "rest"] },
    ]);
    expect(outline.scene).toMatchObject({ field: { width: 6, height: 7 }, pieces: 42, zones: [] });
  });

  it("says a board file's own parts, with the canvases it paints", () => {
    const outline = boardOutline(opened("cooling"))!;
    expect(outline.own).toBe(true);
    expect(outline.parts.map((p) => p.name)).toEqual(["grid", "heat", "motion", "pairs"]);
    expect(outline.scene!.canvases).toEqual(["heat", "line"]);
  });

  it("says the stock board's for a board file that is refused", () => {
    const outline = boardOutline(opened("swap", "const now = Date.now();\n"))!;
    expect(outline.own).toBe(false);
    expect(outline.parts[0]!.name).toBe("grid");
  });
});
