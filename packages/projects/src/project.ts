// A project, opened (ADR 0102): its folder's files read, its document composed with its parts, and judged
// valid or not (ADR 0142). Nothing here reads a disk or a network: a host hands in the files and the parts.
import { HOST_MOMENTS, ProjectSkinSchema, ProjectWordsSchema, type ProjectSkin, type ProjectWords } from "@openseas/protocol";
import { board, stockBoard, type BoardDef, type BoardPart } from "@openseas/board";
import { read, relationProblem, rules, shapeProblems, start, witnessProblems, type Composed, type Document, type Part, type Setting, type SettingDecl, type TextDecl, type Witness } from "@openseas/puzzle";

/** The stock starter's id. Every new project is a copy of it or of another project. */
export const STARTER = "starter";

/**
 * Where a project stands. Invalid: it cannot be played, and says why. Valid: a round can be played,
 * scored and replayed. There is no state past valid (ADR 0142): what a valid project is missing is a list,
 * and one test holds every folder's to empty. Being dealt is a host's fact, not the project's, and is not said here.
 */
export type ProjectState = "invalid" | "valid";

export interface Project {
  readonly id: string;
  /** Every file of the folder, as text, by its name. */
  readonly files: Readonly<Record<string, string>>;
  readonly document: Document | null;
  readonly skin: ProjectSkin;
  readonly words: ProjectWords;
  readonly witnesses: readonly Witness[];
  /** The document and the parts, composed: what the loop runs. Null for an invalid project. */
  readonly composed: Composed | null;
  /**
   * The board it is drawn and played on (ADR 0109): its board file's, or the stock board where it has none, or where
   * its own cannot be had. Null only where there is no document to draw.
   */
  readonly board: BoardDef | null;
  /** Why its board file's board cannot be had, when it holds one. The stock board draws it meanwhile. */
  readonly boardProblem: string | null;
  /** Why it cannot be played. Empty for a valid project. */
  readonly invalid: readonly string[];
  /**
   * What a valid project is missing or has wrong, that does not stop a round: a drawing, a cue, a text, what a
   * text key is for, a board file that draws nothing, a witness round that no longer replays. Empty for an invalid one.
   */
  readonly lacks: readonly string[];
  readonly state: ProjectState;
}

const EMPTY_SKIN: ProjectSkin = { theme: "space", pieces: {} };

function parsed(files: Readonly<Record<string, string>>, name: string, problems: string[]): unknown {
  const text = files[name];
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch (e) {
    problems.push(`${name} is not JSON: ${(e as Error).message}`);
    return undefined;
  }
}

/** What a setting's value breaks of its own declaration, or null. */
export function settingProblem(s: SettingDecl, v: Setting): string | null {
  const bounds = s.min !== undefined && s.max !== undefined ? ` from ${s.min} to ${s.max}` : "";
  const within = (n: number): boolean => Number.isInteger(n) && (s.min === undefined || n >= s.min) && (s.max === undefined || n <= s.max);
  if (s.type === "whole") return typeof v === "number" && within(v) ? null : `the setting ${s.id} is ${JSON.stringify(v)}, and must be a whole number${bounds}`;
  if (s.type === "flag") return typeof v === "boolean" ? null : `the setting ${s.id} is ${JSON.stringify(v)}, and must be true or false`;
  if (s.type === "list") {
    if (!Array.isArray(v) || !v.every((n) => typeof n === "number" && within(n))) return `the setting ${s.id} must be a list of whole numbers${bounds}`;
    if (s.entries && (v.length < s.entries.least || v.length > s.entries.most)) return `the setting ${s.id} must have from ${s.entries.least} to ${s.entries.most} entries`;
    return null;
  }
  return Array.isArray(v) && v.length > 0 ? null : `the setting ${s.id} must hold at least one map`;
}

/** Every drawing a document's pieces need from a skin, by key. */
export function drawingsNeeded(doc: Document): string[] {
  const keys: string[] = [];
  for (const p of doc.pieces) {
    if (p.family) {
      const family = doc.settings.find((s) => s.id === p.family);
      const most = typeof family?.max === "number" ? family.max : typeof family?.default === "number" ? family.default : 1;
      // A piece of a family that also has named states wears a drawing for each kind in each state.
      for (let k = 1; k <= most; k++) for (const s of Array.isArray(p.states) ? p.states.map((x) => `-${x}`) : [""]) keys.push(`${p.id}-${k}${s}`);
    } else if (Array.isArray(p.states)) for (const s of p.states) keys.push(`${p.id}-${s}`);
    else keys.push(p.id);
  }
  return keys;
}

/** The drawing a piece wears: its kind's in its state, its kind's or its state's where the skin has one, else its own. */
export function drawingKey(piece: string, kind?: number, state?: number | string): string[] {
  return [...(kind !== undefined && typeof state === "string" ? [`${piece}-${kind}-${state}`] : []), ...(kind === undefined ? [] : [`${piece}-${kind}`]), ...(typeof state === "string" ? [`${piece}-${state}`] : []), piece];
}

/** A drawing's outline alone: its shapes, with no colour and no names, so two drawings can be told apart without colour. */
const outline = (d: ProjectSkin["pieces"][string]): string =>
  JSON.stringify(d.layers.map((l) => Object.fromEntries(Object.entries(l).filter(([k]) => k !== "name" && k !== "tint" && k !== "fill").sort(([a], [b]) => a.localeCompare(b)))));

/** What a skin lacks for a document: a drawing a piece needs, two drawings with one silhouette, or a look for a terrain. */
export function skinLacks(doc: Document, skin: ProjectSkin): string[] {
  const lacks: string[] = [];
  // A terrain's wash is colour. Its edge or its drawing is what tells it from other ground without colour
  // (ADR 0107, ADR 0111). A terrain with states wears a drawing for each, and no two of them share an outline.
  for (const t of doc.terrain) {
    if (t.states && t.states.length > 0) {
      const outlines = new Map<string, string>();
      for (const state of t.states) {
        const look = skin.terrain?.[`${t.id}-${state}`];
        if (!look?.drawing) {
          lacks.push(`its skin has no drawing for the terrain ${t.id} when it is ${state}`);
          continue;
        }
        const o = outline(look.drawing);
        const twin = outlines.get(o);
        if (twin) lacks.push(`its terrain ${t.id} looks the same ${twin} and ${state}: each state must be told from every other without colour`);
        else outlines.set(o, state);
      }
      continue;
    }
    const look = skin.terrain?.[t.id];
    if (!look) lacks.push(`its skin has no look for the terrain ${t.id}`);
    else if (!look.edge && !look.drawing) lacks.push(`its terrain ${t.id} has no edge and no drawing: a terrain must be told from plain ground without colour`);
  }
  const keys = drawingsNeeded(doc);
  for (const k of keys) if (!skin.pieces[k]) lacks.push(`its skin has no drawing for ${k}`);
  // An event may name only a cue the skin holds, and only an event the puzzle reports or a moment its host plays.
  const known = new Set<string>([...doc.events.map((e) => e.id), ...HOST_MOMENTS]);
  for (const [event, plays] of Object.entries(skin.events ?? {})) {
    if (!known.has(event)) lacks.push(`its skin voices ${event}, which is no event of the puzzle's`);
    for (const cue of plays.cues) if (!skin.cues?.[cue]) lacks.push(`its skin plays ${cue} for ${event}, and holds no cue of that name`);
    // A mark, and the place points rise from, are drawn from the event's own places: each names a field that holds them.
    const fields = doc.events.find((e) => e.id === event)?.fields ?? {};
    for (const mark of plays.marks ?? []) {
      const [shape, field] = "ring" in mark ? (["ring", mark.ring] as const) : (["line", mark.line] as const);
      const type = fields[field];
      if (shape === "ring" ? type !== "place" && type !== "places" : type !== "places") lacks.push(`its skin draws a ${shape} for ${event} at ${field}, which is no ${shape === "ring" ? "place or places" : "places"} of that event`);
    }
    if (plays.points !== undefined) {
      if (fields[plays.points] !== "place" && fields[plays.points] !== "places") lacks.push(`its skin raises the points of ${event} from ${plays.points}, which is no place or places of that event`);
      else if (!Object.values(fields).includes("points")) lacks.push(`its skin raises the points of ${event} from ${plays.points}, and that event carries no points`);
    }
  }
  // A piece whose state is a count shows it by a mark, one for each counted, or wears a drawing of its own for each
  // number it can show, as Deflectors' mirror does for each way it is set.
  const drawnEach = (id: string, count: unknown): boolean => typeof count === "number" && count > 0 && Array.from({ length: count }, (_, n) => `${id}-${n}`).every((k) => skin.pieces[k]);
  for (const p of doc.pieces) if (p.states && !Array.isArray(p.states) && skin.pieces[p.id] && !skin.pieces[p.id]!.count && !drawnEach(p.id, p.states.count)) lacks.push(`its piece ${p.id} shows a count, and its drawing has no count mark`);
  const seen = new Map<string, string>();
  for (const k of keys) {
    const d = skin.pieces[k];
    if (!d) continue;
    const o = outline(d);
    const twin = seen.get(o);
    if (twin) lacks.push(`its pieces ${twin} and ${k} have one silhouette: each kind must be told from every other without colour`);
    else seen.set(o, k);
  }
  return lacks;
}

/** Whether a text key is one line: every key but one whose form is prose. A key that says no form is a line. */
export const isLine = (text: Pick<TextDecl, "form">): boolean => text.form !== "prose";

/** A text as a one-line key holds it: its line breaks are spaces, as when it is typed or pasted into the workspace. */
export const asLine = (text: string): string => text.replace(/\s*[\r\n]+\s*/g, " ");

/**
 * What its words lack: a text for every key its document declares, on one line where the key is a line
 * (ADR 0140), showing no value the key does not declare.
 */
export function wordsLack(doc: Document, words: ProjectWords): string[] {
  const lacks: string[] = [];
  for (const t of doc.texts) {
    const text = words[t.key];
    if (text === undefined) {
      lacks.push(`its words have no text for ${t.key}`);
      continue;
    }
    if (isLine(t) && /[\r\n]/.test(text)) lacks.push(`its text for ${t.key} runs over more than one line, and ${t.key} is a line`);
    const shown = [...text.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)].map((m) => m[1]!);
    const stray = shown.find((name) => !(t.placeholders ?? []).includes(name));
    if (stray) lacks.push(`its text for ${t.key} shows {${stray}}, which ${t.key} does not declare`);
  }
  return lacks;
}

/** What its text keys lack: each says what its text is, for whoever writes it (ADR 0140). A key with no description or no form at all is no document (ADR 0145). */
export function textsLack(doc: Document): string[] {
  return doc.texts.filter((text) => text.description.trim() === "").map((text) => `its text key ${text.key} has no description, so nobody writing its words knows what it is`);
}

/** What a parts file exports, as a project is opened with it: its parts, and the puzzle's own last word on points. */
export type Composition = Pick<Composed, "parts" | "pointsFor">;

/**
 * Opens a project from its files and the parts its parts file exports. Parts that cannot be had (a
 * working copy whose parts file changed and is not built yet) are null, and the project is invalid.
 */
export function openProject(id: string, files: Readonly<Record<string, string>>, composition: Composition | null, why?: string, boardFile?: { readonly parts: readonly BoardPart[] } | { readonly problem: string } | null): Project {
  const parts = composition?.parts ?? null;
  const invalid: string[] = [];
  const raw = parsed(files, "puzzle.json", invalid);
  if (raw === undefined && files["puzzle.json"] === undefined) invalid.push("it has no puzzle.json");
  const skinRaw = parsed(files, "skin.json", invalid);
  const skinRead = skinRaw === undefined ? null : ProjectSkinSchema.safeParse(skinRaw);
  if (skinRead && !skinRead.success) invalid.push(`skin.json is not a skin: ${skinRead.error.issues[0]?.message ?? ""}`);
  const skin = skinRead?.success ? skinRead.data : EMPTY_SKIN;
  const wordsRaw = parsed(files, "words.json", invalid);
  const wordsRead = wordsRaw === undefined ? null : ProjectWordsSchema.safeParse(wordsRaw);
  if (wordsRead && !wordsRead.success) invalid.push("words.json is not a list of words: each key must name a string");
  const words = wordsRead?.success ? wordsRead.data : {};
  const witnessRaw = parsed(files, "witness.json", invalid);
  const witnesses = Array.isArray(witnessRaw) ? (witnessRaw as Witness[]) : [];

  let document: Document | null = raw && typeof raw === "object" ? (raw as Document) : null;
  let composed: Composed | null = null;
  // Every way its shape is off, not only the first: whoever mends it mends it once (ADR 0145).
  if (document) invalid.push(...shapeProblems(document).map((wrong) => `its document is not a puzzle document: ${wrong}`));
  if (document && document.id !== id) invalid.push(`its document is called ${String(document.id)}, and its folder ${id}: they must be one name`);
  if (!parts) invalid.push(why ?? "its parts are not built: the parts file differs from every built one");
  if (document && parts && invalid.length === 0) {
    try {
      composed = rules(document, parts, composition?.pointsFor ? { pointsFor: composition.pointsFor } : {});
    } catch (e) {
      invalid.push((e as Error).message.replace(new RegExp(`^${id}: `), ""));
    }
  }
  if (composed) {
    for (const s of composed.document.settings) {
      const wrong = settingProblem(s, s.default);
      if (wrong) invalid.push(wrong);
    }
    const broke = relationProblem(composed.document);
    if (broke) invalid.push(broke);
    if (invalid.length === 0) {
      try {
        read(start(composed, { seed: "open" }));
      } catch (e) {
        invalid.push(`a round cannot start: ${(e as Error).message}`);
      }
    }
  }
  // The board: the board file's where the folder holds one and it can be had, else the stock board.
  let drawn: BoardDef | null = null;
  let boardProblem: string | null = null;
  if (files["board.ts"] !== undefined) {
    if (!boardFile) boardProblem = "its board is not built: the board file differs from every built one";
    else if ("problem" in boardFile) boardProblem = boardFile.problem;
    else if (document) {
      try {
        drawn = board(document, boardFile.parts);
      } catch (e) {
        boardProblem = (e as Error).message.replace(new RegExp(`^${id}: `), "");
      }
    }
  }
  if (!drawn && document) {
    try {
      drawn = stockBoard(composed?.document ?? document);
    } catch {
      drawn = null;
    }
  }
  if (invalid.length > 0 || !composed) return { id, files, document, skin, words, witnesses, composed: null, board: drawn, boardProblem, invalid, lacks: [], state: "invalid" };
  document = composed.document;
  const lacks = [...witnessProblems(composed, witnesses), ...textsLack(document), ...skinLacks(document, skin), ...wordsLack(document, words), ...(boardProblem ? [`its board file draws nothing: ${boardProblem}`] : [])];
  return { id, files, document, skin, words, witnesses, composed, board: drawn, boardProblem, invalid, lacks, state: "valid" };
}

/** A project's name, as its words say it, else its id. */
export const nameOf = (p: Pick<Project, "id" | "words">): string => p.words.name ?? p.id;

/** A copy of a project's files under a new id: the document renamed, and every other file as it is. */
export function copyFiles(files: Readonly<Record<string, string>>, id: string): Record<string, string> {
  const out: Record<string, string> = { ...files };
  const doc = files["puzzle.json"];
  if (doc !== undefined) {
    const d = JSON.parse(doc) as { id: string };
    out["puzzle.json"] = `${JSON.stringify({ ...d, id }, null, 2)}\n`;
  }
  // A copy keeps no witness rounds: they were recorded for the puzzle it was copied from, under its name.
  delete out["witness.json"];
  return out;
}

/** A JSON file as the workspace writes one: two spaces, and a line end. */
export const jsonFile = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
