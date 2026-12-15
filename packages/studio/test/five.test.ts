import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { documentProblem, relationProblem, type Document } from "@openseas/puzzle";
import { added, boundAdded, declared, freeKey, keyProblem, listSettings, placeless, relationAdded, relationAs, relationRestored, seenByOf, wholeSettings, withBound, withControl, withRelation, withSignal, withZone } from "../src/workspace/docEdit.js";
import { idProblem, namedBy, removed, renamed } from "../src/workspace/refs.js";

/** The five lists the shape admits since ADR 0165, as the chapters change them (ADR 0166): each edit keeps the document one. */

const PUZZLES = join(fileURLToPath(import.meta.url), "../../../../puzzles");
const FOLDERS = readdirSync(PUZZLES).filter((n) => statSync(join(PUZZLES, n)).isDirectory() && n !== "node_modules");
const read = (id: string): Document => JSON.parse(readFileSync(join(PUZZLES, id, "puzzle.json"), "utf8")) as Document;
const cooling = read("cooling");
const files = (doc: Document): Record<string, string> => ({ "puzzle.json": JSON.stringify(doc) });

describe("the five lists a chapter adds to", () => {
  it.each(FOLDERS)("adds a zone, a control and a signal each way to %s, and the document still holds together", (id) => {
    const doc = read(id);
    for (const kind of ["zone", "control", "signal", "signal_out"] as const) {
      const next = added(doc, kind, "brandNew")!;
      expect(documentProblem(next), kind).toBeNull();
      expect(declared(next, kind, "brandNew")).not.toBeNull();
    }
    for (const next of [relationAdded(doc), boundAdded(doc)]) if (next) expect(documentProblem(next)).toBeNull();
    // What a new relation says is true of the document as it stands, or it is not offered as the first.
    const related = relationAdded(doc);
    if (related) expect(related.relations).toHaveLength(doc.relations.length + 1);
  });

  it("gives a new control a letter no control has and the scheme does not keep", () => {
    let doc = cooling;
    const keys: string[] = [];
    for (const id of ["one", "two", "three"]) {
      doc = added(doc, "control", id)!;
      keys.push(doc.controls.at(-1)!.key);
    }
    expect(new Set(keys).size).toBe(3);
    for (const k of keys) expect("WASDQEF").not.toContain(k);
    expect(documentProblem(doc)).toBeNull();
    expect(keyProblem(doc, "one", "w")).toBe("scheme");
    expect(keyProblem(doc, "one", "ab")).toBe("shape");
    expect(keyProblem(doc, "one", keys[1]!)).toBe("taken");
    expect(keyProblem(doc, "one", keys[0]!)).toBeNull();
    expect(freeKey(doc)).not.toBeNull();
    // A key is changed only to one it may have, and a move only to one that carries no place.
    expect(withControl(doc, "one", { key: "w" })).toBe(doc);
    expect(withControl(doc, "one", { key: "r" }).controls[0]!.key).toBe("R");
    const placed = doc.moves.find((m) => Object.values(m.fields).some((f) => f === "place" || f === "places"))!;
    expect(placeless(doc)).not.toContain(placed.id);
    expect(withControl(doc, "one", { move: placed.id })).toBe(doc);
  });

  it("follows a move and a draw that are renamed, and holds each while a control or a bound names it", () => {
    const doc = { ...cooling, moves: [...cooling.moves, { id: "skip", description: "", gesture: "tap" as const, fields: {} }] };
    const wired = withControl(added(doc, "control", "pass")!, "pass", { move: "skip" });
    expect(wired.controls[0]!.move).toBe("skip");
    expect(namedBy(files(wired), "move", "skip").map((r) => `${r.what} ${r.name}`)).toContain("control pass");
    expect(removed(files(wired), "move", "skip")).toBeNull();
    expect((JSON.parse(renamed(files(wired), "move", "skip", "leap")["puzzle.json"]!) as Document).controls[0]!.move).toBe("leap");
    const capped = boundAdded(cooling)!;
    const draw = capped.deal.bounds[0]!.caps;
    expect(namedBy(files(capped), "draw", draw).map((r) => r.what)).toContain("bound");
    expect((JSON.parse(renamed(files(capped), "draw", draw, "poured")["puzzle.json"]!) as Document).deal.bounds[0]!.caps).toBe("poured");
  });

  it("tells a signal in from a signal out by its id alone", () => {
    const doc = added(cooling, "signal_out", "heat")!;
    expect(idProblem(doc, "signal", "heat")).toBe("taken");
    expect(idProblem(doc, "signal_out", "heat")).toBe("taken");
    expect(idProblem(doc, "signal", "load")).toBeNull();
    const typed = withSignal(doc, "out", "heat", { min: 0, max: 9 });
    expect(typed.signals.out[0]).toMatchObject({ min: 0, max: 9 });
    // A flag has no least and no most.
    const flag = withSignal(typed, "out", "heat", { type: "flag" });
    expect("min" in flag.signals.out[0]!).toBe(false);
    expect("max" in flag.signals.out[0]!).toBe(false);
    expect(documentProblem(flag)).toBeNull();
    expect(withSignal(doc, "out", "heat", { when: "on-change" })).toBe(doc);
  });

  it("narrows who may see a zone by whose it is", () => {
    const doc = added(cooling, "zone", "hand")!;
    expect(seenByOf("round")).toEqual(["everyone", "nobody"]);
    expect(seenByOf("seat")).toContain("seat");
    // Seen by its seat is refused while the round shares it, and taken once it is one a seat.
    expect(withZone(doc, "hand", { seenBy: "seat" })).toBe(doc);
    const seat = withZone(withZone(doc, "hand", { each: "seat" }), "hand", { seenBy: "seat" });
    expect(seat.zones[0]).toMatchObject({ each: "seat", seenBy: "seat" });
    expect(documentProblem(seat)).toBeNull();
    // Shared by the round again, a seat can no longer be who sees it.
    const round = withZone(seat, "hand", { each: "round" });
    expect("each" in round.zones[0]!).toBe(false);
    expect("seenBy" in round.zones[0]!).toBe(false);
    expect(withZone(doc, "hand", { holds: 3, player: "takes" }).zones[0]).toMatchObject({ holds: 3, player: "takes" });
  });

  it("makes a relation of each kind the settings can hold, keeps what it named, and puts one back", () => {
    const whole = wholeSettings(cooling);
    expect(whole.length).toBeGreaterThan(1);
    const first = relationAdded(cooling)!;
    expect(first.relations[0]).toEqual({ is: "at-most", a: whole[0], b: whole[1] });
    const r = first.relations[0]!;
    expect(relationAs(cooling, "below", r)).toEqual({ is: "below", a: whole[0], b: whole[1] });
    expect(relationAs(cooling, "fits", r)).toEqual({ is: "fits", a: whole[0], b: "board" });
    expect(relationAs(cooling, "ascending", r)).toEqual(listSettings(cooling).length > 0 ? { is: "ascending", a: listSettings(cooling)[0] } : null);
    const fits = withRelation(first, 0, relationAs(cooling, "fits", r));
    expect(documentProblem(fits)).toBeNull();
    const none = withRelation(fits, 0, null);
    expect(none.relations).toEqual([]);
    expect(relationRestored(none, fits.relations[0]!, 0).relations).toEqual(fits.relations);
    // A relation the working copy breaks is said in words.
    const [a, b] = whole as [string, string];
    const of = (id: string): number => cooling.settings.find((x) => x.id === id)!.default as number;
    const [low, high] = of(a) <= of(b) ? [a, b] : [b, a];
    expect(relationProblem({ ...cooling, relations: [{ is: "at-most", a: low, b: high }] })).toBeNull();
    if (of(low) < of(high)) expect(relationProblem({ ...cooling, relations: [{ is: "at-most", a: high, b: low }] })).toMatch(/must be at most/);
  });

  it("points a bound at another whole setting and another draw, and at nothing else", () => {
    const doc = boundAdded(cooling)!;
    expect(withBound(doc, 0, { setting: "nothing" })).toBe(doc);
    expect(withBound(doc, 0, { caps: "nothing" })).toBe(doc);
    const other = wholeSettings(cooling)[1]!;
    expect(withBound(doc, 0, { setting: other }).deal.bounds[0]!.setting).toBe(other);
    expect(withBound(doc, 0, null).deal.bounds).toEqual([]);
  });
});
