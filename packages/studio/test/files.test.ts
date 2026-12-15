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

import { languageOf, linesOf, tokensOf } from "../src/workspace/code/tokens.js";

describe("a file read in Files is coloured (ADR 0170)", () => {
  it("cuts JSON into keys, strings, numbers and words, and loses none of the text", () => {
    const text = '{\n  "id": "swap",\n  "n": -1.5e3,\n  "on": true\n}';
    const tokens = tokensOf(text, "json");
    expect(tokens.map((t) => t.text).join("")).toBe(text);
    expect(tokens.filter((t) => t.kind === "key").map((t) => t.text)).toEqual(['"id"', '"n"', '"on"']);
    expect(tokens.filter((t) => t.kind === "string").map((t) => t.text)).toEqual(['"swap"']);
    expect(tokens.filter((t) => t.kind === "number").map((t) => t.text)).toEqual(["-1.5e3"]);
    expect(tokens.filter((t) => t.kind === "keyword").map((t) => t.text)).toEqual(["true"]);
  });
  it("cuts TypeScript into comments, keywords, types and strings, a comment's quote and a string's slashes left alone", () => {
    const text = "// it's one\nconst a: Ctx = part<TraceMove>({ name: \"a//b\" }); /* two\nlines */";
    const tokens = tokensOf(text, "ts");
    expect(tokens.map((t) => t.text).join("")).toBe(text);
    expect(tokens.filter((t) => t.kind === "comment").map((t) => t.text)).toEqual(["// it's one", "/* two\nlines */"]);
    expect(tokens.filter((t) => t.kind === "keyword").map((t) => t.text)).toEqual(["const"]);
    expect(tokens.filter((t) => t.kind === "type").map((t) => t.text)).toEqual(["Ctx", "TraceMove"]);
    expect(tokens.filter((t) => t.kind === "string").map((t) => t.text)).toEqual(['"a//b"']);
    expect(linesOf(tokens).length).toBe(3);
  });
  it("reads a file by its name, and leaves any other plain", () => {
    expect([languageOf("puzzle.json"), languageOf("parts.ts"), languageOf("design.md")]).toEqual(["json", "ts", null]);
    expect(tokensOf("# a", null)).toEqual([{ kind: "plain", text: "# a" }]);
  });
});
