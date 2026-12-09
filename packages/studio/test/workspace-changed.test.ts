import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { changedIn, mergedOf } from "../src/workspace/changed.js";

/** The dots a project's rail wears (ADR 0138, ADR 0156): the chapters that hold a change from what is merged, and Skin's parts and Code's files. */

const chaptersOf = (now: Record<string, string> | null, was: Record<string, string> | null): string[] => [...changedIn(now, was).chapters];
const partsOf = (now: Record<string, string>, was: Record<string, string>): string[] => [...changedIn(now, was).parts];

const COOLING = join(fileURLToPath(import.meta.url), "../../../../puzzles/cooling");
const files: Record<string, string> = Object.fromEntries(
  readdirSync(COOLING)
    .filter((n) => /\.(json|ts)$/.test(n))
    .map((n) => [n, readFileSync(join(COOLING, n), "utf8")]),
);
const doc = JSON.parse(files["puzzle.json"]!) as { settings: { id: string; group: string; default: unknown }[]; payouts: { growth: string }[]; evaluation?: { tierStarts: Record<string, number>; paceWindowSeconds: number } };
const withDoc = (change: (d: typeof doc) => void): Record<string, string> => {
  const next = structuredClone(doc);
  change(next);
  return { ...files, "puzzle.json": JSON.stringify(next, null, 2) };
};

describe("the chapters that hold a change from what is merged", () => {
  it("marks nothing for the merged files, a file laid out anew, or a project with nothing merged", () => {
    expect(chaptersOf(files, files)).toEqual([]);
    expect(chaptersOf({ ...files, "puzzle.json": JSON.stringify(doc) }, files)).toEqual([]);
    expect(chaptersOf(files, null)).toEqual([]);
  });

  it("marks a setting's chapter, the one it stands in, Scoring for a payout, and Judgement for where a tier starts", () => {
    const of = (group: string): Record<string, string> => withDoc((d) => (d.settings.find((s) => s.group === group && typeof s.default === "number")!.default = 5));
    expect(chaptersOf(of("board"), files)).toEqual(["board"]);
    expect(chaptersOf(of("deal"), files)).toEqual(["deal"]);
    expect(chaptersOf(of("scoring"), files)).toEqual(["scoring"]);
    expect(chaptersOf(withDoc((d) => (d.payouts[0]!.growth = "flat")), files)).toEqual(["scoring"]);
    expect(chaptersOf(withDoc((d) => (d.evaluation!.tierStarts.sharp = 600)), files)).toEqual(["judgement"]);
    expect(chaptersOf(withDoc((d) => (d.evaluation!.paceWindowSeconds += 1)), files)).toEqual(["judgement"]);
    // The round's length stands under the ending that reads it, in Round.
    expect(chaptersOf(withDoc((d) => (d.settings.find((s) => s.id === "roundSeconds")!.default = 5)), files)).toEqual(["round"]);
  });

  it("marks Skin and its part for a word, a drawing or a cue, and Code and its file for each file of code", () => {
    const words = { ...files, "words.json": JSON.stringify({ name: "Other" }) };
    expect(chaptersOf(words, files)).toEqual(["skin"]);
    expect(partsOf(words, files)).toEqual(["words"]);
    const skin = JSON.parse(files["skin.json"]!) as Record<string, unknown>;
    expect(partsOf({ ...files, "skin.json": JSON.stringify({ ...skin, cues: { ...(skin.cues as object), mine: {} } }) }, files)).toEqual(["sounds"]);
    expect(partsOf({ ...files, "skin.json": JSON.stringify({ ...skin, pieces: {} }) }, files)).toEqual(["drawings"]);
    // A change to its motion is Motion's alone, and never Drawings' (ADR 0161).
    const moved = { ...files, "skin.json": JSON.stringify({ ...skin, motion: { lengths: { heat: 1 } } }) };
    expect(partsOf(moved, files)).toEqual(["motion"]);
    expect(chaptersOf(moved, files)).toEqual(["skin"]);
    expect(partsOf({ ...files, "parts.ts": "// other" }, files)).toEqual(["parts.ts"]);
    expect(chaptersOf({ ...files, "parts.ts": "// other" }, files)).toEqual(["code"]);
    expect(partsOf({ ...files, "board.ts": "// other" }, files)).toEqual(["board.ts"]);
  });

  it("reads what is merged once, for a panel to mark a value against", () => {
    const merged = mergedOf(files);
    expect(merged.document?.settings.length).toBe(doc.settings.length);
    expect(merged.words?.name).toBe("Cooling");
    expect(mergedOf(null)).toEqual({ document: null, words: null });
  });
});
