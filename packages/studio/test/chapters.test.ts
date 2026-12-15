import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DOCUMENT, type Document, type Shape } from "@openseas/puzzle";
import { GLYPHS, GLYPH_AT, WORDS_AT } from "../src/workspace/glyphs.js";
import { CHAPTERS, CODE_FILES, DOCUMENT_CHAPTERS, OPEN_ON_DOCUMENT, OPEN_WHEN_INVALID, RAIL, SKIN_PARTS, TOOK_IN, WIDENS, placeIn } from "../src/workspace/modes.js";
import { chapterOfSetting, placed, settingsOf } from "../src/workspace/placed.js";

/**
 * The chapters of a project's page (ADR 0156): the rail and the links that open it, the glyph every fixed choice of
 * the document's shape is drawn with, and the one place every setting of every project stands.
 */

const PUZZLES = join(fileURLToPath(import.meta.url), "../../../../puzzles");
const FOLDERS = readdirSync(PUZZLES).filter((n) => statSync(join(PUZZLES, n)).isDirectory() && n !== "node_modules");

/** Every fixed choice in a shape, by where it is: a list is `[]` and a table `{}`, and the sides of an either share a path. */
function choices(shape: Shape, at: string, out: Map<string, Set<string | number | boolean>>): Map<string, Set<string | number | boolean>> {
  if (shape.is === "one") {
    const seen = out.get(at) ?? new Set();
    for (const v of shape.of) seen.add(v);
    out.set(at, seen);
  } else if (shape.is === "list") choices(shape.each, `${at}[]`, out);
  else if (shape.is === "table") choices(shape.each, `${at}{}`, out);
  else if (shape.is === "either") for (const s of shape.of) choices(s, at, out);
  else if (shape.is === "keys") for (const [k, s] of Object.entries({ ...shape.keys, ...shape.optional })) choices(s, at === "" ? k : `${at}.${k}`, out);
  return out;
}

/** The name a value's glyph is drawn under: a mark that is only `true` by its key, a multiplier's table by what indexes it. */
function drawnAs(at: string, value: string | number | boolean): string {
  if (value === true) return at.slice(at.lastIndexOf(".") + 1);
  if (at === "multipliers[].by.index") return `table.${String(value)}`;
  return String(value);
}

describe("the glyph of every fixed choice (ADR 0156)", () => {
  const found = choices(DOCUMENT, "", new Map());

  it("draws every choice of the document's shape, or says why it is words", () => {
    expect(found.size).toBeGreaterThan(10);
    for (const [at, values] of found) {
      const group = GLYPH_AT[at];
      if (group === undefined) {
        expect(WORDS_AT[at], `${at} has neither a glyph nor a reason to be words`).toBeTypeOf("string");
        continue;
      }
      expect(WORDS_AT[at], `${at} is drawn and said in words`).toBeUndefined();
      for (const v of values) expect(Object.keys(GLYPHS[group]), `${at}: ${String(v)}`).toContain(drawnAs(at, v));
    }
  });

  it("names only choices the shape has", () => {
    for (const at of [...Object.keys(GLYPH_AT), ...Object.keys(WORDS_AT)]) expect([...found.keys()], at).toContain(at);
  });
});

describe("the rail of a project's page (ADR 0156)", () => {
  it("has every chapter once, the puzzle's five first, then its skin, then its code and its files", () => {
    expect(RAIL.filter((c) => c !== null)).toEqual([...CHAPTERS]);
    expect(CHAPTERS.slice(0, 5)).toEqual([...DOCUMENT_CHAPTERS]);
    // No gap stands in it (ADR 0170).
    expect(RAIL.filter((c) => c === null).length).toBe(0);
  });

  it("opens every chapter as a sidebar that widens but Code and Files, the two an invalid project still opens (ADR 0169)", () => {
    expect([...WIDENS]).toEqual(CHAPTERS.filter((c) => c !== "code" && c !== "files"));
    expect([...OPEN_WHEN_INVALID]).toEqual(["code", "files"]);
    // The document's chapters open on one too while its document is whole: a change its code has not followed is put back there (ADR 0158, ADR 0159).
    expect([...OPEN_ON_DOCUMENT]).toEqual([...DOCUMENT_CHAPTERS]);
  });

  it("opens on the chapter an address names, with Skin's part or Code's file", () => {
    expect(placeIn("")).toBeNull();
    expect(placeIn("?chapter=nowhere")).toBeNull();
    expect(placeIn("?chapter=scoring")).toEqual({ chapter: "scoring" });
    for (const part of SKIN_PARTS) expect(placeIn(`?chapter=skin&part=${part}`)).toEqual({ chapter: "skin", part });
    for (const file of CODE_FILES) expect(placeIn(`?chapter=code&file=${file}`)).toEqual({ chapter: "code", file });
  });

  it("opens an older link on the chapter that took its mode in", () => {
    expect(Object.keys(TOOK_IN).sort()).toEqual(["board", "play", "rating", "rules", "scoring", "setup", "sounds", "sprites", "text", "tuning"]);
    expect(placeIn("?mode=play")).toBeNull();
    expect(placeIn("?mode=setup")).toEqual({ chapter: "board" });
    expect(placeIn("?mode=tuning")).toEqual({ chapter: "deal" });
    expect(placeIn("?mode=rating")).toEqual({ chapter: "judgement" });
    expect(placeIn("?mode=text")).toEqual({ chapter: "skin", part: "words" });
    expect(placeIn("?mode=sprites")).toEqual({ chapter: "skin", part: "drawings" });
    expect(placeIn("?mode=rules")).toEqual({ chapter: "code", file: "parts.ts" });
    expect(placeIn("?mode=board")).toEqual({ chapter: "code", file: "board.ts" });
    expect(placeIn("?mode=gone")).toBeNull();
  });
});

describe.each(FOLDERS)("the settings of %s", (id) => {
  const doc = JSON.parse(readFileSync(join(PUZZLES, id, "puzzle.json"), "utf8")) as Document;

  it("stand once each, under what reads them", () => {
    const at = placed(doc);
    const shown = DOCUMENT_CHAPTERS.flatMap((c) => settingsOf(at, c).map((s) => s.id));
    expect([...shown].sort()).toEqual(doc.settings.map((s) => s.id).sort());
    for (const s of doc.settings) expect(settingsOf(at, chapterOfSetting(doc, s.id)).map((x) => x.id)).toContain(s.id);
  });
});
