// The document's shape (ADR 0145): written once, and what a value is held to before anything reads it as a document.
import { describe, expect, it } from "vitest";
import { DOCUMENT, budget, documentProblem, expand, grid, lines, puzzle, refill, relationProblem, rules, shapeProblems, swap, type Document, type Shape } from "../src/index.js";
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

  it("holds zones, relations, bounds, controls and the signals a puzzle gives, each to its own shape (ADR 0165)", () => {
    expect(off((d) => d.zones.push({ id: "hold", holds: 3, player: "takes" }))).toEqual([]);
    expect(off((d) => d.zones.push({ id: "hold" }))).toEqual(["zones[hold] has no holds", "zones[hold] has no player"]);
    expect(off((d) => d.relations.push({ is: "at-most", a: "width", b: "height" }, { is: "ascending", a: "width" }, { is: "fits", a: "width", b: "board" }))).toEqual([]);
    expect(off((d) => d.relations.push({ is: "ascending", a: "width", b: "height" }))).toHaveLength(1);
    expect(off((d) => d.relations.push({ is: "fits", a: "width", b: "height" }))).toHaveLength(1);
    expect(off((d) => d.deal.bounds.push({ setting: "width", caps: "fill" }))).toEqual([]);
    expect(off((d) => d.controls.push({ id: "skip", move: "none", key: "N" }))).toEqual([]);
    expect(off((d) => d.signals.out.push({ id: "heat", description: "How hot it runs.", type: "number", when: "on-change" }))).toEqual([]);
  });

  it("holds what each of the five names to the puzzle's own (ADR 0165)", () => {
    const wrong = (change: (d: any) => void): string | null => {
      const d = JSON.parse(expand(made));
      change(d);
      return documentProblem(d);
    };
    const whole = doc.settings.filter((s) => s.type === "whole").map((s) => s.id);
    expect(wrong(() => {})).toBeNull();
    expect(wrong((d) => d.zones.push({ id: "hold", holds: 0, player: "takes" }))).toMatch(/zone hold holds 0/);
    expect(wrong((d) => d.zones.push({ id: "hold", holds: 2, player: "takes" }, { id: "hold", holds: 2, player: "watches" }))).toBe("two zones are named hold");
    expect(wrong((d) => d.zones.push({ id: "hand", holds: 5, player: "takes", each: "seat", seenBy: "seat" }))).toBeNull();
    expect(wrong((d) => d.zones.push({ id: "hand", holds: 5, player: "takes", seenBy: "seat" }))).toMatch(/seen by its seat, so it must be one a seat/);
    expect(wrong((d) => d.relations.push({ is: "at-most", a: whole[0], b: "nothing" }))).toMatch(/held against nothing, which is no whole number/);
    expect(wrong((d) => d.relations.push({ is: "below", a: whole[0], b: whole[0] }))).toMatch(/held against itself/);
    expect(wrong((d) => d.relations.push({ is: "ascending", a: whole[0] }))).toMatch(/which is no list/);
    expect(wrong((d) => d.deal.bounds.push({ setting: whole[0], caps: "nothing" }))).toMatch(/caps the draw nothing/);
    expect(wrong((d) => d.controls.push({ id: "skip", move: "none", key: "N" }))).toBeNull();
    expect(wrong((d) => d.controls.push({ id: "skip", move: "leap", key: "N" }))).toMatch(/makes the move leap, which the puzzle does not have/);
    expect(wrong((d) => d.controls.push({ id: "skip", move: d.moves[0].id, key: "N" }))).toMatch(/carries a place/);
    expect(wrong((d) => d.controls.push({ id: "skip", move: "none", key: "w" }))).toMatch(/the shared scheme uses/);
    expect(wrong((d) => d.controls.push({ id: "skip", move: "none", key: "N" }, { id: "mode", move: "none", key: "n" }))).toMatch(/another control uses/);
  });

  it("holds a round's settings to the relations the document declares (ADR 0165)", () => {
    const d = JSON.parse(expand(made)) as Document;
    const [a, b] = d.settings.filter((s) => s.type === "whole").map((s) => s.id) as [string, string];
    d.relations.push({ is: "at-most", a, b }, { is: "fits", a, b: "board" });
    expect(relationProblem(d, { [a]: 3, [b]: 3 })).toBeNull();
    expect(relationProblem(d, { [a]: 4, [b]: 3 })).toBe(`${a} is 4, and must be at most ${b}, which is 3`);
    d.relations[0] = { is: "below", a, b };
    expect(relationProblem(d, { [a]: 3, [b]: 3 })).toBe(`${a} is 3, and must be below ${b}, which is 3`);
    const sides = [(d.board as { width: string }).width, (d.board as { height: string }).height];
    const cells = sides.map((id) => d.settings.find((s) => s.id === id)!.default as number).reduce((x, y) => x * y, 1);
    const count = d.settings.find((s) => s.type === "whole" && !sides.includes(s.id))!.id;
    d.relations.length = 0;
    d.relations.push({ is: "fits", a: count, b: "board" });
    expect(relationProblem(d, { [count]: cells })).toBeNull();
    expect(relationProblem(d, { [count]: cells + 1 })).toBe(`${count} is ${cells + 1}, and the board has ${cells} cells`);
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
