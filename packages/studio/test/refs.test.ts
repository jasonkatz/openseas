import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { documentProblem, shapeProblems, type Document } from "@openseas/puzzle";
import { KINDS, holds, idProblem, namedBy, removed, renamed, renameProblem, type Kind } from "../src/workspace/refs.js";

/** What names a declaration (ADR 0146 decision 3): found in every file, followed by a rename, and what refuses a remove. */

const PUZZLES = join(fileURLToPath(import.meta.url), "../../../../puzzles");
const FOLDERS = readdirSync(PUZZLES).filter((n) => statSync(join(PUZZLES, n)).isDirectory() && n !== "node_modules");
const filesOf = (id: string): Record<string, string> =>
  Object.fromEntries(
    readdirSync(join(PUZZLES, id))
      .filter((n) => /\.(json|ts)$/.test(n))
      .map((n) => [n, readFileSync(join(PUZZLES, id, n), "utf8")]),
  );
const docOf = (files: Record<string, string>): Document => JSON.parse(files["puzzle.json"]!) as Document;
const LISTS: Record<Kind, (doc: Document) => readonly { id: string }[]> = {
  move: (d) => d.moves,
  event: (d) => d.events,
  ending: (d) => d.round.ends,
  terrain: (d) => d.terrain,
  piece: (d) => d.pieces,
  draw: (d) => d.deal.draws,
  check: (d) => d.deal.checks,
  payout: (d) => d.payouts,
  multiplier: (d) => d.multipliers,
  task: (d) => d.tasks,
  gauge: (d) => d.gauges,
  stat: (d) => d.stats,
  zone: (d) => d.zones,
  control: (d) => d.controls,
  signal: (d) => d.signals.in,
  signal_out: (d) => d.signals.out,
};
const listed = (doc: Document, kind: Kind): string[] => LISTS[kind](doc).map((x) => x.id);
const said = (files: Record<string, string>, kind: Kind, id: string): string[] => namedBy(files, kind, id).map((r) => `${r.what} ${r.name}`.trim());

const cooling = filesOf("cooling");
const gunnery = filesOf("gunnery");

describe("safe declaration edits", () => {
  const doc = docOf(cooling);
  it("keeps the switch sentinel out of moves only", () => {
    expect(idProblem(doc, "move", "none")).toBe("reserved");
    expect(idProblem(doc, "event", "none")).toBeNull();
    expect(renamed(cooling, "move", doc.moves[0]!.id, "none")).toBe(cooling);
  });

  it("does not overwrite existing words, drawings, or terrain states", () => {
    const files = {
      ...cooling,
      "words.json": JSON.stringify({ "piece.magnet": "Magnet", "piece.coil": "Coil" }),
      "skin.json": JSON.stringify({ pieces: { magnet: {}, rod: {} }, terrain: { "hot-on": {}, "cold-on": {} } }),
    };
    expect(renameProblem(files, doc, "piece", "magnet", "coil")).toBe("label");
    expect(renameProblem(files, doc, "piece", "magnet", "rod")).toBe("asset");
    expect(renamed(files, "piece", "magnet", "coil")).toBe(files);
    expect(renamed(files, "piece", "magnet", "rod")).toBe(files);
    expect(renamed(files, "terrain", "hot", "cold")).toBe(files);
    expect(renamed(files, "terrain", "hot", "warm")).not.toBe(files);
  });
});

describe("what names a declaration", () => {
  it("finds an event in what pays on it, the streak, the layer that brings it, and the code that reports it", () => {
    const doc = docOf(cooling);
    const paid = doc.payouts[0]!;
    const refs = namedBy(cooling, "event", paid.on[0]!);
    expect(refs.map((r) => `${r.what} ${r.name}`.trim())).toContain(`payout ${paid.id}`);
    expect(refs.find((r) => r.what === "payout")!.place).toEqual({ chapter: "scoring" });
    const code = refs.filter((r) => r.file === "parts.ts");
    expect(code.length).toBeGreaterThan(0);
    for (const r of code) {
      expect(cooling["parts.ts"]!.split("\n")[r.line! - 1]!.trim()).toBe(r.text);
      expect(r.place).toEqual({ chapter: "code", file: "parts.ts" });
    }
    expect(namedBy(cooling, "event", "no_such_event")).toEqual([]);
  });

  it("finds a move in the verb and in every kept round that makes it, a piece in its drawing and its words, a terrain in the maps that lay it", () => {
    const doc = docOf(cooling);
    expect(said(cooling, "move", doc.verb)).toEqual(expect.arrayContaining(["verb", "kept round witness-full"]));
    expect(said(cooling, "piece", "magnet")).toEqual(expect.arrayContaining(["drawing magnet", "words piece.magnet", "text piece.magnet"]));
    expect(said(gunnery, "terrain", "wall")).toEqual(expect.arrayContaining(["map decks"]));
    expect(said(cooling, "terrain", "hot")).toContain("drawing hot");
  });

  it("holds a declaration by everything but the layer that brings it", () => {
    const doc = docOf(cooling);
    const id = doc.events[0]!.id;
    expect(holds(cooling, "event", id).some((r) => r.what === "layer")).toBe(false);
    expect(holds(cooling, "event", id).length).toBeLessThanOrEqual(namedBy(cooling, "event", id).length);
  });

  it("says why an id cannot be one: empty, misspelled, or taken in its own list", () => {
    const doc = docOf(cooling);
    expect(idProblem(doc, "event", "")).toBe("empty");
    expect(idProblem(doc, "event", "Over heat")).toBe("shape");
    expect(idProblem(doc, "event", doc.events[0]!.id)).toBe("taken");
    // An id is taken only in its own list: a move may be spelled as an event is.
    expect(idProblem(doc, "move", doc.events.find((e) => !doc.moves.some((m) => m.id === e.id))!.id)).toBeNull();
    expect(idProblem(doc, "event", "overheat")).toBeNull();
  });
});

describe.each(FOLDERS)("the declarations of %s", (project) => {
  const files = filesOf(project);
  const doc = docOf(files);

  it("are renamed with everything that names them exactly, leaving only the code to say the old id", () => {
    for (const kind of KINDS)
      for (const id of listed(doc, kind)) {
        const to = `${id}Renamed`;
        const next = renamed(files, kind, id, to);
        const after = docOf(next);
        expect(shapeProblems(after), `${kind} ${id}`).toEqual([]);
        // Every id the document names is still one it has: an event named among others, `a or b when c`, is renamed there too.
        expect(documentProblem(after), `${kind} ${id}`).toBeNull();
        expect(listed(after, kind)).toEqual(listed(doc, kind).map((x) => (x === id ? to : x)));
        // Nothing but the code still names the old id, and the new one is named as often as the old was.
        expect(namedBy(next, kind, id).filter((r) => r.place.chapter !== "code"), `${kind} ${id}`).toEqual([]);
        const exact = (rs: ReturnType<typeof namedBy>): string[] => rs.filter((r) => r.place.chapter !== "code").map((r) => r.what);
        expect(exact(namedBy(next, kind, to)), `${kind} ${id}`).toEqual(exact(namedBy(files, kind, id)));
        expect(next["parts.ts"]).toBe(files["parts.ts"]);
        expect(next["board.ts"]).toBe(files["board.ts"]);
        // Back again, every file is what it was, but for how its JSON is laid out.
        const back = renamed(next, kind, to, id);
        for (const name of Object.keys(files)) if (name.endsWith(".json")) expect(JSON.parse(back[name]!), `${name} after ${kind} ${id}`).toEqual(JSON.parse(files[name]!));
      }
    expect(renamed(files, "event", "no_such_event", "other")).toBe(files);
    if (doc.events.length > 1) expect(renamed(files, "event", doc.events[0]!.id, doc.events[1]!.id)).toBe(files);
  });

  it("are removed only when nothing names them, and then leave a puzzle document", () => {
    for (const kind of KINDS)
      for (const id of listed(doc, kind)) {
        const next = removed(files, kind, id);
        if (holds(files, kind, id).length > 0 || (kind === "move" && doc.moves.length === 1)) expect(next, `${kind} ${id}`).toBeNull();
        else {
          expect(shapeProblems(next), `${kind} ${id}`).toEqual([]);
          expect(listed(next!, kind)).not.toContain(id);
          expect(namedBy({ ...files, "puzzle.json": JSON.stringify(next) }, kind, id).filter((r) => r.place.chapter !== "code")).toEqual([]);
        }
      }
  });
});
