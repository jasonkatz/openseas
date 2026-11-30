// Opening a project, and the panels its document describes, on the stock starter: it has a project's shape
// and is no project.
import { describe, expect, it } from "vitest";
import type { Composed, Document } from "@openseas/puzzle";
import { FIRST_TIER_STARTS, STARTER, copyFiles, jsonFile, openProject, readList, settingsIn, withEvaluation, withPayout, withSetting } from "../src/index.js";
import { STARTER_DIR, filesOf } from "../src/node.js";

const files = filesOf(STARTER_DIR);
const parts = ((await import("../starter/parts.js")) as { default: Composed }).default.parts;
const doc = JSON.parse(files["puzzle.json"]!) as Document;
const withDoc = (d: Document): Record<string, string> => ({ ...files, "puzzle.json": jsonFile(d) });

describe("opening a project", () => {
  it("is valid and not ready, and says what it lacks", () => {
    const p = openProject(STARTER, files, { parts });
    expect(p.state).toBe("valid");
    expect(p.lacks).toContain("it does not say where its tiers start, so its rounds cannot be judged");
    expect(p.lacks).toContain("it keeps no witness rounds");
  });

  it("is invalid when its document and its folder disagree on its name", () => {
    expect(openProject("other", files, { parts }).invalid).toEqual(["its document is called starter, and its folder other: they must be one name"]);
  });

  it("is invalid when a setting leaves its bounds, and says which", () => {
    const p = openProject(STARTER, withDoc(withSetting(doc, "moves", 0)), { parts });
    expect(p.state).toBe("invalid");
    expect(p.invalid).toEqual(["the setting moves is 0, and must be a whole number from 1 to 100000"]);
  });

  it("is invalid when its parts are not built, or its document is not JSON", () => {
    expect(openProject(STARTER, files, null).invalid).toEqual(["its parts are not built: the parts file differs from every built one"]);
    expect(openProject(STARTER, { ...files, "puzzle.json": "{" }, { parts }).invalid[0]).toMatch(/^puzzle.json is not JSON/);
  });

  it("is invalid when the engine refuses its document, in the engine's words", () => {
    const wrong = { ...doc, payouts: doc.payouts.map((p) => ({ ...p, on: ["nothing"] })) };
    expect(openProject(STARTER, withDoc(wrong), { parts }).invalid).toEqual(["payout clear pays on the event nothing, which the puzzle does not have"]);
  });

  it("lacks a drawing its pieces need, or words for a key its document declares", () => {
    const skin = JSON.parse(files["skin.json"]!) as { pieces: Record<string, unknown> };
    delete skin.pieces["kind-8"];
    const words = JSON.parse(files["words.json"]!) as Record<string, string>;
    delete words.how_to;
    const p = openProject(STARTER, { ...files, "skin.json": jsonFile(skin), "words.json": jsonFile(words) }, { parts });
    expect(p.lacks).toContain("its skin has no drawing for kind-8");
    expect(p.lacks).toContain("its words have no text for how_to");
  });

  it("lacks a silhouette of its own for each kind", () => {
    const skin = JSON.parse(files["skin.json"]!) as { pieces: Record<string, { tint?: string }> };
    skin.pieces["kind-2"] = { ...skin.pieces["kind-1"]!, tint: "sky" };
    expect(openProject(STARTER, { ...files, "skin.json": jsonFile(skin) }, { parts }).lacks).toContain("its pieces kind-1 and kind-2 have one silhouette: each kind must be told from every other without colour");
  });

  it("lacks a cue an event of its skin names, and has no event of the skin's that the puzzle does not report", () => {
    const skin = JSON.parse(files["skin.json"]!) as Record<string, unknown>;
    const cue = { level: 1, cutoff: 1800, voices: [{ kind: "tone", note: 10, wave: "sine", at: 0, attack: 0.01, release: 0.1, level: 0.8 }] };
    const open = (more: Record<string, unknown>) => openProject(STARTER, { ...files, "skin.json": jsonFile({ ...skin, ...more }) }, { parts });
    // A skin with no cue is silent, and lacks nothing for it.
    expect(open({}).lacks.filter((l) => l.includes("cue") || l.includes("voices"))).toEqual([]);
    expect(open({ cues: { swap: cue }, events: { swap: { cues: ["swap"] }, start: { cues: ["swap"] }, end: { cues: [] } } }).lacks.filter((l) => l.includes("cue") || l.includes("voices"))).toEqual([]);
    expect(open({ events: { swap: { cues: ["swap"] } } }).lacks).toContain("its skin plays swap for swap, and holds no cue of that name");
    expect(open({ cues: { swap: cue }, events: { sneeze: { cues: ["swap"] } } }).lacks).toContain("its skin voices sneeze, which is no event of the puzzle's");
    // A cue that is not a cue is not a skin.
    expect(open({ cues: { swap: { level: 1 } } }).state).toBe("invalid");
  });

  it("is copied under a new id with its document renamed and no witness rounds", () => {
    const copy = copyFiles({ ...files, "witness.json": "[]\n" }, "mine");
    expect(JSON.parse(copy["puzzle.json"]!).id).toBe("mine");
    expect(copy["witness.json"]).toBeUndefined();
    expect(copy["parts.ts"]).toBe(files["parts.ts"]);
    expect(openProject("mine", copy, { parts }).state).toBe("valid");
  });
});

describe("the panels a document describes", () => {
  it("puts the board and the round's length in Setup, the deal in Tuning, and what pays in Scoring", () => {
    expect(settingsIn(doc, "setup").map((s) => s.id)).toEqual(["width", "height", "kinds", "moves"]);
    expect(settingsIn(doc, "tuning")).toEqual([]);
    expect(settingsIn(doc, "scoring").map((s) => s.id)).toEqual(["lineMin"]);
  });

  it("changes a value, a payout and the tier starts as data, and nothing else", () => {
    const next = withSetting(doc, "kinds", 6);
    expect(next.settings.find((s) => s.id === "kinds")!.default).toBe(6);
    expect(doc.settings.find((s) => s.id === "kinds")!.default).toBe(4);
    expect(withPayout(doc, "clear", { growth: "superlinear", cap: 30 }).payouts[0]).toMatchObject({ growth: "superlinear", cap: 30 });
    expect(withPayout(withPayout(doc, "clear", { cap: 30 }), "clear", { cap: null }).payouts[0]!.cap).toBeUndefined();
    const judged = withEvaluation(doc, { tier: "sharp", at: 250 });
    expect(judged.evaluation).toEqual({ ...FIRST_TIER_STARTS, tierStarts: { ...FIRST_TIER_STARTS.tierStarts, sharp: 250 } });
    expect(withEvaluation(judged, null).evaluation).toBeUndefined();
    expect(openProject(STARTER, withDoc(judged), { parts }).lacks).not.toContain("it does not say where its tiers start, so its rounds cannot be judged");
  });

  it("reads a list typed as text", () => {
    expect(readList("1, 2 3")).toEqual([1, 2, 3]);
    expect(readList("1, x")).toBeNull();
  });
});
