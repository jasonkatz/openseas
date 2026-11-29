import { describe, expect, it } from "vitest";
import { buildParts, openProject, partsProblems } from "../src/index.js";
import { loadProject } from "../src/node.js";

const swap = await loadProject("swap");
const doc = JSON.parse(swap.files["puzzle.json"]!);

describe("building a parts file where it is edited", () => {
  it("builds Swap's own parts file into the parts it composes, which open the same project", () => {
    const built = buildParts(swap.files["parts.ts"]!, doc);
    expect("parts" in built && built.parts.map((p) => p.name)).toEqual(swap.composed!.parts.map((p) => p.name));
    const opened = openProject("swap", swap.files, "parts" in built ? built : null);
    expect(opened.state).toBe(swap.state);
  });

  it("builds a changed file: a part dropped is a part gone", () => {
    const built = buildParts(swap.files["parts.ts"]!.replace(", refill()", ""), doc);
    expect("parts" in built && built.parts.length).toBe(swap.composed!.parts.length - 1);
  });

  it("keeps the puzzle's own points rule, so a project opens and plays with it", () => {
    const built = buildParts(swap.files["parts.ts"]!.replace("refill()])", "refill()], { pointsFor: (_e, paid) => paid * 2 })"), doc);
    expect("pointsFor" in built && typeof built.pointsFor).toBe("function");
    const opened = openProject("swap", swap.files, "parts" in built ? built : null);
    expect(opened.composed!.rules.pointsFor!({ event: "clear", fields: {} } as never, 5)).toBe(10);
  });

  it("refuses what a rule may not name, an import it may not make, and says why", () => {
    expect(partsProblems("const t = Date.now();")[0]).toMatch(/line 1 names Date/);
    expect(partsProblems("// Date is fine in a comment")).toEqual([]);
    expect(partsProblems('import x from "node:fs";')[0]).toMatch(/imports node:fs/);
    expect(buildParts("const r = Math.random();", doc)).toMatchObject({ problem: expect.stringMatching(/Math\.random/) });
  });

  it("says what is wrong with a file that does not parse, stops, or exports something else", () => {
    expect(buildParts("export default rules(", doc)).toMatchObject({ problem: expect.stringMatching(/does not parse/) });
    expect(buildParts('import { rules } from "@openseas/puzzle";\nthrow new Error("no");', doc)).toMatchObject({ problem: "the parts file stops: no" });
    expect(buildParts("export default 1;", doc)).toMatchObject({ problem: expect.stringMatching(/what rules\(\) returns/) });
  });
});
