import { describe, expect, it } from "vitest";
import { changedRuns, strays, textKind, type Run } from "../src/workspace/words.js";

/** Words, a part of Skin (ADR 0140, ADR 0162): the kind a key is listed under, and the values a text may not show. */

describe("the words of a skin", () => {
  it("lists a key under what stands before its dot", () => {
    expect(textKind("name")).toBe("puzzle");
    expect(textKind("how_to")).toBe("puzzle");
    expect(textKind("stage.full_intro")).toBe("stage");
    expect(textKind("piece.kind_1")).toBe("piece");
    expect(textKind("event.clear")).toBe("callout");
    expect(textKind("callout.quad")).toBe("callout");
    expect(textKind("reason.round_over")).toBe("reason");
    expect(textKind("banner")).toBe("other");
    expect(textKind("puzzle.thing")).toBe("other");
  });

  it("names each value a text shows that its key does not declare, once", () => {
    expect(strays("Clear {lines} for {points}", ["points"])).toEqual(["lines"]);
    expect(strays("{a} and {a} and {b}")).toEqual(["a", "b"]);
    expect(strays("Nothing shown, and { not this }", [])).toEqual([]);
    expect(strays("{points}", ["points"])).toEqual([]);
  });
});

describe("what changed inside a text", () => {
  const now = (runs: readonly Run[]): string => runs.filter((r) => r.is !== "gone").map((r) => r.text).join("");
  const was = (runs: readonly Run[]): string => runs.filter((r) => r.is !== "added").map((r) => r.text).join("");

  it("marks a sentence added at the end as one run", () => {
    expect(changedRuns("Swipe and rods slide.", "Swipe and rods slide. With keys: an arrow swipes that way.")).toEqual([
      { text: "Swipe and rods slide.", is: "same" },
      { text: " With keys: an arrow swipes that way.", is: "added" },
    ]);
  });

  it("says what was taken out and what came in its place", () => {
    const runs = changedRuns("Clear a line of three.", "Clear a row of three.");
    expect(runs.filter((r) => r.is !== "same")).toEqual([
      { text: "line", is: "gone" },
      { text: "row", is: "added" },
    ]);
  });

  it("is nothing but the text where nothing changed, and all of it where there was none", () => {
    expect(changedRuns("Cooling", "Cooling")).toEqual([{ text: "Cooling", is: "same" }]);
    expect(changedRuns("", "Cooling down")).toEqual([{ text: "Cooling down", is: "added" }]);
    expect(changedRuns("Cooling", "")).toEqual([{ text: "Cooling", is: "gone" }]);
    expect(changedRuns("", "")).toEqual([]);
  });

  it("always reads back as both texts whole, breaks and spaces too", () => {
    const pairs: [string, string][] = [
      ["a b c", "a  b\nc d"],
      ["one two three four", "four three two one"],
      ["  lead", "lead  "],
      ["x ".repeat(700), "y ".repeat(650) + "x"],
      ["The round is over.", "That round is not over yet."],
    ];
    for (const [a, b] of pairs) {
      const runs = changedRuns(a, b);
      expect(was(runs)).toBe(a);
      expect(now(runs)).toBe(b);
      for (let i = 1; i < runs.length; i++) expect(runs[i]!.is).not.toBe(runs[i - 1]!.is);
    }
  });
});
