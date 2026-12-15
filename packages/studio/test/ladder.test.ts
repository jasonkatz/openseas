import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { documentProblem, shapeProblems, type Document } from "@openseas/puzzle";
import { openProject } from "@openseas/projects";
import { stageHolds, stageProblem, stageRemoved, stageRenamed, stageRestored, staged, taughtAt, untaught, withAdvance, withLayerAt, withRule, withStage } from "../src/workspace/ladder.js";

/** The ladder changed in Judgement (ADR 0160): stages added, renamed and removed, layers moved, rules worded, bars set. */

const folder = (id: string): Record<string, string> =>
  Object.fromEntries(["puzzle.json", "words.json", "witness.json", "skin.json"].map((f) => [f, readFileSync(join(fileURLToPath(import.meta.url), `../../../../puzzles/${id}/${f}`), "utf8")]));
const files = folder("salvage");
const salvage = JSON.parse(files["puzzle.json"]!) as Document;
const swap = JSON.parse(readFileSync(join(fileURLToPath(import.meta.url), "../../../../puzzles/swap/puzzle.json"), "utf8")) as Document;
const whole = (doc: Document): void => {
  expect(shapeProblems(doc)).toEqual([]);
  expect(documentProblem(doc)).toBeNull();
};

describe("the ladder, edited", () => {
  it("adds a stage just before the whole puzzle, with a bar and its two texts", () => {
    const next = withStage(salvage, "chains");
    expect(next.ladder.map((s) => s.stage)).toEqual(["paths", "streak", "loops", "chains", "full"]);
    expect(next.ladder[3]).toEqual({ stage: "chains", adds: [], advance: { measure: "best-round", threshold: 1 } });
    expect(next.texts.filter((x) => x.key.startsWith("stage.chains")).map((x) => [x.key, x.form])).toEqual([
      ["stage.chains", "line"],
      ["stage.chains_intro", "line"],
    ]);
    expect(next.texts.every((x) => x.description !== "")).toBe(true);
    whole(next);
  });

  it("refuses an id that is none, or taken, and adds no stage where the rules are one layer", () => {
    expect(stageProblem(salvage, "")).toBe("empty");
    expect(stageProblem(salvage, "Chains")).toBe("shape");
    expect(stageProblem(salvage, "full")).toBe("taken");
    expect(stageProblem(salvage, "chains")).toBeNull();
    expect(withStage(salvage, "paths")).toBe(salvage);
    expect(staged(swap)).toBe(false);
    expect(withStage(swap, "first")).toBe(swap);
  });

  it("renames a stage with its texts, their words and the rounds kept at it", () => {
    const next = stageRenamed(files, "streak", "chains");
    const doc = JSON.parse(next["puzzle.json"]!) as Document;
    expect(doc.ladder.map((s) => s.stage)).toEqual(["paths", "chains", "loops", "full"]);
    expect(doc.texts.some((x) => x.key.startsWith("stage.streak"))).toBe(false);
    expect(doc.texts.find((x) => x.key === "stage.chains")!.description).toContain("the stage chains");
    whole(doc);
    const words = JSON.parse(next["words.json"]!) as Record<string, string>;
    expect(words["stage.chains"]).toBe("Streak and crates");
    expect(words["stage.streak_intro"]).toBeUndefined();
    expect(Object.keys(words)).toHaveLength(Object.keys(JSON.parse(files["words.json"]!) as object).length);
    const kept = JSON.parse(next["witness.json"]!) as { stage: string; read: { stage: string } }[];
    expect(kept.map((k) => k.stage)).toEqual((JSON.parse(files["witness.json"]!) as { stage: string }[]).map((k) => (k.stage === "streak" ? "chains" : k.stage)));
    expect(kept.every((k) => k.read.stage === k.stage)).toBe(true);
    // A round is kept one to a line, as Checks writes them.
    expect(next["witness.json"]!.split("\n")).toHaveLength(files["witness.json"]!.split("\n").length);
    // The layer of the same name is a part of the rules, and is not the stage: it keeps its name.
    expect(doc.layers.map((l) => l.id)).toEqual(salvage.layers.map((l) => l.id));
    expect(doc.ladder[1]!.adds).toEqual(["streak", "prizes"]);
  });

  it("does not rename the whole puzzle, or onto a stage there is", () => {
    expect(stageRenamed(files, "full", "all")).toBe(files);
    expect(stageRenamed(files, "streak", "loops")).toBe(files);
    expect(stageRenamed(files, "nowhere", "chains")).toBe(files);
  });

  it("the project still opens valid after a rename", () => {
    const merged = openProject("salvage", files, null);
    const next = openProject("salvage", stageRenamed(files, "streak", "chains"), null);
    // With no parts built both are invalid for that alone: the rename adds no other reason.
    expect(next.invalid).toEqual(merged.invalid);
  });

  it("keeps a stage that teaches a layer, and says which", () => {
    expect(stageRemoved(salvage, "streak")).toBeNull();
    expect(stageHolds(salvage, "streak").map((r) => [r.what, r.name])).toEqual([
      ["layer", "streak"],
      ["layer", "prizes"],
    ]);
    expect(stageRemoved(salvage, "full")).toBeNull();
  });

  it("removes a stage that teaches nothing, with its texts, and puts it back where it was", () => {
    const emptied = withLayerAt(withLayerAt(salvage, "streak", "loops"), "prizes", "loops");
    expect(emptied.ladder[1]!.adds).toEqual([]);
    expect(emptied.ladder[2]!.adds).toEqual(["loops", "bounty", "streak", "prizes"]);
    const out = stageRemoved(emptied, "streak")!;
    expect(out.doc.ladder.map((s) => s.stage)).toEqual(["paths", "loops", "full"]);
    expect(out.doc.texts.some((x) => x.key.startsWith("stage.streak"))).toBe(false);
    whole(out.doc);
    const back = stageRestored(out.doc, out.gone);
    expect(back.ladder.map((s) => s.stage)).toEqual(["paths", "streak", "loops", "full"]);
    expect(back.ladder[1]!.advance).toEqual(salvage.ladder[1]!.advance);
    expect(back.texts.filter((x) => x.key.startsWith("stage.streak"))).toHaveLength(2);
    expect(stageRestored(back, out.gone)).toBe(back);
  });

  it("teaches a layer at exactly one stage", () => {
    expect(taughtAt(salvage, "prizes")).toBe("streak");
    const moved = withLayerAt(salvage, "prizes", "full");
    expect(taughtAt(moved, "prizes")).toBe("full");
    expect(moved.ladder.flatMap((s) => s.adds).sort()).toEqual(salvage.ladder.flatMap((s) => s.adds).sort());
    expect(untaught(moved)).toEqual([]);
    expect(withLayerAt(salvage, "prizes", "streak")).toBe(salvage);
    expect(withLayerAt(salvage, "nothing", "full")).toBe(salvage);
    expect(withLayerAt(salvage, "prizes", "nowhere")).toBe(salvage);
    expect(untaught({ ...salvage, ladder: salvage.ladder.map((s) => ({ ...s, adds: s.adds.filter((x) => x !== "bounty") })) })).toEqual(["bounty"]);
    whole(moved);
  });

  it("words a layer's rule", () => {
    const next = withRule(salvage, "prizes", "  crates sink as you dig ");
    expect(next.layers.find((l) => l.id === "prizes")!.rule).toBe("crates sink as you dig");
    expect(withRule(next, "prizes", "crates sink as you dig")).toBe(next);
    expect(withRule(salvage, "nothing", "x")).toBe(salvage);
  });

  it("sets the bar a stage is passed by, and none for the whole puzzle", () => {
    const by = withAdvance(salvage, "paths", { measure: "wins" });
    expect(by.ladder[0]!.advance).toEqual({ measure: "wins", threshold: 120 });
    expect(withAdvance(by, "paths", { threshold: 3.4 }).ladder[0]!.advance).toEqual({ measure: "wins", threshold: 3 });
    expect(withAdvance(salvage, "paths", { threshold: 0 }).ladder[0]!.advance!.threshold).toBe(1);
    expect(withAdvance(salvage, "paths", { threshold: 120 })).toBe(salvage);
    expect(withAdvance(salvage, "full", { threshold: 5 })).toBe(salvage);
    whole(by);
  });
});
