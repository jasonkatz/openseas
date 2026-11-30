// What a change owes a project's version (ADR 0143), on the stock starter: it has a project's shape and is no project.
import { describe, expect, it } from "vitest";
import { witnessPlayed, type Composed, type Document } from "@openseas/puzzle";
import { STARTER, jsonFile, openProject, versionProblem, withEvaluation, withSetting, type Before } from "../src/index.js";
import { STARTER_DIR, filesOf } from "../src/node.js";

const files = filesOf(STARTER_DIR);
const parts = ((await import("../starter/parts.js")) as { default: Composed }).default.parts;
const doc = JSON.parse(files["puzzle.json"]!) as Document;
const opened = (d: Document): Composed => openProject(STARTER, { ...files, "puzzle.json": jsonFile(d) }, { parts }).composed!;
const at = (d: Document, version: string): Document => ({ ...d, version, history: [...d.history, { version, description: "A change" }] });
const before: Before = { document: doc, witnesses: [witnessPlayed(opened(doc), "kept", "full")] };
/** A default that would change how a new round plays. A kept round holds its own settings, so it moves none. */
const longer = withSetting(doc, "lineMin", 4);
/** A change that moves none: the kept round holds the settings it was played with. */
const fewer = withSetting(doc, "moves", (doc.settings.find((s) => s.id === "moves")!.default as number) - 1);

describe("what a change owes a project's version", () => {
  it("owes nothing when nothing but wording changed", () => {
    expect(versionProblem(before, opened(doc))).toBeNull();
    expect(versionProblem(before, opened({ ...doc, mechanic: "Said another way", settings: doc.settings.map((s) => ({ ...s, description: `${s.description}.` })) }))).toBeNull();
  });

  it("owes a minor when a number changed that moves no stored round", () => {
    expect(versionProblem(before, opened(fewer))).toBe("its document changed and its version is still 0.1: its minor rises, to 0.2, with a line in its history");
    expect(versionProblem(before, opened(at(fewer, "0.2")))).toBeNull();
  });

  it("owes a major when a round kept before the change no longer replays the same, and a minor will not do", () => {
    const moved = { ...before, witnesses: before.witnesses.map((w) => ({ ...w, read: { ...w.read, score: w.read.score + 1 } })) };
    expect(versionProblem(moved, opened(doc))).toContain("A stored round would replay differently, so its major rises: 1.0, with a line in its history");
    expect(versionProblem(moved, opened(at(doc, "0.2")))).toContain("its major rises: 1.0");
    expect(versionProblem(moved, opened(at(doc, "1.0")))).toBeNull();
  });

  it("owes a minor, and no major, when the tier starts move: a kept round replays the same and is judged anew", () => {
    const judged = withEvaluation(doc, { tier: "steady", at: 1 });
    const kept: Before = { document: judged, witnesses: [witnessPlayed(opened(judged), "kept", "full")] };
    expect(kept.witnesses[0]!.read.tier).not.toBe("green");
    const moved = withEvaluation(judged, { tier: "steady", at: 90 });
    expect(versionProblem(kept, opened(moved))).toContain("its minor rises, to 0.2");
    expect(versionProblem(kept, opened(at(moved, "0.2")))).toBeNull();
  });

  it("holds a round kept before versions were stamped to the version its document had", () => {
    const { version: _, ...bare } = before.witnesses[0]!;
    expect(versionProblem({ ...before, witnesses: [bare as (typeof before.witnesses)[number]] }, opened(doc))).toBeNull();
  });

  it("puts the minor back to 0 with a new major, and never lets a version fall", () => {
    expect(versionProblem(before, opened(at(doc, "1.1")))).toBe("its major rose from 0.1, so its minor goes back to 0: 1.0, not 1.1");
    expect(versionProblem({ ...before, document: at(doc, "0.3") }, opened(at(doc, "0.2")))).toBe("its version fell from 0.3 to 0.2: a version only rises");
  });

  it("takes a minor for a default that changes how a new round plays: the kept round holds the settings it was played with", () => {
    expect(versionProblem(before, opened(at(longer, "0.2")))).toBeNull();
  });
});
