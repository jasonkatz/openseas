import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { documentProblem, type Document } from "@openseas/puzzle";
import { versionOwed, withHistoryLine, withMechanic } from "../src/workspace/sheet.js";

/** The project's own sheet (ADR 0159): what a change owes the version, and the line that raises it. */

const swap = JSON.parse(readFileSync(join(fileURLToPath(import.meta.url), "../../../../puzzles/swap/puzzle.json"), "utf8")) as Document;
const moved: Document = { ...swap, round: { ...swap.round, logLimit: swap.round.logLimit + 1 } };

describe("the project's sheet", () => {
  it("owes nothing for wording, or with nothing merged", () => {
    expect(versionOwed(null, swap)).toBeNull();
    expect(versionOwed(swap, swap)).toMatchObject({ was: "0.2", owes: false, raised: false });
    const worded = withMechanic(swap, "Trade two pieces");
    expect(worded.mechanic).toBe("Trade two pieces");
    expect(versionOwed(swap, worded)!.owes).toBe(false);
    expect(withMechanic(swap, swap.mechanic)).toBe(swap);
  });

  it("owes the next minor for a change that is not wording", () => {
    expect(versionOwed(swap, moved)).toEqual({ was: "0.2", owes: true, raised: false, next: "0.3", line: "" });
  });

  it("raises the version by the line its history keeps, and puts both back when the line is emptied", () => {
    const lined = withHistoryLine(swap, moved, "  One more entry in the log ");
    expect(lined.version).toBe("0.3");
    expect(lined.history).toEqual([...swap.history, { version: "0.3", description: "One more entry in the log" }]);
    expect(documentProblem(lined)).toBeNull();
    expect(versionOwed(swap, lined)).toMatchObject({ raised: true, next: "0.3", line: "One more entry in the log" });
    // Written again, the line is replaced and the version rises no further.
    const again = withHistoryLine(swap, lined, "The log holds one more");
    expect(again.version).toBe("0.3");
    expect(again.history).toHaveLength(swap.history.length + 1);
    expect(withHistoryLine(swap, lined, "One more entry in the log")).toBe(lined);
    const bare = withHistoryLine(swap, lined, "");
    expect(bare.version).toBe("0.2");
    expect(bare.history).toEqual(swap.history);
  });

  it("keeps a version raised by hand, a major too", () => {
    const major: Document = { ...moved, version: "1.0", history: [...swap.history, { version: "1.0", description: "A stored round moved" }] };
    expect(versionOwed(swap, major)).toMatchObject({ raised: true, next: "1.0", line: "A stored round moved" });
    expect(withHistoryLine(swap, major, "Rounds replay anew").version).toBe("1.0");
  });
});
