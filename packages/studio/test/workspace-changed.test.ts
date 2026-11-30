import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { changedModes, mergedOf } from "../src/workspace/changed.js";

/** The dots a project's rail wears (ADR 0138): the modes that hold a change from what is merged. */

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

describe("the modes that hold a change from what is merged", () => {
  it("marks nothing for the merged files, a file laid out anew, or a project with nothing merged", () => {
    expect([...changedModes(files, files)]).toEqual([]);
    expect([...changedModes({ ...files, "puzzle.json": JSON.stringify(doc) }, files)]).toEqual([]);
    expect([...changedModes(files, null)]).toEqual([]);
  });

  it("marks a setting's mode by its section, Scoring for a payout, and Rating for where a tier starts", () => {
    const of = (group: string): Record<string, string> => withDoc((d) => (d.settings.find((s) => s.group === group && typeof s.default === "number")!.default = 5));
    expect([...changedModes(of("board"), files)]).toEqual(["setup"]);
    expect([...changedModes(of("deal"), files)]).toEqual(["tuning"]);
    expect([...changedModes(of("scoring"), files)]).toEqual(["scoring"]);
    expect([...changedModes(withDoc((d) => (d.payouts[0]!.growth = "flat")), files)]).toEqual(["scoring"]);
    expect([...changedModes(withDoc((d) => (d.evaluation!.tierStarts.sharp = 600)), files)]).toEqual(["rating"]);
    expect([...changedModes(withDoc((d) => (d.evaluation!.paceWindowSeconds += 1)), files)]).toEqual(["rating"]);
    // Tempo is two sections: the round's length is Setup's, its pace Tuning's (ADR 0139).
    expect([...changedModes(withDoc((d) => (d.settings.find((s) => s.id === "roundSeconds")!.default = 5)), files)]).toEqual(["setup"]);
    expect([...changedModes(withDoc((d) => (d.settings.find((s) => s.id === "heatRiseMoves")!.default = 5)), files)]).toEqual(["tuning"]);
  });

  it("marks Text for a word, Sprites for a drawing, Sounds for a cue, and each file of code its own mode", () => {
    expect([...changedModes({ ...files, "words.json": JSON.stringify({ name: "Other" }) }, files)]).toEqual(["text"]);
    const skin = JSON.parse(files["skin.json"]!) as Record<string, unknown>;
    expect([...changedModes({ ...files, "skin.json": JSON.stringify({ ...skin, cues: { ...(skin.cues as object), mine: {} } }) }, files)]).toEqual(["sounds"]);
    expect([...changedModes({ ...files, "skin.json": JSON.stringify({ ...skin, pieces: {} }) }, files)]).toEqual(["sprites"]);
    expect([...changedModes({ ...files, "parts.ts": "// other" }, files)]).toEqual(["rules"]);
    expect([...changedModes({ ...files, "board.ts": "// other" }, files)]).toEqual(["board"]);
  });

  it("reads what is merged once, for a panel to mark a value against", () => {
    const merged = mergedOf(files);
    expect(merged.document?.settings.length).toBe(doc.settings.length);
    expect(merged.words?.name).toBe("Cooling");
    expect(mergedOf(null)).toEqual({ document: null, words: null });
  });
});
