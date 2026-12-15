import { describe, expect, it } from "vitest";
import { strays, textKind } from "../src/workspace/words.js";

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
