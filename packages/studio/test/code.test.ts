import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { stockBoard } from "@openseas/board";
import { buildBoard, boardProblems } from "@openseas/projects";
import type { Document } from "@openseas/puzzle";
import { lineOf, starterBoard } from "../src/workspace/code/files.js";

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
