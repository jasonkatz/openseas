import type { ProjectSkin } from "@openseas/protocol";
import type { Document } from "@openseas/puzzle";
import { placed, settingsOf } from "./placed.js";
import type { Chapter, SkinPart } from "./modes.js";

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

/** What holds a change from what is merged: the chapters, each with a dot on the rail, and Skin's parts and Code's files, each with a dot on its switch. */
export interface Changed {
  readonly chapters: ReadonlySet<Chapter>;
  readonly parts: ReadonlySet<SkinPart | "parts.ts" | "board.ts">;
}

const DOC_CHAPTERS = ["round", "board", "deal", "scoring"] as const;
/** The keys of the document each chapter holds (ADR 0146 decision 2), for a change that is not a setting's value. */
const KEYS: Readonly<Record<"round" | "board" | "deal" | "scoring" | "judgement", readonly (keyof Document)[]>> = {
  round: ["round", "moves", "verb", "controls", "events", "signals", "teaching"],
  board: ["board", "terrain", "zones", "pieces"],
  deal: ["deal", "relations"],
  scoring: ["payouts", "multipliers", "streak", "tasks", "moment", "gauges", "stats"],
  judgement: ["layers", "ladder", "evaluation"],
};

/**
 * What holds a change from what is merged (ADR 0138, ADR 0156). A setting's change is its chapter's, the one it
 * stands in; any other change to the document is the chapter's that holds its key; a word, a drawing, a cue or what an
 * event plays is Skin's, and each file of code is Code's. A project with nothing merged, a copy not yet saved, marks
 * nothing.
 */
export function changedIn(files: Files | null, merged: Files | null): Changed {
  const chapters = new Set<Chapter>();
  const parts = new Set<SkinPart | "parts.ts" | "board.ts">();
  const out: Changed = { chapters, parts };
  if (!files || !merged) return out;
  if (files["puzzle.json"] !== merged["puzzle.json"]) {
    const now = parsed<Document>(files["puzzle.json"]);
    const was = parsed<Document>(merged["puzzle.json"]);
    if (now && was) {
      try {
        const at = placed(now);
        for (const c of DOC_CHAPTERS) if (settingsOf(at, c).some((s) => !same(s.default, was.settings?.find((w) => w.id === s.id)?.default))) chapters.add(c);
      } catch {
        /* a document too broken to place marks nothing by its settings */
      }
      for (const [c, keys] of Object.entries(KEYS) as [keyof typeof KEYS, readonly (keyof Document)[]][]) if (keys.some((k) => !same(now[k], was[k]))) chapters.add(c);
    }
  }
  if (files["words.json"] !== merged["words.json"]) parts.add("words");
  if (files["skin.json"] !== merged["skin.json"]) {
    const now = parsed<ProjectSkin>(files["skin.json"]);
    const was = parsed<ProjectSkin>(merged["skin.json"]);
    if (!same(now?.cues, was?.cues) || !same(now?.events, was?.events)) parts.add("sounds");
    if (!same(now?.motion, was?.motion)) parts.add("motion");
    const { cues: _c, events: _e, motion: _m, ...drawnNow } = (now ?? {}) as Record<string, unknown>;
    const { cues: _wc, events: _we, motion: _wm, ...drawnWas } = (was ?? {}) as Record<string, unknown>;
    if (!same(drawnNow, drawnWas)) parts.add("drawings");
  }
  if (files["parts.ts"] !== merged["parts.ts"]) parts.add("parts.ts");
  if (files["board.ts"] !== merged["board.ts"]) parts.add("board.ts");
  if (parts.has("words") || parts.has("sounds") || parts.has("drawings") || parts.has("motion")) chapters.add("skin");
  if (parts.has("parts.ts") || parts.has("board.ts")) chapters.add("code");
  return out;
}
