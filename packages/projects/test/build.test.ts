import { describe, expect, it } from "vitest";
import { boardProblems, buildBoard, buildParts, openProject, partsProblems } from "../src/index.js";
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

describe("building a board file where it is edited (ADR 0109, ADR 0110)", () => {
  const ONE_LINE = `import { board, grid, drag } from "@openseas/board";\nimport document from "./puzzle.json" with { type: "json" };\nexport default board(document, [grid(), drag()]);\n`;

  it("builds a board file into the parts it lists, and a project opens on that board", () => {
    const built = buildBoard(ONE_LINE, doc);
    expect("parts" in built && built.parts.map((p) => p.name)).toEqual(["grid", "drag"]);
    const opened = openProject("swap", { ...swap.files, "board.ts": ONE_LINE }, swap.composed, undefined, built);
    expect(opened.boardProblem).toBeNull();
    expect(opened.board!.parts.map((p) => p.name)).toEqual(["grid", "drag"]);
    expect(opened.state).toBe(swap.state);
  });

  it("draws a project with no board file on the stock board", () => {
    expect(swap.files["board.ts"]).toBeUndefined();
    expect(swap.boardProblem).toBeNull();
    expect(swap.board!.parts.map((p) => p.name)).toEqual(["grid", "drag"]);
  });

  it("refuses a clock, a timer and any import but the SDK and the document, each with its line", () => {
    expect(boardProblems(ONE_LINE)).toEqual([]);
    expect(boardProblems(`${ONE_LINE}setTimeout(() => {}, 5);`)[0]).toContain("line 4 names setTimeout");
    expect(boardProblems(`${ONE_LINE}requestAnimationFrame(() => {});`)[0]).toContain("names requestAnimationFrame");
    expect(boardProblems(`${ONE_LINE}const t = performance.now();`)[0]).toContain("names performance");
    expect(boardProblems(`import React from "react";\n${ONE_LINE}`)[0]).toContain("imports react");
    expect(boardProblems(`import { rules } from "@openseas/puzzle";\n${ONE_LINE}`)[0]).toContain("a board file imports only @openseas/board and ./puzzle.json");
  });

  it("says why a board file builds nothing, and the stock board draws the project meanwhile", () => {
    const stops = buildBoard(ONE_LINE.replace("[grid(), drag()]", "[grid(), grid()]"), doc);
    expect("problem" in stops && stops.problem).toContain("listed twice");
    expect(buildBoard("export default 5;", doc)).toEqual({ problem: "the board file must export, as its default, what board() returns" });
    expect("problem" in buildBoard("export default board(", doc)).toBe(true);
    const opened = openProject("swap", { ...swap.files, "board.ts": "export default 5;" }, swap.composed, undefined, buildBoard("export default 5;", doc));
    expect(opened.boardProblem).toContain("must export");
    expect(opened.board!.parts.map((p) => p.name)).toEqual(["grid", "drag"]);
    expect(opened.lacks.some((l) => l.includes("its board file draws nothing"))).toBe(true);
    expect(opened.state).toBe("valid");
  });
});
