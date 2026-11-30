import { transform } from "sucrase";
import * as boardSdk from "@openseas/board";
import type { BoardPart } from "@openseas/board";
import * as puzzle from "@openseas/puzzle";
import type { Part } from "@openseas/puzzle";
import type { Composition } from "./project.js";

/**
 * Building a parts file where it is edited (ADR 0105). A parts file is the one file of a project that is
 * code. Merged, it is built with the host that deals it. Edited in the studio, it is built here, in the
 * page, from its text: its types stripped, its two imports given what they name, and it run once to read
 * the parts it composes. Nothing it builds reaches a server: a round played on it is a studio round.
 */

/** What a parts file may import: the puzzle engine, and its own document beside it. */
export const PARTS_IMPORTS = ["@openseas/puzzle", "./puzzle.json"] as const;

/**
 * What a parts file may never name, held to what the puzzle engine holds itself to (ADR 0003, ADR 0092): no
 * clock, no chance but the round's, no timer, no host. A line that is only a comment is not read.
 */
const IMPURE: readonly [RegExp, string][] = [
  [/\bDate\b/, "Date"],
  [/\bMath\.random\b/, "Math.random"],
  [/\bsetTimeout\b/, "setTimeout"],
  [/\bsetInterval\b/, "setInterval"],
  [/\bperformance\b/, "performance"],
  [/\bprocess\b/, "process"],
  [/\bconsole\b/, "console"],
  [/\bfetch\b/, "fetch"],
  [/\brequire\b/, "require"],
  [/\bimport\s*\(/, "import()"],
  [/\beval\b/, "eval"],
  [/\bFunction\b/, "Function"],
  [/\bglobalThis\b/, "globalThis"],
  [/\bwindow\b/, "window"],
  [/\bdocument\.\w+\s*\(/, "the page's document"],
  [/\blocalStorage\b/, "localStorage"],
];

/** Every way a parts file's text breaks the rules a parts file keeps, as sentences. None means it may be built. */
export function partsProblems(source: string): string[] {
  const found: string[] = [];
  source.split("\n").forEach((line, i) => {
    const code = line.trimStart();
    if (code.startsWith("//") || code.startsWith("*") || code.startsWith("/*")) return;
    for (const [re, name] of IMPURE) if (re.test(line)) found.push(`line ${i + 1} names ${name}: a rule may use only the round's own state and chance`);
    const from = /\bfrom\s+["']([^"']+)["']/.exec(line)?.[1];
    if (from !== undefined && !(PARTS_IMPORTS as readonly string[]).includes(from)) found.push(`line ${i + 1} imports ${from}: a parts file imports only ${PARTS_IMPORTS.join(" and ")}`);
  });
  return found;
}

export type Built = Composition | { readonly problem: string };

/**
 * Build a parts file from its text, against the document beside it. It must export, as its default, what
 * `rules()` returns. A file that breaks a rule, does not parse, throws, or exports anything else builds
 * nothing and says why in one sentence.
 */
export function buildParts(source: string, document: unknown): Built {
  const wrong = partsProblems(source);
  if (wrong.length > 0) return { problem: wrong[0]! };
  let code: string;
  try {
    code = transform(source, { transforms: ["typescript", "imports"], production: true }).code;
  } catch (e) {
    return { problem: `the parts file does not parse: ${(e as Error).message.split("\n")[0]}` };
  }
  const given: Record<string, unknown> = { "@openseas/puzzle": puzzle, "./puzzle.json": { __esModule: true, default: document } };
  const module = { exports: {} as Record<string, unknown> };
  const take = (name: string): unknown => {
    if (!(name in given)) throw new Error(`a parts file imports only ${PARTS_IMPORTS.join(" and ")}, not ${name}`);
    return given[name];
  };
  try {
    // The file's own code, run once with nothing in reach but its two imports.
    new Function("require", "exports", "module", `"use strict";\n${code}`)(take, module.exports, module);
  } catch (e) {
    return { problem: `the parts file stops: ${(e as Error).message}` };
  }
  const made = module.exports.default as { parts?: unknown; pointsFor?: unknown } | undefined;
  if (!made || !Array.isArray(made.parts)) return { problem: "the parts file must export, as its default, what rules() returns" };
  return { parts: made.parts as Part<any>[], ...(typeof made.pointsFor === "function" ? { pointsFor: made.pointsFor as NonNullable<Composition["pointsFor"]> } : {}) };
}

// ---- the board file (ADR 0109, ADR 0110)

/** What a board file may import: the board SDK, and its own document beside it. */
export const BOARD_IMPORTS = ["@openseas/board", "./puzzle.json"] as const;

/**
 * Every way a board file's text breaks the rules a board file keeps, as sentences: it names no clock and no
 * timer, since all motion runs on the board SDK's clock, and it imports only the SDK and its document.
 */
export function boardProblems(source: string): string[] {
  const found: string[] = [];
  source.split("\n").forEach((line, i) => {
    const code = line.trimStart();
    if (code.startsWith("//") || code.startsWith("*") || code.startsWith("/*")) return;
    for (const [re, name] of [...IMPURE, [/\brequestAnimationFrame\b/, "requestAnimationFrame"] as const]) if (re.test(line)) found.push(`line ${i + 1} names ${name}: a board runs on the board SDK's clock, and is handed everything it may use`);
    const from = /\bfrom\s+["']([^"']+)["']/.exec(line)?.[1];
    if (from !== undefined && !(BOARD_IMPORTS as readonly string[]).includes(from)) found.push(`line ${i + 1} imports ${from}: a board file imports only ${BOARD_IMPORTS.join(" and ")}`);
  });
  return found;
}

export type BuiltBoard = { readonly parts: readonly BoardPart[] } | { readonly problem: string };

/**
 * Build a board file from its text, against the document beside it, as a parts file is built (ADR 0105). It must
 * export, as its default, what `board()` returns.
 */
export function buildBoard(source: string, document: unknown): BuiltBoard {
  const wrong = boardProblems(source);
  if (wrong.length > 0) return { problem: wrong[0]! };
  let code: string;
  try {
    code = transform(source, { transforms: ["typescript", "imports"], production: true }).code;
  } catch (e) {
    return { problem: `the board file does not parse: ${(e as Error).message.split("\n")[0]}` };
  }
  const given: Record<string, unknown> = { "@openseas/board": boardSdk, "./puzzle.json": { __esModule: true, default: document } };
  const module = { exports: {} as Record<string, unknown> };
  const take = (name: string): unknown => {
    if (!(name in given)) throw new Error(`a board file imports only ${BOARD_IMPORTS.join(" and ")}, not ${name}`);
    return given[name];
  };
  try {
    new Function("require", "exports", "module", `"use strict";\n${code}`)(take, module.exports, module);
  } catch (e) {
    return { problem: `the board file stops: ${(e as Error).message}` };
  }
  const made = module.exports.default as { parts?: unknown } | undefined;
  if (!made || !Array.isArray(made.parts)) return { problem: "the board file must export, as its default, what board() returns" };
  return { parts: made.parts as BoardPart[] };
}
