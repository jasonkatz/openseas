// Opening a project, and the panels its document describes, on the stock starter: it has a project's shape
// and is no project.
import { describe, expect, it } from "vitest";
import { witnessPlayed, type Composed, type Document, type Witness } from "@openseas/puzzle";
import { FIRST_TIER_STARTS, STARTER, asLine, copyFiles, isLine, jsonFile, openProject, readList, scoringBy, sectionOf, settingsIn, wordsLack, withEvaluation, withPayout, withSetting } from "../src/index.js";
import { STARTER_DIR, filesOf } from "../src/node.js";

const files = filesOf(STARTER_DIR);
const parts = ((await import("../starter/parts.js")) as { default: Composed }).default.parts;
const doc = JSON.parse(files["puzzle.json"]!) as Document;
const withDoc = (d: Document): Record<string, string> => ({ ...files, "puzzle.json": jsonFile(d) });

describe("opening a project", () => {
  it("is valid and lacks nothing, with one stage, no tier starts and no witness round: nothing past valid is asked (ADR 0142)", () => {
    const p = openProject(STARTER, files, { parts });
    expect(p.state).toBe("valid");
    expect(p.document!.evaluation).toBeUndefined();
    expect(p.witnesses).toEqual([]);
    expect(p.lacks).toEqual([]);
  });

  it("lacks a witness round that no longer gives the read recorded for it, and plays all the same", () => {
    const kept = witnessPlayed(openProject(STARTER, files, { parts }).composed!, "kept", "full");
    const held = (w: Witness) => openProject(STARTER, { ...files, "witness.json": jsonFile([w]) }, { parts });
    expect(held(kept).lacks).toEqual([]);
    const moved = held({ ...kept, read: { ...kept.read, score: kept.read.score + 1 } });
    expect(moved.state).toBe("valid");
    expect(moved.lacks).toEqual([`the witness round on seed kept at stage full no longer gives the read recorded for it: score changed (the score was ${kept.read.score + 1} and is ${kept.read.score})`]);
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
    // A mark, and where points rise from, name a place field of the event.
    expect(open({ events: { swap: { cues: [], marks: [{ ring: "a" }] }, clear: { cues: [], marks: [{ line: "pieces", color: "teal" }], points: "pieces" } } }).lacks.filter((l) => l.includes("its skin"))).toEqual([]);
    expect(open({ events: { swap: { cues: [], points: "b" } } }).lacks).toContain("its skin raises the points of swap from b, and that event carries no points");
    expect(open({ events: { swap: { cues: [], marks: [{ line: "a" }, { ring: "nowhere" }] } } }).lacks).toEqual(expect.arrayContaining(["its skin draws a line for swap at a, which is no places of that event", "its skin draws a ring for swap at nowhere, which is no place or places of that event"]));
    expect(open({ events: { swap: { cues: [], points: "nowhere" } } }).lacks).toContain("its skin raises the points of swap from nowhere, which is no place or places of that event");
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

describe("a project's words, held to the keys its document declares (ADR 0140)", () => {
  const words = JSON.parse(files["words.json"]!) as Record<string, string>;
  const lacksWith = (change: Record<string, string>, d: Document = doc): string[] => wordsLack(d, { ...words, ...change });

  it("lacks nothing as the starter is written", () => {
    expect(lacksWith({})).toEqual([]);
  });

  it("lacks a line that breaks, and lets prose run over lines", () => {
    expect(lacksWith({ name: "New\npuzzle" })).toEqual(["its text for name runs over more than one line, and name is a line"]);
    expect(lacksWith({ how_to: "Swap two pieces.\n\nLine up three." })).toEqual([]);
    expect(isLine({ form: "prose" })).toBe(false);
    expect(asLine("New\r\n  puzzle")).toBe("New puzzle");
  });

  it("lacks a text that shows a value its key does not declare", () => {
    expect(lacksWith({ name: "Round {count}" })).toEqual(["its text for name shows {count}, which name does not declare"]);
    const shown: Document = { ...doc, texts: doc.texts.map((x) => (x.key === "name" ? { ...x, placeholders: ["count"] } : x)) };
    expect(lacksWith({ name: "Round {count}" }, shown)).toEqual([]);
  });

  it("lacks what a text key is for while its description is empty, and is no document while the key says neither that nor its form (ADR 0145)", () => {
    const empty: Document = { ...doc, texts: doc.texts.map((x) => (x.key === "name" ? { ...x, description: " " } : x)) };
    expect(openProject(STARTER, withDoc(empty), { parts }).lacks).toContain("its text key name has no description, so nobody writing its words knows what it is");
    expect(openProject(STARTER, withDoc(empty), { parts }).state).toBe("valid");
    const bare = { ...doc, texts: doc.texts.map((x) => (x.key === "name" ? { key: x.key } : x)) } as unknown as Document;
    const opened = openProject(STARTER, withDoc(bare), { parts });
    expect(opened.state).toBe("invalid");
    expect(opened.invalid).toEqual(["its document is not a puzzle document: texts[name] has no description", "its document is not a puzzle document: texts[name] has no form"]);
    expect(openProject(STARTER, files, { parts }).lacks.filter((l) => l.includes("text key"))).toEqual([]);
  });
});

describe("the panels a document describes", () => {
  it("puts the board and the round's length in Setup, the deal in Tuning, and what pays in Scoring", () => {
    expect(settingsIn(doc, "setup").map((s) => s.id)).toEqual(["width", "height", "kinds", "moves"]);
    expect(settingsIn(doc, "tuning")).toEqual([]);
    expect(settingsIn(doc, "scoring").map((s) => s.id)).toEqual(["lineMin"]);
  });

  it("cuts tempo in two by what an ending reads: the round's length in Setup, its pace in Tuning (ADR 0139)", () => {
    const paced: Document = { ...doc, settings: [...doc.settings, { id: "dropEvery", type: "whole", default: 8, min: 1, max: 60, description: "ticks between drops", group: "tempo" }] };
    expect(sectionOf(paced, paced.settings.find((s) => s.id === "moves")!)).toBe("round");
    expect(sectionOf(paced, paced.settings.at(-1)!)).toBe("pace");
    expect(settingsIn(paced, "setup").map((s) => s.id)).toEqual(["width", "height", "kinds", "moves"]);
    expect(settingsIn(paced, "tuning").map((s) => s.id)).toEqual(["dropEvery"]);
  });

  it("stands a scoring setting under the payout, multiplier or streak it sizes, once, and leaves the rest (ADR 0139)", () => {
    const setting = (id: string, group: "scoring" | "deal" = "scoring") => ({ id, type: "whole" as const, default: 1, min: 0, max: 9, description: id, group });
    const scored: Document = {
      ...doc,
      settings: [...doc.settings, setting("clearPoints"), setting("clearCap"), setting("chainPercent"), setting("grace"), setting("dealt", "deal")],
      payouts: [{ ...doc.payouts[0]!, reads: ["clearPoints", "dealt"], cap: "clearCap" }, { ...doc.payouts[0]!, id: "again", reads: ["clearPoints"] }],
      multipliers: [{ id: "chain", description: "chain", scales: ["clear"], on: "clear", by: { percent: "chainPercent" } }],
      streak: { builds: { event: "clear" }, grace: "grace", breaksOn: [] },
    };
    const by = scoringBy(scored);
    expect(by.payouts.clear!.map((s) => s.id)).toEqual(["clearPoints", "clearCap"]);
    expect(by.payouts.again).toEqual([]);
    expect(by.multipliers.chain!.map((s) => s.id)).toEqual(["chainPercent"]);
    expect(by.streak.map((s) => s.id)).toEqual(["grace"]);
    expect(by.rest.map((s) => s.id)).toEqual(["lineMin"]);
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
  });

  it("reads a list typed as text", () => {
    expect(readList("1, 2 3")).toEqual([1, 2, 3]);
    expect(readList("1, x")).toBeNull();
  });
});
