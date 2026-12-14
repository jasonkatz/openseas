import type { Document } from "@openseas/puzzle";

/** The files of a project that are code (ADR 0105, ADR 0109): the rules, and the board. */
export const CODE_FILES = ["parts.ts", "board.ts"] as const;
export type CodeFile = (typeof CODE_FILES)[number];

/** A file's short name, for a message key and a test id. */
export const CODE_KEY: Readonly<Record<CodeFile, "parts" | "board">> = { "parts.ts": "parts", "board.ts": "board" };

/** One thing wrong in a file, where it is. */
export interface CodeProblem {
  readonly line: number;
  readonly column: number;
  readonly message: string;
}

/** The line a build's refusal names, when it names one: "line 3 names Math.random", or a file that "does not parse: … (3:9)". */
export const lineOf = (why: string): number | null => {
  const at = /^line (\d+)\b/.exec(why) ?? /\((\d+):\d+\)$/.exec(why);
  return at ? Number(at[1]) : null;
};

/**
 * A board file to start from: the stock board written out (ADR 0109 decision 1), so a project that takes a board
 * of its own plays exactly as it did, and its author changes it from there.
 */
export function starterBoard(document: Document | null, name: string): string {
  const first = document?.moves.find((m) => {
    const fields = Object.keys(m.fields);
    return fields.length >= 1 && fields.length <= 2 && fields.every((f) => m.fields[f] === "place");
  });
  const gesture = first ? (Object.keys(first.fields).length === 2 ? "drag" : "tap") : null;
  const names = ["board", ...(gesture ? [gesture] : []), "grid"].sort();
  const parts = gesture ? `grid(), ${gesture}(${JSON.stringify(first!.id)})` : "grid()";
  return [
    `// ${name}'s board: the stock grid${gesture ? `, and a ${gesture} that makes its move` : ""}.`,
    "// A part of its own goes ahead of a stock one, to draw or play something its own way.",
    `import { ${names.join(", ")} } from "@openseas/board";`,
    'import document from "./puzzle.json" with { type: "json" };',
    "",
    `export default board(document, [${parts}]);`,
    "",
  ].join("\n");
}

/**
 * The line a part's definition begins on, from 0, or -1: the statement that holds `name: "<id>"`, found by walking up
 * from that line to the first that is not indented. Not the first place the name is said.
 */
export function definedAt(text: string, id: string): number {
  const lines = text.split("\n");
  const named = lines.findIndex((l) => new RegExp(`^\\s+name:\\s*["'\`]${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'\`]`).test(l));
  if (named < 0) return lines.findIndex((l) => l.includes(`"${id}"`));
  for (let i = named; i >= 0; i--) if (/^\S/.test(lines[i]!) && !/^[)}\]]/.test(lines[i]!)) return i;
  return named;
}

/** The files a project is known by, in the order they are read: the document, its code, its look and words, then what holds it. */
const FIRST = ["puzzle.json", "parts.ts", "board.ts", "skin.json", "words.json", "scenarios.json", "witness.json", "design.md"];

/** A project's files in reading order: the known ones first, any other after them by name. */
export function filesInOrder(files: Readonly<Record<string, string>>): readonly string[] {
  const names = Object.keys(files);
  return [...FIRST.filter((f) => names.includes(f)), ...names.filter((f) => !FIRST.includes(f)).sort()];
}
