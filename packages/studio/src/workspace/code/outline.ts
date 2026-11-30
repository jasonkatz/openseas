import { mount, settle } from "@openseas/board";
import type { Project } from "@openseas/projects";
import { explain, start } from "@openseas/puzzle";

/**
 * What a project's code makes, read from the project as it was last built (ADR 0135): the preview that stands
 * beside each file's editor. Nothing here is drawn; the board itself is on the page.
 */

/** One rules part: its name and the rule it says it is. */
export interface RulePart {
  readonly name: string;
  readonly rule: string | null;
}
/** One hook of the loop: the parts that answer it, in order, and how their answers are joined when several do. */
export interface HookRow {
  readonly hook: string;
  readonly parts: string;
  readonly merge: string | null;
}
export interface RulesOutline {
  readonly parts: readonly RulePart[];
  readonly hooks: readonly HookRow[];
}

/** The rules as composed: the parts in order, and which part answers each hook. Null for a project that is not built. */
export function rulesOutline(project: Project): RulesOutline | null {
  const composed = project.composed;
  if (!composed) return null;
  const hooks = explain(composed)
    .split("\n")
    .filter((row) => row.trim() !== "")
    .map((row): HookRow => {
      const [, hook = "", rest = ""] = /^(\S+)\s+(.*)$/.exec(row) ?? [];
      const merge = /\s+\[([^\]]+)\]$/.exec(rest);
      return { hook, parts: merge ? rest.slice(0, merge.index) : rest, merge: merge?.[1] ?? null };
    });
  return { parts: composed.parts.map((p) => ({ name: p.name, rule: p.rule ?? null })), hooks };
}

export const BOARD_HOOKS = ["arrange", "play", "touch", "rest"] as const;
/** One board part: its name, and which of a part's four hooks it has. */
export interface BoardPartRow {
  readonly name: string;
  readonly hooks: readonly (typeof BOARD_HOOKS)[number][];
}
/** The scene a board lays out for a round's first deal: what is on the sheet, by kind. */
export interface SceneOutline {
  readonly width: number;
  readonly height: number;
  readonly field: { readonly width: number; readonly height: number } | null;
  readonly zones: readonly string[];
  readonly canvases: readonly string[];
  readonly readouts: readonly string[];
  readonly marks: readonly string[];
  readonly pieces: number;
}
export interface BoardOutline {
  /** Whether the parts are the project's own board file's, or the stock board's. */
  readonly own: boolean;
  readonly parts: readonly BoardPartRow[];
  /** Null when no round can be dealt to lay a scene out for. */
  readonly scene: SceneOutline | null;
}

/** The board as built: its parts in the order they are asked in, and the scene it lays out for a first deal. */
export function boardOutline(project: Project): BoardOutline | null {
  const board = project.board;
  if (!board) return null;
  const parts = board.parts.map((p) => ({ name: p.name, hooks: BOARD_HOOKS.filter((h) => typeof p[h] === "function") }));
  const own = project.files["board.ts"] !== undefined && project.boardProblem === null;
  let scene: SceneOutline | null = null;
  if (project.composed) {
    try {
      const round = start(project.composed, { seed: "outline" });
      const player = mount(board, { settings: round.settings, skin: project.skin, words: project.words, host: { move: () => undefined } });
      player.reduced = true;
      player.push(round.last.events);
      settle(player);
      const s = player.scene;
      scene = {
        width: s.sheet.width,
        height: s.sheet.height,
        field: s.field ? { width: s.field.width, height: s.field.height } : null,
        zones: s.zones.map((z) => z.id),
        canvases: s.canvases.map((c) => c.id),
        readouts: Object.keys(s.readouts),
        marks: Object.keys(s.marks),
        pieces: s.pieces.length,
      };
    } catch {
      scene = null;
    }
  }
  return { own, parts, scene };
}
