// The projects the game deals (ADR 0106), each composed from its folder with its skin and its words. This is
// the one file outside a folder that names a project: dealing a puzzle in the game is a decision of its own,
// and it is written here. Adding a line deals that puzzle; the folder itself does not change.
import type { BoardDef } from "@openseas/board";
import type { Composed } from "@openseas/puzzle";
import coolingBoard from "./cooling/board.js";
import cooling from "./cooling/parts.js";
import coolingSkin from "./cooling/skin.json" with { type: "json" };
import coolingWords from "./cooling/words.json" with { type: "json" };
import gunneryBoard from "./gunnery/board.js";
import gunnery from "./gunnery/parts.js";
import gunnerySkin from "./gunnery/skin.json" with { type: "json" };
import gunneryWords from "./gunnery/words.json" with { type: "json" };

/** One dealt project: its rules composed, its board where its folder brings one, the skin it is drawn in, and what it says, by key. */
export interface DealtProject {
  readonly composed: Composed;
  readonly board?: BoardDef;
  readonly skin: unknown;
  readonly words: Readonly<Record<string, string>>;
}

export const DEALT = {
  cooling: { composed: cooling, board: coolingBoard, skin: coolingSkin, words: coolingWords },
  gunnery: { composed: gunnery, board: gunneryBoard, skin: gunnerySkin, words: gunneryWords },
} as const satisfies Record<string, DealtProject>;

export type DealtId = keyof typeof DEALT;
