import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import * as sdk from "@openseas/board";
import { BOARD_CTX_ROOT, BOARD_DTS, BOARD_FUNCTIONS, BOARD_NAMED, BOARD_PART_ROOT, BOARD_ROOTS, BOARD_TYPE_DEFS, boardDefinitionOf } from "../src/api/board/index.js";
import { BUILTIN, membersOf, type CodeExample, type Member, type Param, type Value } from "../src/api/sdk/index.js";
// @ts-expect-error a plain script, with no types of its own
import { boardDts } from "../scripts/board-dts.mjs";
import { compile } from "./support/compile.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const PUZZLES = join(HERE, "..", "..", "..", "puzzles");
const SWAP = readFileSync(join(PUZZLES, "swap", "puzzle.json"), "utf8");

// ---- the declarations, read with the compiler

const source = ts.createSourceFile("board.d.ts", BOARD_DTS, ts.ScriptTarget.ES2022, true);
const text = (node: ts.Node | undefined, file: ts.SourceFile = source): string => (node ? node.getText(file).replace(/\s+/g, " ") : "");

interface Declared {
  readonly text: string;
  readonly params?: readonly { name: string; type: string; optional: boolean }[];
  readonly returns?: string;
  readonly type?: string;
  readonly optional: boolean;
}

function declared(member: ts.TypeElement, file: ts.SourceFile = source): Declared {
  const whole = text(member, file).replace(/;$/, "");
  if (ts.isMethodSignature(member)) {
    return { text: whole, optional: !!member.questionToken, params: member.parameters.map((p) => ({ name: text(p.name, file), type: text(p.type, file), optional: !!p.questionToken })), returns: text(member.type, file) };
  }
  const prop = member as ts.PropertySignature;
  return { text: whole, optional: !!prop.questionToken, type: text(prop.type, file) };
}

const INTERFACES = new Map<string, Map<string, Declared>>();
const EXPORTS = new Map<string, "type" | "interface" | "function">();
const FUNCTIONS = new Map<string, string>();
source.forEachChild((node) => {
  if (ts.isInterfaceDeclaration(node)) {
    EXPORTS.set(node.name.text, "interface");
    INTERFACES.set(node.name.text, new Map(node.members.filter((m) => m.name).map((m) => [text(m.name), declared(m)])));
  } else if (ts.isTypeAliasDeclaration(node)) EXPORTS.set(node.name.text, "type");
  else if (ts.isFunctionDeclaration(node) && node.name) {
    EXPORTS.set(node.name.text, "function");
    FUNCTIONS.set(node.name.text, text(node).replace(/^export function /, "").replace(/;$/, ""));
  }
});

/** A signature as the pages write it, read the way the declarations are. */
function parsed(signature: string): Declared {
  const file = ts.createSourceFile("x.ts", `interface X { ${signature} }`, ts.ScriptTarget.ES2022, true);
  return { ...declared((file.statements[0] as ts.InterfaceDeclaration).members[0]!, file), text: signature };
}

/** The parts of a union, cut at the top level only. */
function parts(type: string): string[] {
  const out: string[] = [];
  let [depth, from, quoted] = [0, 0, false];
  for (let i = 0; i < type.length; i++) {
    const c = type[i]!;
    if (c === '"') quoted = !quoted;
    if (quoted) continue;
    if ("<({[".includes(c)) depth++;
    else if (">)}]".includes(c) && type[i - 1] !== "=") depth--;
    else if (c === "|" && depth === 0) {
      out.push(type.slice(from, i).trim());
      from = i + 1;
    }
  }
  out.push(type.slice(from).trim());
  return out.filter(Boolean);
}

// ---- everything the pages hold

interface Placed {
  readonly member: Member;
  readonly at: string;
  /** The interface it is a member of, in the declarations. */
  readonly of: string;
}

/** What each hook is handed, defined inside its section. */
const OWNERS: Record<string, string> = { arrange: "Sheet", play: "Playback", touch: "Moves" };

const ALL: Placed[] = BOARD_ROOTS.flatMap((root) =>
  membersOf(root).flatMap((member) => [
    { member, at: `${root.root}.${member.name}`, of: root.name },
    ...(member.members ?? []).flatMap((group) => group.members.map((inner) => ({ member: inner, at: `${root.root}.${member.name}.${inner.name}`, of: OWNERS[member.name]! }))),
  ]),
);
const HOOKS = ALL.filter((p) => p.member.kind === "hook").map((p) => p.member);

function everyExample(): { example: CodeExample; at: string }[] {
  return [
    ...BOARD_ROOTS.map((root) => ({ example: root.example, at: root.root })),
    ...ALL.flatMap(({ member, at }) => (member.examples ?? []).map((example) => ({ example, at }))),
    ...BOARD_FUNCTIONS.flatMap((fn) => (fn.examples ?? []).map((example) => ({ example, at: fn.name }))),
  ];
}

/** An example as the board file it would stand in. */
function fileOf(example: CodeExample): string {
  if (example.wrap === "file") return example.code;
  return [
    `import { board, grid, part, type Cell } from "@openseas/board";`,
    `import document from "./puzzle.json" with { type: "json" };`,
    `const shown = part({\n  name: "shown",\n${example.code}\n});`,
    `export default board(document, [grid(), shown]);`,
    `export type Used = Cell;`,
  ].join("\n");
}

function covers(type: string, given: readonly Value[] | undefined, at: string): void {
  const each = parts(type);
  const have = new Set((given ?? []).map((v) => v.value));
  if (type === "boolean") {
    expect(have.has("true") && have.has("false"), `${at}: says what true and false mean`).toBe(true);
    return;
  }
  if (each.length < 2) return;
  for (const part of each) {
    const def = BOARD_TYPE_DEFS.find((d) => d.name === part);
    expect(have.has(part) || (def?.values !== undefined && def.values.every((v) => have.has(v.value.replace(/"/g, "")) || have.has(v.value))), `${at}: says what ${part} means, of ${type}`).toBe(true);
  }
}

function param(p: Param, at: string): void {
  const here = `${at}(${p.name})`;
  expect(p.description.length, here).toBeGreaterThan(8);
  if (p.optional) expect(p.absent, `${here} says what leaving it out means`).toBeTruthy();
  covers(p.type, p.values, here);
  for (const f of p.fields ?? []) param(f, here);
}

describe("the board SDK's reference", () => {
  it("shows the SDK's own declarations: the file is the one cut from its source", () => {
    expect(BOARD_DTS, "run `pnpm --filter @openseas/docs board-dts`").toBe(boardDts());
  });

  it("declares every function as the SDK exports it", () => {
    for (const [name, signature] of FUNCTIONS) {
      const real = (sdk as unknown as Record<string, unknown>)[name];
      expect(typeof real, name).toBe("function");
      // As many parameters as the SDK's own takes.
      expect((real as (...args: unknown[]) => unknown).length, name).toBe(parsed(signature).params!.length);
    }
  });

  it("compiles every board file the game has against the declarations", () => {
    for (const id of readdirSync(PUZZLES)) {
      const board = join(PUZZLES, id, "board.ts");
      if (!existsSync(board)) continue;
      expect(compile({ "board.ts": readFileSync(board, "utf8"), "puzzle.json": readFileSync(join(PUZZLES, id, "puzzle.json"), "utf8") }), id).toEqual([]);
    }
  }, 120_000);

  it("documents every hook, member, function and type the declarations export, and nothing they do not", () => {
    for (const root of BOARD_ROOTS) expect(membersOf(root).map((m) => m.name).sort(), root.name).toEqual([...INTERFACES.get(root.name)!.keys()].sort());
    for (const [hook, of] of Object.entries(OWNERS)) {
      const have = ALL.filter((p) => p.of === of && p.at.split(".").length === 3 && p.at.split(".")[1] === hook).map((p) => p.member.name);
      expect(have.sort(), `${hook} defines every member of ${of}`).toEqual([...INTERFACES.get(of)!.keys()].sort());
    }
    const documented = new Set([...BOARD_TYPE_DEFS.map((d) => d.name), ...BOARD_FUNCTIONS.map((f) => f.name), "BoardPart", "Ctx", "Sheet", "Playback", "Moves"]);
    expect([...EXPORTS.keys()].filter((name) => !documented.has(name))).toEqual([]);
    expect([...documented].filter((name) => !EXPORTS.has(name))).toEqual([]);
    for (const def of BOARD_TYPE_DEFS) expect(boardDefinitionOf(def.name).length, def.name).toBeGreaterThan(10);
  });

  it("writes every signature as it is declared", () => {
    for (const { member, at, of } of ALL) {
      const want = INTERFACES.get(of)!.get(member.name)!;
      // A hook is declared optional, and written as a part writes it.
      expect(member.signature, at).toBe(member.kind === "hook" ? want.text.replace(/^(\w+)\?\(/, "$1(") : want.text);
    }
    for (const fn of BOARD_FUNCTIONS) expect(fn.signature, fn.name).toBe(FUNCTIONS.get(fn.name));
  });

  it("names every parameter a signature has, with its type, and what the call gives back", () => {
    for (const { member, at } of ALL) {
      const shown = parsed(member.signature);
      if (!shown.params) continue;
      expect((member.params ?? []).map((p) => `${p.name}${p.optional ? "?" : ""}: ${p.type}`), at).toEqual(shown.params.map((p) => `${p.name}${p.optional ? "?" : ""}: ${p.type}`));
      expect(member.returns?.type, `${at} returns`).toBe(shown.returns);
    }
    for (const fn of BOARD_FUNCTIONS) {
      const shown = parsed(fn.signature);
      // A function's type parameter is listed with its parameters, ahead of them.
      const params = (fn.params ?? []).filter((p) => !/^[A-Z]$/.test(p.name));
      expect(params.map((p) => `${p.name}${p.optional ? "?" : ""}: ${p.type}`), fn.name).toEqual(shown.params!.map((p) => `${p.name}${p.optional ? "?" : ""}: ${p.type}`));
      expect(fn.returns?.type, `${fn.name} returns`).toBe(shown.returns);
    }
  });

  it("says what every part of a union means, what leaving a parameter out means, and what every hook must keep", () => {
    for (const { member, at } of ALL) {
      expect(member.description.length, at).toBeGreaterThan(10);
      for (const p of member.params ?? []) param(p, at);
      if (member.returns) covers(member.returns.type, member.returns.values, `${at} returns`);
    }
    for (const fn of BOARD_FUNCTIONS) for (const p of fn.params ?? []) param(p, fn.name);
    for (const def of BOARD_TYPE_DEFS) {
      expect(def.description.length, def.name).toBeGreaterThan(10);
      for (const f of [...(def.fields ?? []), ...(def.forms ?? []).flatMap((form) => form.fields ?? [])]) param(f, def.name);
    }
    expect(HOOKS.map((h) => h.name)).toEqual(["arrange", "play", "touch", "rest"]);
    for (const hook of HOOKS) {
      expect(hook.asked, hook.name).toBeTruthy();
      expect(hook.given, hook.name).toBe("board");
      expect(hook.absent, `${hook.name} says what leaving it out means`).toBeTruthy();
      expect(hook.rules?.length ?? 0, `${hook.name} has rules`).toBeGreaterThan(0);
    }
  });

  it("gives a named type's fields as they are declared", () => {
    for (const def of BOARD_TYPE_DEFS) {
      const members = INTERFACES.get(def.name);
      if (!members || !def.fields) continue;
      expect(def.fields.map((f) => `${f.name}${f.optional ? "?" : ""}`), def.name).toEqual([...members].map(([name, d]) => `${name}${d.optional ? "?" : ""}`));
      // A method is written as the function it is.
      for (const f of def.fields) if (members.get(f.name)!.type !== undefined) expect(f.type, `${def.name}.${f.name}`).toBe(members.get(f.name)!.type!.replace(/^readonly (?=\w+\[\]$)/, "readonly "));
    }
    // A set of values lists every value its declaration has.
    for (const def of BOARD_TYPE_DEFS) {
      if (!def.values) continue;
      expect(def.values.map((v) => v.value), def.name).toEqual(parts(boardDefinitionOf(def.name).replace(/^type \w+ = /, "").replace(/;$/, "")));
    }
  });

  it("uses no name it does not define", () => {
    const unknown = new Set<string>();
    const look = (signature: string): void => {
      for (const m of signature.replace(/"[^"]*"/g, "").matchAll(/\b[A-Z][A-Za-z]*\b/g)) if (!BOARD_NAMED.has(m[0]) && !BUILTIN.has(m[0]) && m[0] !== "Record") unknown.add(m[0]);
    };
    for (const { member } of ALL) look(member.signature);
    for (const fn of BOARD_FUNCTIONS) look(fn.signature);
    expect([...unknown]).toEqual([]);
  });

  it("compiles every example as the board file it would stand in", () => {
    const files: Record<string, string> = { "puzzle.json": SWAP };
    const at = new Map<string, string>();
    everyExample().forEach(({ example, at: where }, i) => {
      files[`example${i}.ts`] = fileOf(example);
      at.set(`example${i}.ts`, `${where}: ${example.title}`);
    });
    expect(Object.keys(files).length).toBeGreaterThan(8);
    expect(compile(files).map((line) => line.replace(/^(example\d+\.ts)/, (name) => at.get(name) ?? name))).toEqual([]);
  }, 60_000);

  it("has the two pages and their sections", () => {
    expect(BOARD_ROOTS).toEqual([BOARD_PART_ROOT, BOARD_CTX_ROOT]);
    for (const root of BOARD_ROOTS) expect(root.sdk, root.root).toBe("board");
  });
});
