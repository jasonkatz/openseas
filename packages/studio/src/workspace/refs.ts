import type { Document } from "@openseas/puzzle";
import { namesEvent, withEventRenamed } from "./docEdit.js";
import type { Place } from "./modes.js";

/**
 * What names a declaration (ADR 0146 decision 3): every place in a project's files that says the id of one of its
 * moves, events, endings, terrains or pieces. The document, the skin, the words and the kept rounds name a thing
 * exactly, by a key or a value this module knows, so a rename can follow them. The two files of code are searched for
 * the id as a quoted string, and a match is shown by its line: the page never rewrites code.
 *
 * Pure: it reads the files' text and gives back a list, or the files as a rename or a remove would leave them.
 */

export const KINDS = ["move", "event", "ending", "terrain", "piece", "draw", "check", "payout", "multiplier", "task", "gauge", "stat", "zone", "control", "signal", "signal_out"] as const;
export type Kind = (typeof KINDS)[number];

/** One place that names a declaration. */
export interface Ref {
  /** The file it is in. */
  readonly file: "puzzle.json" | "skin.json" | "words.json" | "witness.json" | "scenarios.json" | "parts.ts" | "board.ts";
  /** What names it, in the document's own words: `payout`, `streak`, `layer`, `cue`, `drawing`, `text`, `kept round`, `scenario`, or the file of code. */
  readonly what: string;
  /** Which one: a payout's id, a kept round's seed, a text key. Empty where there is only one. */
  readonly name: string;
  /** For code, the line, counted from one, and its text. */
  readonly line?: number;
  readonly text?: string;
  /** Where on the page it is put right. */
  readonly place: Place;
}

type Files = Readonly<Record<string, string>>;

/** The list of the document each kind is declared in. */
const LIST: Readonly<Record<Kind, (doc: Document) => readonly { readonly id: string }[]>> = {
  move: (d) => d.moves,
  event: (d) => d.events,
  ending: (d) => d.round.ends,
  terrain: (d) => d.terrain,
  piece: (d) => d.pieces,
  draw: (d) => d.deal.draws,
  check: (d) => d.deal.checks,
  payout: (d) => d.payouts,
  multiplier: (d) => d.multipliers,
  task: (d) => d.tasks,
  gauge: (d) => d.gauges,
  stat: (d) => d.stats,
  zone: (d) => d.zones,
  control: (d) => d.controls,
  signal: (d) => d.signals.in,
  signal_out: (d) => d.signals.out,
};
/** The kinds that share their ids with another list: a signal in and a signal out are told apart by id alone. */
const SHARES: Readonly<Partial<Record<Kind, Kind>>> = { signal: "signal_out", signal_out: "signal" };
/** The kinds whose label is a text of the puzzle, keyed `<kind>.<id>` in its texts and its words. */
const WORDED: readonly Kind[] = ["piece", "gauge", "stat", "control"];
/** The key of a layer's `brings` each kind is listed under. */
const BROUGHT: Readonly<Record<Kind, string>> = { move: "moves", event: "events", ending: "endings", terrain: "terrain", piece: "pieces", draw: "draws", check: "checks", payout: "payouts", multiplier: "multipliers", task: "tasks", gauge: "gauges", stat: "stats", zone: "zones", control: "controls", signal: "signals", signal_out: "signals" };

function parsed<T>(text: string | undefined): T | null {
  if (text === undefined) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
const pretty = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** An id as a project may spell one: a small letter, then letters, digits and underscores. */
export const idProblem = (doc: Document, kind: Kind, id: string): "empty" | "shape" | "taken" | null =>
  id === "" ? "empty" : !/^[a-z][a-zA-Z0-9_]*$/.test(id) || id.length > 40 ? "shape" : [...LIST[kind](doc), ...(SHARES[kind] ? LIST[SHARES[kind]](doc) : [])].some((x) => x.id === id) ? "taken" : null;

interface Entry {
  readonly move?: { readonly move?: string };
}
interface Kept {
  readonly seed?: string;
  readonly name?: string;
  readonly log?: readonly Entry[];
}
interface Skin {
  pieces?: Record<string, unknown> | undefined;
  terrain?: Record<string, unknown> | undefined;
  events?: Record<string, unknown> | undefined;
}

/** The skin's keys that are a terrain's: its own id, and one for each of its states. */
const terrainKeys = (skin: Skin, id: string): string[] => Object.keys(skin.terrain ?? {}).filter((k) => k === id || k.startsWith(`${id}-`));

function inDocument(doc: Document, kind: Kind, id: string): Ref[] {
  const out: Ref[] = [];
  const ref = (what: string, name: string, chapter: Place["chapter"]): void => void out.push({ file: "puzzle.json", what, name, place: { chapter } });
  if (kind === "event") {
    for (const p of doc.payouts) if (p.on.includes(id)) ref("payout", p.id, "scoring");
    for (const m of doc.multipliers) if (namesEvent(m.on, id)) ref("multiplier", m.id, "scoring");
    if (doc.streak && namesEvent(doc.streak.builds.event, id)) ref("streak", "builds", "scoring");
    if (doc.streak?.breaksOn.includes(id)) ref("streak", "breaks", "scoring");
    if (doc.moment && namesEvent(doc.moment.event, id)) ref("moment", "", "scoring");
    for (const k of doc.deal.checks) if (k.fallback === id || k.during === id) ref("check", k.id, "deal");
  }
  // A task the loop grades or ends is reported on the event of its own id, and given up by its control.
  if (kind === "event") for (const k of doc.tasks) if (k.id === id && (k.graded !== "none" || k.ends.some((e) => e !== "done"))) ref("task", k.id, "scoring");
  if (kind === "control") for (const k of doc.tasks) if (k.control === id) ref("task", k.id, "scoring");
  if (kind === "move" && doc.verb === id) ref("verb", "", "round");
  if (kind === "move") for (const k of doc.controls) if (k.move === id) ref("control", k.id, "round");
  if (kind === "draw") for (const b of doc.deal.bounds) if (b.caps === id) ref("bound", b.setting, "deal");
  if (kind === "piece") for (const p of doc.pieces) if (p.of === id) ref("piece", p.id, "board");
  if (WORDED.includes(kind)) for (const x of doc.texts) if (x.key === `${kind}.${id}`) out.push({ file: "puzzle.json", what: "text", name: x.key, place: { chapter: "skin", part: "words", key: x.key } });
  if (kind === "draw") for (const k of doc.deal.checks) if (k.draws.includes(id)) ref("check", k.id, "deal");
  if (kind === "payout") for (const m of doc.multipliers) if (m.scales.includes(id)) ref("multiplier", m.id, "scoring");
  if (kind === "terrain")
    for (const s of doc.settings) if (s.type === "maps" && JSON.stringify(s.default).includes(JSON.stringify(id))) ref("map", s.id, "board");
  for (const l of doc.layers) if ((l.brings[BROUGHT[kind]] ?? []).includes(id)) ref("layer", l.id, "judgement");
  return out;
}

function inCode(files: Files, id: string): Ref[] {
  const quoted = new RegExp(`(["'\`])${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\1`);
  return (["parts.ts", "board.ts"] as const).flatMap((file) =>
    (files[file] ?? "").split("\n").flatMap((text, i): Ref[] => (quoted.test(text) ? [{ file, what: file, name: "", line: i + 1, text: text.trim(), place: { chapter: "code", file, line: i + 1 } }] : [])),
  );
}

/** Everything in a project's files that names one declaration, the document first and the code last. */
export function namedBy(files: Files, kind: Kind, id: string): Ref[] {
  const doc = parsed<Document>(files["puzzle.json"]);
  if (!doc) return [];
  const out = inDocument(doc, kind, id);
  const skin = parsed<Skin>(files["skin.json"]) ?? {};
  if (kind === "event" && skin.events?.[id] !== undefined) out.push({ file: "skin.json", what: "cue", name: id, place: { chapter: "skin", part: "sounds" } });
  if (kind === "piece" && skin.pieces?.[id] !== undefined) out.push({ file: "skin.json", what: "drawing", name: id, place: { chapter: "skin", part: "drawings" } });
  if (kind === "terrain") for (const k of terrainKeys(skin, id)) out.push({ file: "skin.json", what: "drawing", name: k, place: { chapter: "skin", part: "drawings" } });
  const words = parsed<Record<string, string>>(files["words.json"]) ?? {};
  if (WORDED.includes(kind) && words[`${kind}.${id}`] !== undefined) out.push({ file: "words.json", what: "words", name: `${kind}.${id}`, place: { chapter: "skin", part: "words", key: `${kind}.${id}` } });
  if (kind === "move")
    for (const file of ["witness.json", "scenarios.json"] as const)
      for (const k of parsed<Kept[]>(files[file]) ?? [])
        if (k.log?.some((e) => e.move?.move === id)) out.push({ file, what: file === "witness.json" ? "kept round" : "scenario", name: k.name ?? k.seed ?? "", place: { chapter: "round" } });
  return [...out, ...inCode(files, id)];
}

/** What stops a declaration being removed: everything that names it, but the layer that brings it, which goes with it. */
export const holds = (files: Files, kind: Kind, id: string): Ref[] => namedBy(files, kind, id).filter((r) => r.what !== "layer");

const swapped = <T,>(list: readonly T[], from: T, to: T): T[] => list.map((x) => (x === from ? to : x));
function rekeyed<T>(of: Record<string, T> | undefined, rename: (key: string) => string): Record<string, T> | undefined {
  return of && Object.fromEntries(Object.entries(of).map(([k, v]) => [rename(k), v]));
}

/**
 * The project's files with one declaration renamed, and everything that names it exactly renamed with it: the
 * document, the skin, the words and the kept rounds. The two files of code are as they were. The same files where the
 * new id is no id, or is taken.
 */
export function renamed(files: Files, kind: Kind, id: string, to: string): Files {
  // A task the loop grades or ends and the event that reports it share an id (ADR 0176), so they are renamed together.
  const doc = parsed<Document>(files["puzzle.json"]);
  const other = kind === "task" ? "event" : kind === "event" ? "task" : null;
  const tied = other !== null && doc !== null && doc.events.some((e) => e.id === id) && doc.tasks.some((k) => k.id === id && (k.graded !== "none" || k.ends.some((e) => e !== "done")));
  if (!tied) return renamedOne(files, kind, id, to);
  if (idProblem(doc!, kind, to) !== null || idProblem(doc!, other!, to) !== null) return files;
  return renamedOne(renamedOne(files, kind, id, to), other!, id, to);
}

function renamedOne(files: Files, kind: Kind, id: string, to: string): Files {
  const doc = parsed<Document>(files["puzzle.json"]);
  if (!doc || id === to || idProblem(doc, kind, to) !== null || !LIST[kind](doc).some((x) => x.id === id)) return files;
  const re = <T extends { id: string }>(list: readonly T[]): T[] => list.map((x) => (x.id === id ? { ...x, id: to } : x));
  let next: Document = { ...doc, layers: doc.layers.map((l) => (l.brings[BROUGHT[kind]] ? { ...l, brings: { ...l.brings, [BROUGHT[kind]]: swapped(l.brings[BROUGHT[kind]]!, id, to) } } : l)) };
  if (kind === "move") next = { ...next, moves: re(next.moves), verb: next.verb === id ? to : next.verb, controls: next.controls.map((k) => (k.move === id ? { ...k, move: to } : k)) };
  if (kind === "ending") next = { ...next, round: { ...next.round, ends: re(next.round.ends) } };
  if (kind === "event")
    next = {
      ...next,
      events: re(next.events),
      payouts: next.payouts.map((p) => ({ ...p, on: swapped(p.on, id, to) })),
      multipliers: next.multipliers.map((m) => (namesEvent(m.on, id) ? { ...m, on: withEventRenamed(m.on, id, to) } : m)),
      deal: { ...next.deal, checks: next.deal.checks.map((k) => ({ ...k, fallback: k.fallback === id ? to : k.fallback, ...(k.during === undefined ? {} : { during: k.during === id ? to : k.during }) })) },
      ...(next.streak ? { streak: { ...next.streak, builds: { ...next.streak.builds, event: withEventRenamed(next.streak.builds.event, id, to) }, breaksOn: swapped(next.streak.breaksOn, id, to) } } : {}),
      ...(next.moment ? { moment: { ...next.moment, event: withEventRenamed(next.moment.event, id, to) } } : {}),
    };
  if (kind === "piece") next = { ...next, pieces: re(next.pieces).map((p) => (p.of === id ? { ...p, of: to } : p)) };
  if (WORDED.includes(kind)) next = { ...next, texts: next.texts.map((x) => (x.key === `${kind}.${id}` ? { ...x, key: `${kind}.${to}` } : x)) };
  if (kind === "draw") next = { ...next, deal: { ...next.deal, draws: re(next.deal.draws), checks: next.deal.checks.map((k) => ({ ...k, draws: swapped(k.draws, id, to) })), bounds: next.deal.bounds.map((b) => (b.caps === id ? { ...b, caps: to } : b)) } };
  if (kind === "check") next = { ...next, deal: { ...next.deal, checks: re(next.deal.checks) } };
  if (kind === "payout") next = { ...next, payouts: re(next.payouts), multipliers: next.multipliers.map((m) => ({ ...m, scales: swapped(m.scales, id, to) })) };
  if (kind === "multiplier") next = { ...next, multipliers: re(next.multipliers) };
  if (kind === "task") next = { ...next, tasks: re(next.tasks) };
  if (kind === "gauge") next = { ...next, gauges: re(next.gauges) };
  if (kind === "stat") next = { ...next, stats: re(next.stats) };
  if (kind === "zone") next = { ...next, zones: re(next.zones) };
  if (kind === "control") next = { ...next, controls: re(next.controls), tasks: next.tasks.map((k) => (k.control === id ? { ...k, control: to } : k)) };
  if (kind === "signal") next = { ...next, signals: { ...next.signals, in: re(next.signals.in) } };
  if (kind === "signal_out") next = { ...next, signals: { ...next.signals, out: re(next.signals.out) } };
  if (kind === "terrain")
    next = {
      ...next,
      terrain: re(next.terrain),
      settings: next.settings.map((s) => (s.type === "maps" && Array.isArray(s.default) ? { ...s, default: (s.default as unknown as string[][][]).map((m) => m.map((row) => swapped(row, id, to))) as unknown as typeof s.default } : s)),
    };
  const out: Record<string, string> = { ...files, "puzzle.json": pretty(next) };
  const skin = parsed<Skin>(files["skin.json"]);
  if (skin) {
    const was = JSON.stringify(skin);
    if (kind === "event") skin.events = rekeyed(skin.events, (k) => (k === id ? to : k)) as Skin["events"];
    if (kind === "piece") skin.pieces = rekeyed(skin.pieces, (k) => (k === id ? to : k)) as Skin["pieces"];
    if (kind === "terrain") skin.terrain = rekeyed(skin.terrain, (k) => (k === id ? to : k.startsWith(`${id}-`) ? `${to}${k.slice(id.length)}` : k)) as Skin["terrain"];
    for (const k of ["events", "pieces", "terrain"] as const) if (skin[k] === undefined) delete skin[k];
    if (JSON.stringify(skin) !== was) out["skin.json"] = pretty(skin);
  }
  const words = parsed<Record<string, string>>(files["words.json"]);
  if (WORDED.includes(kind) && words && words[`${kind}.${id}`] !== undefined) out["words.json"] = pretty(rekeyed(words, (k) => (k === `${kind}.${id}` ? `${kind}.${to}` : k)));
  if (kind === "move")
    for (const file of ["witness.json", "scenarios.json"] as const) {
      const kept = parsed<Kept[]>(files[file]);
      if (kept?.some((k) => k.log?.some((e) => e.move?.move === id)))
        out[file] = pretty(kept.map((k) => (k.log ? { ...k, log: k.log.map((e) => (e.move?.move === id ? { ...e, move: { ...e.move, move: to } } : e)) } : k)));
    }
  return out;
}

/**
 * The document with one declaration gone, and the layer that brought it no longer bringing it. Null while anything
 * still names it (`holds`), or for the last move, which a puzzle cannot be without.
 */
export function removed(files: Files, kind: Kind, id: string): Document | null {
  const doc = parsed<Document>(files["puzzle.json"]);
  if (!doc || !LIST[kind](doc).some((x) => x.id === id) || holds(files, kind, id).length > 0) return null;
  if (kind === "move" && doc.moves.length === 1) return null;
  const but = <T extends { id: string }>(list: readonly T[]): T[] => list.filter((x) => x.id !== id);
  const layers = doc.layers.map((l) => (l.brings[BROUGHT[kind]] ? { ...l, brings: { ...l.brings, [BROUGHT[kind]]: l.brings[BROUGHT[kind]]!.filter((x) => x !== id) } } : l));
  const next = { ...doc, layers };
  if (kind === "move") return { ...next, moves: but(doc.moves) };
  if (kind === "event") return { ...next, events: but(doc.events) };
  if (kind === "ending") return { ...next, round: { ...doc.round, ends: but(doc.round.ends) } };
  if (kind === "terrain") return { ...next, terrain: but(doc.terrain) };
  if (kind === "draw") return { ...next, deal: { ...doc.deal, draws: but(doc.deal.draws) } };
  if (kind === "check") return { ...next, deal: { ...doc.deal, checks: but(doc.deal.checks) } };
  if (kind === "payout") return { ...next, payouts: but(doc.payouts) };
  if (kind === "multiplier") return { ...next, multipliers: but(doc.multipliers) };
  if (kind === "task") return { ...next, tasks: but(doc.tasks) };
  if (kind === "gauge") return { ...next, gauges: but(doc.gauges) };
  if (kind === "stat") return { ...next, stats: but(doc.stats) };
  if (kind === "zone") return { ...next, zones: but(doc.zones) };
  if (kind === "control") return { ...next, controls: but(doc.controls) };
  if (kind === "signal") return { ...next, signals: { ...doc.signals, in: but(doc.signals.in) } };
  if (kind === "signal_out") return { ...next, signals: { ...doc.signals, out: but(doc.signals.out) } };
  return { ...next, pieces: but(doc.pieces) };
}
