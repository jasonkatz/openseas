import { CODE_FILES, type CodeFile } from "./code/files.js";

/**
 * The chapters of a project's page (ADR 0146 decision 2, ADR 0156): each holds everything of one concern that the
 * project declares, and every number it reads. The first five are chapters of the puzzle's domain guide. The last,
 * Files, declares nothing: it shows every file of the project as it will be saved, read and never edited (ADR 0169).
 */
export const CHAPTERS = ["round", "board", "deal", "scoring", "judgement", "skin", "code", "files"] as const;
export type Chapter = (typeof CHAPTERS)[number];

/** The rail, top to bottom: a null is the gap between the puzzle's own chapters, its skin, and its code and files. */
export const RAIL: readonly (Chapter | null)[] = ["round", "board", "deal", "scoring", "judgement", null, "skin", null, "code", "files"];

/** The chapters built from the document: what it declares of one concern, read from its shape. */
export const DOCUMENT_CHAPTERS = ["round", "board", "deal", "scoring", "judgement"] as const satisfies readonly Chapter[];
export type DocumentChapter = (typeof DOCUMENT_CHAPTERS)[number];

/** Skin's sections, a switch at the head of the chapter: each keeps its editor as it was left. */
export const SKIN_PARTS = ["drawings", "sounds", "words", "motion"] as const;
export type SkinPart = (typeof SKIN_PARTS)[number];

/** Code's two files are a switch at the head of the chapter too (ADR 0146 decision 5). */
export { CODE_FILES };

/** A place on the rail side of the page: a chapter, and for Skin and Code which of its parts. */
export interface Place {
  readonly chapter: Chapter;
  readonly part?: SkinPart;
  readonly file?: CodeFile;
  /** In Skin's Words, the text key to open. */
  readonly key?: string;
  /** In Code, the line to show, or text whose first line is shown, or the part whose definition is. */
  readonly line?: number;
  readonly find?: string;
  readonly define?: string;
}

/** What the bench shows in the board's place (ADR 0146 decision 9): the board, Measure's runs (ADR 0153), or Checks (ADR 0151). */
export const FACES = ["board", "measure", "checks"] as const;
export type Face = (typeof FACES)[number];

/** The chapters an invalid project still opens: its two files of code, where it is put right, and its files as they stand. */
export const OPEN_WHEN_INVALID: readonly Chapter[] = ["code", "files"];

/**
 * The chapters an invalid project also opens while its document is still a puzzle document (ADR 0158, ADR 0159): the
 * five the document makes, whose lists are where a change the code has not followed is seen, and put back.
 */
export const OPEN_ON_DOCUMENT: readonly Chapter[] = DOCUMENT_CHAPTERS;

/**
 * The chapters that open as a sidebar and widen over the middle by a button (ADR 0138): every one but Code, whose
 * editor is always over the middle.
 */
export const WIDENS: readonly Chapter[] = ["round", "board", "deal", "scoring", "judgement", "skin"];

/** The modes the page had before its chapters (ADR 0102, ADR 0139), and the place that took each in. Play had no panel. */
export const TOOK_IN: Readonly<Record<string, Place | null>> = {
  play: null,
  setup: { chapter: "board" },
  tuning: { chapter: "deal" },
  scoring: { chapter: "scoring" },
  rating: { chapter: "judgement" },
  sprites: { chapter: "skin", part: "drawings" },
  sounds: { chapter: "skin", part: "sounds" },
  text: { chapter: "skin", part: "words" },
  rules: { chapter: "code", file: "parts.ts" },
  board: { chapter: "code", file: "board.ts" },
};

/** The place an address opens on: `?chapter=`, with `part` or `file`, or an older link's `?mode=`. Null is the bench alone. */
export function placeIn(search: string): Place | null {
  const q = new URLSearchParams(search);
  const chapter = q.get("chapter");
  if (chapter && (CHAPTERS as readonly string[]).includes(chapter)) {
    const part = SKIN_PARTS.find((p) => p === q.get("part"));
    const file = CODE_FILES.find((f) => f === q.get("file"));
    return { chapter: chapter as Chapter, ...(part ? { part } : {}), ...(file ? { file } : {}) };
  }
  const mode = q.get("mode");
  return mode !== null && mode in TOOK_IN ? TOOK_IN[mode]! : null;
}
