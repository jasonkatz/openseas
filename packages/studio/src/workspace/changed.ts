import { modeOfSetting } from "@openseas/projects";
import type { ProjectSkin } from "@openseas/protocol";
import type { Document } from "@openseas/puzzle";
import type { WorkspaceMode } from "./modes.js";

type Files = Readonly<Record<string, string>>;

function parsed<T>(text: string | undefined): T | null {
  if (text === undefined) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** What is merged of a project, read once from its files: what a panel marks a change against and puts a value back to. */
export interface Merged {
  readonly document: Document | null;
  readonly words: Readonly<Record<string, string>> | null;
}
export const mergedOf = (files: Files | null): Merged => ({ document: parsed<Document>(files?.["puzzle.json"]), words: parsed<Record<string, string>>(files?.["words.json"]) });

/**
 * The modes that hold a change from what is merged (ADR 0138): each wears a dot on the rail, as a mode of the
 * older page does for a draft's. A setting's change is its mode's; any other change to the document's scoring
 * is Scoring's; where its tiers start and its pace window are Rating's (ADR 0139); a word is Text's, a drawing Sprites', a cue or what an event plays Sounds', and each file of
 * code its own mode's. A project with nothing merged, a copy not yet saved, marks nothing.
 */
export function changedModes(files: Files | null, merged: Files | null): ReadonlySet<WorkspaceMode> {
  const out = new Set<WorkspaceMode>();
  if (!files || !merged) return out;
  if (files["puzzle.json"] !== merged["puzzle.json"]) {
    const now = parsed<Document>(files["puzzle.json"]);
    const was = parsed<Document>(merged["puzzle.json"]);
    if (now && was) {
      for (const s of now.settings ?? []) if (!same(s.default, was.settings?.find((w) => w.id === s.id)?.default)) out.add(modeOfSetting(now, s));
      if (!same([now.payouts, now.streak], [was.payouts, was.streak])) out.add("scoring");
      if (!same(now.evaluation, was.evaluation)) out.add("rating");
    }
  }
  if (files["words.json"] !== merged["words.json"]) out.add("text");
  if (files["skin.json"] !== merged["skin.json"]) {
    const now = parsed<ProjectSkin>(files["skin.json"]);
    const was = parsed<ProjectSkin>(merged["skin.json"]);
    if (!same(now?.cues, was?.cues) || !same(now?.events, was?.events)) out.add("sounds");
    const { cues: _c, events: _e, ...drawnNow } = (now ?? {}) as Record<string, unknown>;
    const { cues: _wc, events: _we, ...drawnWas } = (was ?? {}) as Record<string, unknown>;
    if (!same(drawnNow, drawnWas)) out.add("sprites");
  }
  if (files["parts.ts"] !== merged["parts.ts"]) out.add("rules");
  if (files["board.ts"] !== merged["board.ts"]) out.add("board");
  return out;
}
