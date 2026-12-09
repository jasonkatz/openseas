import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { shapeProblems, type Document } from "@openseas/puzzle";
import { FIRST_TICK_MS, added, broughtBy, declared, fieldReadBy, nameProblem, restored, wholeFrom, wholeSettings, withChange, withDescription, withEnding, withEndingSetting, withField, withGesture, withGrid, withLogLimit, withMark, withShape, withStates, withTeaching, withTempo, withTick, withVerb } from "../src/workspace/docEdit.js";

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

/** The lists a chapter adds to and removes from (ADR 0158): what a new declaration starts as, and the lists a declaration holds itself. */
describe("an edit to a list of a document", () => {
  const cooling = read("cooling");

  it.each(FOLDERS)("adds one of each kind to %s and it is still a puzzle document", (id) => {
    const doc = read(id);
    for (const kind of ["move", "event", "ending", "terrain", "piece"] as const) {
      const next = added(doc, kind, "brandNew");
      if (kind === "ending" && wholeSettings(doc).length === 0) {
        expect(next).toBeNull();
        continue;
      }
      expect(shapeProblems(next!)).toEqual([]);
      const at = declared(next!, kind, "brandNew")!;
      expect(at.index).toBeGreaterThanOrEqual(0);
      // Taken out and put back where it was, the document is as it was added to.
      const without = { ...next!, moves: next!.moves.filter((m) => m.id !== "brandNew"), events: next!.events.filter((e) => e.id !== "brandNew"), terrain: next!.terrain.filter((x) => x.id !== "brandNew"), pieces: next!.pieces.filter((p) => p.id !== "brandNew"), round: { ...next!.round, ends: next!.round.ends.filter((e) => e.id !== "brandNew") } };
      expect(JSON.stringify(restored(without, kind, at.decl, at.index))).toBe(JSON.stringify(next));
      expect(restored(next!, kind, at.decl, at.index)).toBe(next);
    }
  });

  it("puts a declaration back where it stood", () => {
    const first = declared(cooling, "event", cooling.events[0]!.id)!;
    const without = { ...cooling, events: cooling.events.slice(1) };
    expect(restored(without, "event", first.decl, first.index).events.map((e) => e.id)).toEqual(cooling.events.map((e) => e.id));
    expect(declared(cooling, "event", "no-such")).toBeNull();
    // Taken out of its layers too, it goes back into each where it was.
    const id = cooling.events[0]!.id;
    const brought = broughtBy(cooling, "event", id);
    expect(brought.length).toBeGreaterThan(0);
    const bare = { ...without, layers: cooling.layers.map((l) => ({ ...l, brings: { ...l.brings, events: (l.brings.events ?? []).filter((x) => x !== id) } })) };
    expect(restored(bare, "event", first.decl, first.index, brought).layers).toEqual(cooling.layers);
  });

  it("says what a name may not be", () => {
    expect(nameProblem(["a"], "")).toBe("empty");
    expect(nameProblem(["a"], "A")).toBe("shape");
    expect(nameProblem(["a"], "two words")).toBe("shape");
    expect(nameProblem(["a"], "a")).toBe("taken");
    expect(nameProblem(["a"], "b2_c")).toBeNull();
  });

  it("writes the line that says what a move or an event is", () => {
    const m = cooling.moves[0]!;
    expect(withDescription(cooling, "move", m.id, "trade two").moves[0]!.description).toBe("trade two");
    expect(withDescription(cooling, "move", m.id, m.description)).toBe(cooling);
    expect(touched(cooling, withDescription(cooling, "event", cooling.events[0]!.id, "x"))).toEqual(["events"]);
  });

  it("adds, retypes, renames and removes a field, and keeps one that is read", () => {
    const e = cooling.events.find((x) => Object.keys(x.fields).length === 0) ?? cooling.events[0]!;
    const one = withField(cooling, "event", e.id, "size", {});
    expect(one.events.find((x) => x.id === e.id)!.fields.size).toBe("number");
    const flag = withField(one, "event", e.id, "size", { type: "flag" });
    expect(flag.events.find((x) => x.id === e.id)!.fields.size).toBe("flag");
    const named = withField(flag, "event", e.id, "size", { name: "big" });
    expect(Object.keys(named.events.find((x) => x.id === e.id)!.fields)).toContain("big");
    expect(Object.keys(named.events.find((x) => x.id === e.id)!.fields)).not.toContain("size");
    expect(JSON.stringify(withField(named, "event", e.id, "big", null))).toBe(JSON.stringify(cooling));
    expect(shapeProblems(named)).toEqual([]);
    // A name another field has, a field that is not there, and points on a move are each refused.
    const two = Object.keys(cooling.moves[0]!.fields);
    expect(withField(cooling, "move", cooling.moves[0]!.id, two[0]!, { name: two[1]! })).toBe(cooling);
    expect(withField(cooling, "move", cooling.moves[0]!.id, "no-such", null)).toBe(cooling);
    expect(withField(cooling, "move", cooling.moves[0]!.id, two[0]!, { type: "points" as never })).toBe(cooling);
  });

  it.each(FOLDERS)("holds the points a payout of %s pays, and renames a counted field where it is read", (id) => {
    const doc = read(id);
    for (const p of doc.payouts) {
      for (const on of p.on) {
        const fields = doc.events.find((e) => e.id === on)!.fields;
        const points = Object.keys(fields).filter((k) => fields[k] === "points");
        if (points.length === 1) {
          expect(fieldReadBy(doc, on, points[0]!)).toContain(`payout ${p.id}`);
          expect(withField(doc, "event", on, points[0]!, null)).toBe(doc);
          expect(withField(doc, "event", on, points[0]!, { type: "number" })).toBe(doc);
        }
        if (p.counts && p.counts in fields) {
          expect(fieldReadBy(doc, on, p.counts)).toContain(`payout ${p.id}`);
          const next = withField(doc, "event", on, p.counts, { name: "countedAnew" });
          // A payout on several events counts the same field of each: the rename is whole only where one event is paid on.
          if (p.on.length === 1) expect(next.payouts.find((x) => x.id === p.id)!.counts).toBe("countedAnew");
        }
      }
    }
  });

  it("switches what an event does on the board and its marks, in the shape's order", () => {
    const e = cooling.events[0]!;
    const all = (["change", "arrive", "travel", "leave"] as const).reduce((d, k) => withChange(d, e.id, k, true), cooling);
    expect(all.events[0]!.changes).toEqual(["arrive", "leave", "travel", "change"]);
    const none = (["change", "arrive", "travel", "leave"] as const).reduce((d, k) => withChange(d, e.id, k, false), all);
    expect("changes" in none.events[0]!).toBe(false);
    expect(withChange(none, e.id, "arrive", false)).toBe(none);
    const marked = withMark(none, e.id, "mistake", true);
    expect(marked.events[0]!.mistake).toBe(true);
    expect("mistake" in withMark(marked, e.id, "mistake", false).events[0]!).toBe(false);
    expect(shapeProblems(marked)).toEqual([]);
  });

  it("sets the states of a terrain and a piece, and leaves a piece whose states a setting counts", () => {
    const hot = cooling.terrain[0]!;
    const two = withStates(cooling, "terrain", hot.id, ["cold", "warm"]);
    expect(two.terrain[0]!.states).toEqual(["cold", "warm"]);
    expect("states" in withStates(two, "terrain", hot.id, []).terrain[0]!).toBe(false);
    expect(shapeProblems(two)).toEqual([]);
    const piece = withStates(cooling, "piece", cooling.pieces[0]!.id, ["whole", "cracked"]);
    expect(piece.pieces[0]!.states).toEqual(["whole", "cracked"]);
    for (const id of FOLDERS) {
      const doc = read(id);
      const counted = doc.pieces.find((p) => p.states !== undefined && !Array.isArray(p.states));
      if (counted) expect(withStates(doc, "piece", counted.id, ["a"])).toBe(doc);
    }
  });

  it("points an ending at another whole setting, and at nothing else", () => {
    const end = cooling.round.ends[0]!;
    const other = wholeSettings(cooling).find((s) => s !== end.setting)!;
    expect(withEndingSetting(cooling, end.id, other).round.ends[0]!.setting).toBe(other);
    expect(withEndingSetting(cooling, end.id, "no-such")).toBe(cooling);
    expect(withEndingSetting(cooling, end.id, end.setting)).toBe(cooling);
  });
});
