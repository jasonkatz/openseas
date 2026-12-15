import { textDecl, type Document } from "@openseas/puzzle";
import type { Ref } from "./refs.js";

/**
 * The ladder changed (ADR 0160): a stage added before the whole puzzle, renamed with its two texts and the rounds kept
 * at it, removed once it teaches nothing, and passed by a bar; a layer moved to the stage that teaches it, and its
 * rule worded. A layer is a part of the rules by the same name, so none is added or removed here.
 *
 * Pure: each gives back the document, or the project's files, as the change would leave them.
 */

type Files = Readonly<Record<string, string>>;
export type Stage = Document["ladder"][number];
export type Advance = NonNullable<Stage["advance"]>;
export const MEASURES = ["best-round", "average", "wins", "rounds"] as const satisfies readonly Advance["measure"][];

/** The last stage of every ladder: the whole puzzle. It is never renamed, removed or given a bar. */
export const FULL = "full";

function parsed<T>(text: string | undefined): T | null {
  if (text === undefined) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
const pretty = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
/** Rounds are kept one to a line, as Checks writes them. */
const lines = (rounds: readonly unknown[]): string => `[\n${rounds.map((w) => JSON.stringify(w)).join(",\n")}\n]\n`;

/** The two texts every stage has: its name, and the card a player reads on meeting it. */
export const stageTexts = (id: string): readonly [string, string] => [`stage.${id}`, `stage.${id}_intro`];

/** Whether stages can be added: only where the rules are cut into more than one layer is there anything to teach apart. */
export const staged = (doc: Document): boolean => doc.layers.length > 1;

/** Why an id typed cannot be a stage's. */
export const stageProblem = (doc: Document, id: string): "empty" | "shape" | "taken" | null =>
  id === "" ? "empty" : !/^[a-z][a-zA-Z0-9_]*$/.test(id) || id.length > 40 ? "shape" : doc.ladder.some((s) => s.stage === id) ? "taken" : null;

/** The stage that teaches a layer, if any does. */
export const taughtAt = (doc: Document, layer: string): string | null => doc.ladder.find((s) => s.adds.includes(layer))?.stage ?? null;

/** The layers no stage teaches: a part of the rules the ladder never switches on. */
export const untaught = (doc: Document): string[] => doc.layers.map((l) => l.id).filter((id) => taughtAt(doc, id) === null);

/** A stage added just before the whole puzzle, teaching nothing yet and passed by a best round of one, with its two texts declared. */
export function withStage(doc: Document, id: string): Document {
  if (!staged(doc) || stageProblem(doc, id) !== null) return doc;
  const at = Math.max(0, doc.ladder.length - 1);
  const stage: Stage = { stage: id, adds: [], advance: { measure: "best-round", threshold: 1 } };
  const texts = stageTexts(id).filter((key) => !doc.texts.some((x) => x.key === key)).map(textDecl);
  return { ...doc, ladder: [...doc.ladder.slice(0, at), stage, ...doc.ladder.slice(at)], texts: [...doc.texts, ...texts] };
}

interface Kept {
  readonly seed?: string;
  readonly name?: string;
  readonly stage?: string;
  readonly read?: { readonly stage?: string };
}

/**
 * The project's files with one stage renamed, and with it its two texts, their words, and the stage of every round
 * and scenario kept at it. The same files where the new id is none, or for the whole puzzle.
 */
export function stageRenamed(files: Files, id: string, to: string): Files {
  const doc = parsed<Document>(files["puzzle.json"]);
  if (!doc || id === to || id === FULL || stageProblem(doc, to) !== null || !doc.ladder.some((s) => s.stage === id)) return files;
  const [name, intro] = stageTexts(id);
  const key = (k: string): string => (k === name ? stageTexts(to)[0] : k === intro ? stageTexts(to)[1] : k);
  const said = new Set(stageTexts(id).map((k) => textDecl(k).description));
  const next: Document = {
    ...doc,
    ladder: doc.ladder.map((s) => (s.stage === id ? { ...s, stage: to } : s)),
    // A text's description names its stage where it is the stock one: it follows too. One written by hand is kept.
    texts: doc.texts.map((x) => (key(x.key) === x.key ? x : { ...x, key: key(x.key), ...(said.has(x.description) ? { description: textDecl(key(x.key)).description } : {}) })),
  };
  const out: Record<string, string> = { ...files, "puzzle.json": pretty(next) };
  const words = parsed<Record<string, string>>(files["words.json"]);
  if (words && (words[name] !== undefined || words[intro] !== undefined)) out["words.json"] = pretty(Object.fromEntries(Object.entries(words).map(([k, v]) => [key(k), v])));
  const at = <T extends Kept>(k: T): T => (k.stage === id ? { ...k, stage: to, ...(k.read?.stage === id ? { read: { ...k.read, stage: to } } : {}) } : k);
  const witnesses = parsed<Kept[]>(files["witness.json"]);
  if (Array.isArray(witnesses) && witnesses.some((k) => k.stage === id)) out["witness.json"] = lines(witnesses.map(at));
  const scenarios = parsed<Kept[]>(files["scenarios.json"]);
  if (Array.isArray(scenarios) && scenarios.some((k) => k.stage === id)) out["scenarios.json"] = pretty(scenarios.map(at));
  return out;
}

/** What keeps a stage: the layers it teaches. The whole puzzle is kept by being the last stage. */
export function stageHolds(doc: Document, id: string): Ref[] {
  const stage = doc.ladder.find((s) => s.stage === id);
  return (stage?.adds ?? []).map((layer) => ({ file: "puzzle.json", what: "layer", name: layer, place: { chapter: "judgement" } }));
}

/** A stage taken off the ladder, with what it was: its row, its place and its two texts. */
export interface GoneStage {
  readonly stage: Stage;
  readonly index: number;
  readonly texts: Document["texts"];
}

/** The document with one stage gone, its two texts with it, and what it was. Null for the whole puzzle, and while it teaches a layer. */
export function stageRemoved(doc: Document, id: string): { readonly doc: Document; readonly gone: GoneStage } | null {
  const index = doc.ladder.findIndex((s) => s.stage === id);
  if (index < 0 || id === FULL || doc.ladder[index]!.adds.length > 0) return null;
  const keys: readonly string[] = stageTexts(id);
  return {
    doc: { ...doc, ladder: doc.ladder.filter((s) => s.stage !== id), texts: doc.texts.filter((x) => !keys.includes(x.key)) },
    gone: { stage: doc.ladder[index]!, index, texts: doc.texts.filter((x) => keys.includes(x.key)) },
  };
}

/** A removed stage put back where it was, before the whole puzzle at the latest, unless its id has been taken since. */
export function stageRestored(doc: Document, gone: GoneStage): Document {
  if (doc.ladder.some((s) => s.stage === gone.stage.stage)) return doc;
  const at = Math.min(gone.index, Math.max(0, doc.ladder.length - 1));
  return { ...doc, ladder: [...doc.ladder.slice(0, at), { ...gone.stage, adds: [] }, ...doc.ladder.slice(at)], texts: [...doc.texts, ...gone.texts.filter((x) => !doc.texts.some((y) => y.key === x.key))] };
}

/** A layer taught at another stage: taken from the one that taught it, and added to the end of this one's. */
export function withLayerAt(doc: Document, layer: string, stage: string): Document {
  if (!doc.layers.some((l) => l.id === layer) || !doc.ladder.some((s) => s.stage === stage) || taughtAt(doc, layer) === stage) return doc;
  return { ...doc, ladder: doc.ladder.map((s) => (s.stage === stage ? { ...s, adds: [...s.adds, layer] } : s.adds.includes(layer) ? { ...s, adds: s.adds.filter((x) => x !== layer) } : s)) };
}

/** A layer's rule, worded: the line a player learns it by. */
export function withRule(doc: Document, layer: string, rule: string): Document {
  const text = rule.trim();
  if (!doc.layers.some((l) => l.id === layer && l.rule !== text)) return doc;
  return { ...doc, layers: doc.layers.map((l) => (l.id === layer ? { ...l, rule: text } : l)) };
}

/** The bar a stage is passed by: what is measured, and the number it must reach, never less than one. The whole puzzle has none. */
export function withAdvance(doc: Document, id: string, to: Partial<Advance>): Document {
  const stage = doc.ladder.find((s) => s.stage === id);
  if (!stage || id === FULL) return doc;
  const was: Advance = stage.advance ?? { measure: "best-round", threshold: 1 };
  const threshold = to.threshold === undefined ? was.threshold : Number.isFinite(to.threshold) ? Math.max(1, Math.round(to.threshold)) : was.threshold;
  const advance: Advance = { measure: to.measure ?? was.measure, threshold };
  if (stage.advance && advance.measure === was.measure && advance.threshold === was.threshold) return doc;
  return { ...doc, ladder: doc.ladder.map((s) => (s.stage === id ? { ...s, advance } : s)) };
}
