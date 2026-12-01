// The document's shape (ADR 0145): written once, and what a value is held to before anything reads it as a document.
import { describe, expect, it } from "vitest";
import { DOCUMENT, budget, expand, grid, lines, puzzle, refill, rules, shapeProblems, swap, type Document, type Shape } from "../src/index.js";
import gunnery from "../examples/gunnery.puzzle.js";
import navigation from "../examples/navigation.puzzle.js";
import paths from "../examples/paths.puzzle.js";

const made = puzzle("swap", { board: grid(6, 7), pieces: 5, parts: [swap(), lines(3), refill()], ends: budget(20) });
const doc = JSON.parse(expand(made)) as Document;
const off = (change: (d: any) => void): string[] => {
  const d = JSON.parse(expand(made));
  change(d);
  return shapeProblems(d);
};

describe("the document's shape", () => {
  it("is the shape of what puzzle() writes out: on a grid, on rings, ticking and in stages", () => {
    for (const p of [made, paths, gunnery, navigation]) expect(shapeProblems(JSON.parse(expand(p))), p.document.id).toEqual([]);
  });

  it("names a key that is missing, and one no document has", () => {
    expect(off((d) => delete d.verb)).toEqual(["the document has no verb"]);
    expect(off((d) => (d.vreb = "swap"))).toEqual(["the document has the key vreb, which no document has"]);
    expect(off((d) => delete d.round.logLimit)).toEqual(["round has no logLimit"]);
    expect(off((d) => (d.settings[0].deafult = 3))).toEqual([`settings[${doc.settings[0]!.id}] has the key deafult, which no document has`]);
  });

  it("names a value of the wrong kind, by where it is and what it must be", () => {
    expect(off((d) => (d.round.logLimit = "400"))).toEqual([`round.logLimit is "400", and must be a whole number`]);
    expect(off((d) => (d.round.logLimit = 1.5))).toEqual(["round.logLimit is 1.5, and must be a whole number"]);
    expect(off((d) => (d.teaching.hint = null))).toEqual(["teaching.hint is null, and must be true or false"]);
    expect(off((d) => (d.settings[0].group = "look"))).toEqual([`settings[${doc.settings[0]!.id}].group is "look", and must be one of "board", "deal", "tempo", "scoring"`]);
    expect(off((d) => (d.moves = {}))).toEqual(["moves is an object, and must be a list"]);
    expect(off((d) => (d.events[0].step = false))).toEqual([`events[${doc.events[0]!.id}].step is false, and must be true`]);
  });

  it("says what is wrong inside a value that may take more than one shape, by the nearest of them", () => {
    expect(off((d) => (d.board.touch = 6))).toEqual(["board.touch is 6, and must be one of 4, 8"]);
    expect(off((d) => (d.round.tempo = { kind: "ticking" }))).toEqual(["round.tempo has no tickMs"]);
    expect(off((d) => (d.round.tempo = 200))).toEqual(["round.tempo is 200, and must be an object"]);
    expect(off((d) => (d.settings[0].default = "7"))).toEqual([`settings[${doc.settings[0]!.id}].default is "7", and must be a number or true or false or a list`]);
  });

  it("keeps empty the lists nothing reads yet", () => {
    expect(off((d) => d.zones.push({ id: "hold" }))).toEqual(["zones holds something, and nothing reads it yet: it must be an empty list"]);
  });

  it("gives every problem, not the first alone", () => {
    expect(off((d) => (delete d.verb, delete d.mechanic, (d.id = 3)))).toHaveLength(3);
    expect(shapeProblems(null)).toEqual(["the document is null, and must be an object"]);
  });

  it("is what puzzle() and rules() refuse a document by", () => {
    expect(() => rules({ ...doc, vreb: "swap" }, made.parts)).toThrow("swap: this is no puzzle document: the document has the key vreb, which no document has");
    expect(() => rules({ id: "x" }, [])).toThrow("x: this is no puzzle document: the document has no version");
    expect(() => rules({}, [])).toThrow("rules: this is no puzzle document");
  });

  it("is data: each key a document has, and whether it may be left out", () => {
    const top = DOCUMENT as Extract<Shape, { is: "keys" }>;
    expect(Object.keys(top.optional)).toEqual(["streak", "evaluation", "moment"]);
    expect(Object.keys(top.keys)).toContain("teaching");
  });
});
