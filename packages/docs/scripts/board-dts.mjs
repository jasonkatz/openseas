// The board SDK's declarations, as the docs site shows them: `content/api/sdk/board.d.ts`. They are cut from the
// SDK's own source, so a signature on a page is the one a board file is compiled against. Run this after the SDK
// changes (`pnpm --filter @openseas/docs board-dts`): the site's test fails while the file is behind.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const HERE = dirname(fileURLToPath(import.meta.url));
const PACKAGES = join(HERE, "..", "..");
export const BOARD_DTS_PATH = join(HERE, "..", "content", "api", "sdk", "board.d.ts");

/** The puzzle's own shapes a board file reads, as the puzzle engine declares them. */
const FROM_PUZZLE = ["Cell", "Spot", "Piece", "MapRows", "Setting", "Settings", "Change", "SpotChange", "Ground", "Event", "AnyMove"];
/** Everything a board file is written in, in reading order. */
const FROM_BOARD = ["BoardPart", "BoardDef", "Ctx", "Sheet", "Playback", "Moves", "Gesture", "By", "Scene", "Field", "Zone", "ControlItem", "ScenePiece", "Mark", "Readout", "CanvasItem", "Frame", "Pen", "Skin", "Drawing", "Layer", "LayerBase", "TerrainLook", "EventDress", "SkinMark", "Motion", "Beat", "ChangeMotion", "Ease"];

/** The functions a board file calls. Each is held to the SDK's own by the site's test. */
const FUNCTIONS = `/** A board: the document it draws, and its parts in the order they are asked in. A board file's one export. */
export function board(document: object, parts: readonly BoardPart[]): BoardDef;
/** A board part, written the same way a stock one is. */
export function part<S = undefined>(part: BoardPart<S>): BoardPart<S>;
/** The stock part that draws the document's board as a grid, filling the sheet. */
export function grid(): BoardPart;
/** The stock part for a move of two places: a drag from one to the other, or a tap on each. */
export function drag(move?: string): BoardPart;
/** The stock part for a move of one place: a tap on it. */
export function tap(move?: string): BoardPart;
/** The stock part for a move that takes a piece from a zone: a carry from its spot to a place, or a pick of the spot and a tap on the place. */
export function carry(move: string): BoardPart;
/** The stock part that shows one of the document's gauges as a row of pips above the board. */
export function gauge(id: string): BoardPart;
/** The stock board, which draws a project that brings no board file. */
export function stockBoard(document: object): BoardDef;`;

/** The few shapes written here by hand: the SDK's own are a constant's type, or the whole puzzle document. */
const BY_HAND = `/** The four ways on a grid. */
export type Direction = "right" | "down" | "left" | "up";
/** The puzzle document, whole and expanded: every key of the puzzle object. A board reads it and never changes it. */
export interface Document { readonly id: string; readonly [key: string]: unknown }`;

function declarations(file, names) {
  const text = readFileSync(file, "utf8");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true);
  const found = new Map();
  source.forEachChild((node) => {
    if ((ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) && names.includes(node.name.text)) {
      // Its own comment, then the declaration, exported whether or not the source exports it.
      const comment = (ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []).filter((r) => text.slice(r.pos, r.end).startsWith("/**")).map((r) => text.slice(r.pos, r.end));
      const body = node.getText(source).replace(/^(?!export )/, "export ");
      found.set(node.name.text, [...comment.slice(-1), body].join("\n"));
    }
  });
  for (const name of names) if (!found.has(name)) throw new Error(`board-dts: ${file} declares no ${name}`);
  return names.map((name) => found.get(name));
}

/** The declarations file, whole. */
export function boardDts() {
  return [
    "// The board SDK: everything a board file can import from `@openseas/board`, as it is declared.",
    "// Cut from the SDK's own source by `scripts/board-dts.mjs`. Do not edit it by hand.",
    "",
    "// ---- the functions a board file calls",
    "",
    FUNCTIONS,
    "",
    "// ---- a part, and what its hooks are handed",
    "",
    ...declarations(join(PACKAGES, "board", "src", "types.ts"), FROM_BOARD).flatMap((d) => [d, ""]),
    "// ---- the puzzle's own shapes a board reads",
    "",
    ...declarations(join(PACKAGES, "puzzle", "src", "types.ts"), FROM_PUZZLE).flatMap((d) => [d, ""]),
    BY_HAND,
    "",
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(BOARD_DTS_PATH, boardDts());
  console.log(`wrote ${BOARD_DTS_PATH}`);
}
