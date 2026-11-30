import { PROJECT_PUZZLE_IDS, PUZZLES, type AnyPuzzleDef, type ProjectPuzzleId, type PuzzleId } from "@openseas/engine";
import { ProjectSkinSchema, ProjectWordsSchema, type ProjectSkin, type ProjectWords } from "@openseas/protocol";
import { stockBoard, type BoardDef } from "@openseas/board";
import type { Composed } from "@openseas/puzzle";
import { DEALT, type DealtProject } from "@openseas/puzzles/dealt";
import { projectDef } from "./def.js";

/** A project the game deals (ADR 0106): its rules composed, its skin and its words, each checked as it loads. */
export interface GameProject {
  readonly composed: Composed;
  /** The board it is drawn on: its folder's board file, or the stock board (ADR 0109). */
  readonly board: BoardDef;
  readonly skin: ProjectSkin;
  readonly words: ProjectWords;
}

/** Each project the game deals, by its puzzle id. */
export const GAME_PROJECTS: Readonly<Record<ProjectPuzzleId, GameProject>> = Object.fromEntries(
  PROJECT_PUZZLE_IDS.map((id): [string, GameProject] => [id, { composed: DEALT[id].composed as Composed, board: (DEALT[id] as DealtProject).board ?? stockBoard(DEALT[id].composed.document), skin: ProjectSkinSchema.parse(DEALT[id].skin), words: ProjectWordsSchema.parse(DEALT[id].words) }]),
) as Record<ProjectPuzzleId, GameProject>;

/**
 * Every puzzle the game deals, as a host drives it: the hand-written engines and each dealt project played
 * through `projectDef`. The server and the client take their engines from here, never from one list alone.
 */
export const GAME_PUZZLES: Readonly<Record<PuzzleId, AnyPuzzleDef>> = {
  ...PUZZLES,
  ...(Object.fromEntries(PROJECT_PUZZLE_IDS.map((id) => [id, projectDef(id, DEALT[id].composed) as unknown as AnyPuzzleDef])) as Record<ProjectPuzzleId, AnyPuzzleDef>),
};
