import { describe, expect, it } from "vitest";
import { definedAt, filesInOrder } from "../src/workspace/code/files.js";

describe("Files, the project's folder read whole (ADR 0169)", () => {
  it("lists the document first, then the code, the look and words, what holds it, and any other by name", () => {
    expect(filesInOrder({ "design.md": "", "zeta.txt": "", "words.json": "", "parts.ts": "", "puzzle.json": "", "alpha.txt": "", "witness.json": "" })).toEqual(["puzzle.json", "parts.ts", "words.json", "witness.json", "design.md", "alpha.txt", "zeta.txt"]);
  });
});

describe("a link to a part lands on its definition (ADR 0169)", () => {
  const text = ['const counted = (e) => e.set("paths", 1);', "", "/** The verb. */", "const paths = part<TraceMove>({", '  name: "paths",', '  rule: "draw",', "});", "", "export default compose(document, [", "  paths,", "]);"].join("\n");
  it("is the line its statement begins on, not the first line that says its name", () => {
    expect(definedAt(text, "paths")).toBe(3);
  });
  it("falls back to the first line that says the name where no part is named so", () => {
    expect(definedAt(text, "draw")).toBe(5);
    expect(definedAt(text, "nothing")).toBe(-1);
  });
});
