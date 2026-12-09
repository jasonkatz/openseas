import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { shapeProblems, type Document } from "@openseas/puzzle";
import { FIRST_TICK_MS, wholeFrom, withEnding, withGesture, withGrid, withLogLimit, withShape, withTeaching, withTempo, withTick, withVerb } from "../src/workspace/docEdit.js";

/** What a chapter changes of a document in its place (ADR 0157): each edit keeps the document's shape, and changes only what it names. */

const PUZZLES = join(fileURLToPath(import.meta.url), "../../../../puzzles");
const FOLDERS = readdirSync(PUZZLES).filter((n) => statSync(join(PUZZLES, n)).isDirectory() && n !== "node_modules");
const read = (id: string): Document => JSON.parse(readFileSync(join(PUZZLES, id, "puzzle.json"), "utf8")) as Document;
const swap = read("swap");
const gunnery = read("gunnery");
const navigation = read("navigation");

/** The keys of a document an edit touched. */
const touched = (was: Document, now: Document): string[] => (Object.keys(was) as (keyof Document)[]).filter((k) => JSON.stringify(was[k]) !== JSON.stringify(now[k]));

describe("an edit to what a document fixes by itself", () => {
  it("sets the tempo ticking with a first tick, and still with none", () => {
    const ticking = withTempo(swap, "ticking");
    expect(ticking.round.tempo).toEqual({ kind: "ticking", tickMs: FIRST_TICK_MS });
    expect(withTempo(ticking, "still").round.tempo).toEqual({ kind: "still" });
    expect(withTempo(swap, "still")).toBe(swap);
    expect(withTick(gunnery, 150).round.tempo).toEqual({ kind: "ticking", tickMs: 150 });
    expect(withTick(swap, 150)).toBe(swap);
  });

  it("changes what an ending counts, the log cap, the verb and a move's gesture, and nothing else", () => {
    const end = swap.round.ends[0]!;
    const other = end.by === "budget" ? "clock" : "budget";
    expect(withEnding(swap, end.id, other).round.ends[0]).toEqual({ ...end, by: other });
    expect(withEnding(swap, "no-such", other)).toBe(swap);
    expect(withLogLimit(swap, 12).round.logLimit).toBe(12);
    expect(touched(swap, withLogLimit(swap, 12))).toEqual(["round"]);
    const second = gunnery.moves.find((m) => m.id !== gunnery.verb)!;
    expect(withVerb(gunnery, second.id).verb).toBe(second.id);
    expect(withVerb(gunnery, "no-such")).toBe(gunnery);
    expect(withGesture(swap, swap.moves[0]!.id, "hold").moves[0]!.gesture).toBe("hold");
    expect(touched(swap, withGesture(swap, swap.moves[0]!.id, "hold"))).toEqual(["moves"]);
  });

  it("turns preview and hint on and off, each alone", () => {
    expect(withTeaching(swap, { preview: true }).teaching).toEqual({ preview: true, hint: swap.teaching.hint });
    expect(withTeaching(swap, { hint: swap.teaching.hint })).toBe(swap);
  });

  it("changes a grid to rings and back on the same two numbers, and a grid's touch and rim", () => {
    if (swap.board.shape !== "grid") throw new Error("Swap is a grid");
    const rings = withShape(swap, "rings");
    expect(rings.board).toEqual({ shape: "rings", rings: swap.board.height, sectors: swap.board.width });
    expect(withShape(rings, "grid").board).toEqual({ shape: "grid", width: swap.board.width, height: swap.board.height, touch: 4, rim: false });
    expect(withGrid(swap, { touch: 8 }).board).toMatchObject({ touch: 8, rim: swap.board.rim });
    expect(withGrid(swap, { rim: !swap.board.rim }).board).toMatchObject({ rim: !swap.board.rim });
    expect(withGrid(navigation, { touch: 8 })).toBe(navigation);
  });

  it("reads a whole number of one or more, and nothing else", () => {
    expect(wholeFrom(" 40 ")).toBe(40);
    for (const no of ["", "0", "-3", "1.5", "ten"]) expect(wholeFrom(no)).toBeNull();
  });
});

describe.each(FOLDERS)("%s edited in its place", (id) => {
  const doc = read(id);

  it("is still a puzzle document after every edit", () => {
    const edits: Document[] = [
      withTempo(doc, doc.round.tempo.kind === "still" ? "ticking" : "still"),
      withTick(doc, 77),
      ...doc.round.ends.map((e) => withEnding(doc, e.id, e.by === "budget" ? "clock" : "budget")),
      withLogLimit(doc, 9),
      ...doc.moves.flatMap((m) => [withVerb(doc, m.id), withGesture(doc, m.id, m.gesture === "tap" ? "hold" : "tap")]),
      withTeaching(doc, { preview: !doc.teaching.preview, hint: !doc.teaching.hint }),
      withShape(doc, doc.board.shape === "grid" ? "rings" : "grid"),
      withGrid(doc, { touch: 8, rim: true }),
    ];
    for (const next of edits) expect(shapeProblems(next)).toEqual([]);
  });
});
