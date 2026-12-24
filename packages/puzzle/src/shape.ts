// The puzzle document's shape, written once (ADR 0145). The types a document is read through are taken from
// it, and `shapeProblems` holds any value to it: every key it must have, no key it does not know, and each
// value of the right kind. What one declaration says of another, an event a payout names, is `documentProblem`'s.

import type { Setting } from "./types.js";

/** A shape: what a value may be. `t` is never set. It only carries the type the shape stands for. */
export type Shape<T = unknown> = { readonly t?: T } & (
  | { readonly is: "text" }
  | { readonly is: "whole" }
  | { readonly is: "number" }
  | { readonly is: "flag" }
  | { readonly is: "one"; readonly of: readonly (string | number | boolean)[] }
  | { readonly is: "list"; readonly each: Shape }
  /** A list the document must have and nothing fills yet. */
  | { readonly is: "none" }
  | { readonly is: "table"; readonly each: Shape }
  | { readonly is: "keys"; readonly keys: Readonly<Record<string, Shape>>; readonly optional: Readonly<Record<string, Shape>> }
  | { readonly is: "either"; readonly of: readonly Shape[] }
);
export type Infer<S> = S extends { readonly t?: infer T } ? T : never;
type Flat<T> = { [K in keyof T]: T[K] } & {};
type Keys<R, O> = Flat<{ -readonly [K in keyof R]: Infer<R[K]> } & { -readonly [K in keyof O]?: Infer<O[K]> }>;

export const text: Shape<string> = { is: "text" };
/** A whole number. */
export const whole: Shape<number> = { is: "whole" };
export const number: Shape<number> = { is: "number" };
export const flag: Shape<boolean> = { is: "flag" };
export const none: Shape<never[]> = { is: "none" };
export const one = <const V extends readonly (string | number | boolean)[]>(...of: V): Shape<V[number]> => ({ is: "one", of });
export const list = <T>(each: Shape<T>): Shape<T[]> => ({ is: "list", each });
/** Any keys, each holding the same shape. */
export const table = <T>(each: Shape<T>): Shape<Record<string, T>> => ({ is: "table", each });
/** An object of known keys: the ones it must have, then the ones it may. */
export const keys = <R extends Record<string, Shape>, O extends Record<string, Shape> = {}>(must: R, may?: O): Shape<Keys<R, O>> => ({ is: "keys", keys: must, optional: may ?? {} });
export const either = <const S extends readonly Shape[]>(...of: S): Shape<Infer<S[number]>> => ({ is: "either", of });

/** A number, or the id of the setting that holds it. */
const amount = either(number, text);
/** The id of a setting that holds the number. */
const setting = text;
const FIELD = ["place", "places", "direction", "number", "flag"] as const;
/** The eight gestures a move is made by. */
export const GESTURES = ["tap", "long-press", "draw", "drag", "swipe", "slice", "turn", "hold"] as const;
export const CHANGE_KINDS = ["arrive", "leave", "travel", "change"] as const;
/** The two forms a text takes. */
export const TEXT_FORMS = ["line", "prose"] as const;
/** The five tiers every puzzle shares. Green starts at zero, and a puzzle says where the other four start. */
export const TIERS = ["green", "steady", "sharp", "masterful", "legendary"] as const;
/** One hand-drawn map: a row for each row of the board, and in each row one terrain id for each cell. */
const map = list(list(text));
/** What a setting holds. A round reads it and never changes it, so its lists are typed as read only. */
const value: Shape<Setting> = either(number, flag, list(number), list(map));

export const SETTING = keys(
  { id: text, type: one("whole", "list", "flag", "maps"), default: value, description: text, group: one("board", "deal", "tempo", "scoring") },
  { label: text, min: number, max: number, unit: text, entries: keys({ least: number, most: number }) },
);
export const MOVE = keys({ id: text, description: text, gesture: one(...GESTURES), fields: table(one(...FIELD)) });
export const EVENT = keys({ id: text, description: text, fields: table(one(...FIELD, "points")) }, { changes: list(one(...CHANGE_KINDS)), step: one(true), mistake: one(true) });
export const DRAW = keys({
  id: text,
  description: text,
  gives: one("kind", "piece", "place", "map", "number"),
  by: one("even", "weighted", "bag", "pick"),
  when: either(one("start", "refill", "task", "tick"), keys({ every: setting })),
  reads: list(text),
});
export const CHECK = keys({ id: text, description: text, draws: list(text), tries: whole, fallback: text }, { needs: one("settled"), during: text });
export const PAYOUT = keys({ id: text, description: text, on: list(text), growth: one("flat", "linear", "superlinear", "stepped"), reads: list(text) }, { counts: text, cap: amount });
export const MULTIPLIER = keys({
  id: text,
  description: text,
  scales: list(text),
  on: text,
  by: either(keys({ percent: setting }), keys({ table: setting, index: one("streak", "step") }), keys({ table: setting, index: one("field"), field: text })),
});
export const STREAK = keys({ builds: keys({ event: text }, { when: text }), grace: amount, breaksOn: list(text) }, { counts: one("moves", "events") });
export const TERRAIN = keys({ id: text }, { states: list(text) });
export const PIECE = keys({ id: text }, { family: text, of: text, states: either(keys({ count: amount }), list(text)) });
export const GAUGE = keys({ id: text, description: text }, { most: amount, danger: amount });
export const STAT = keys({ id: text, description: text });
/** How a task may end, and what it is graded against. */
export const TASK_ENDS = ["done", "given-up", "out-of-time"] as const;
export const TASK_GRADED = ["none", "par", "best"] as const;
/**
 * `control` is the control that gives the task up, and `setting` the seconds it stays open before it is out of time.
 * `steps` is the list that says what each grade takes: by par, the moves over par each grade from the second allows;
 * by best, the percent of best each grade asks for. The last grade takes what is left, and has no entry.
 */
export const TASK = keys({ id: text, description: text, open: whole, ends: list(one(...TASK_ENDS)), graded: one(...TASK_GRADED), grades: list(text) }, { control: text, setting, steps: setting });
export const LAYER = keys({ id: text, rule: text, brings: table(list(text)) });
export const STAGE = keys({ stage: text, adds: list(text) }, { advance: keys({ measure: one("best-round", "average", "wins", "rounds"), threshold: number }) });
export const TEXT = keys({ key: text, description: text, form: one(...TEXT_FORMS) }, { placeholders: list(text) });
export const EVALUATION = keys({ tierStarts: keys({ steady: number, sharp: number, masterful: number, legendary: number }), paceWindowSeconds: number });
export const MOMENT = keys({ event: text, size: text, most: amount }, { when: text });
export const SIGNAL = keys({ id: text, description: text, type: one("number", "flag"), when: one("on-change", "sampled", "at-end") }, { min: number, max: amount });
/** `stock` is met when as many tasks have been finished as its setting holds: a round with a fixed amount of work in it. */
export const END = keys({ id: text, by: one("budget", "clock", "stock"), setting });
/** A named place beside the board that holds pieces, each in a numbered spot. */
export const ZONE = keys({ id: text, holds: amount, player: one("watches", "takes") }, { each: one("round", "seat", "side"), seenBy: one("everyone", "seat", "side", "nobody") });
/** What two settings keep between them, or one list within itself, or one count against the board. */
export const RELATION = either(keys({ is: one("at-most", "below"), a: setting, b: setting }), keys({ is: one("fits"), a: setting, b: one("board") }), keys({ is: one("ascending"), a: setting }));
/** A setting that caps what one draw can give. */
export const BOUND = keys({ setting, caps: text });
/** A button for a move with no place on the board, or a switch that makes none: `move` is a move's id, or `none`. */
export const CONTROL = keys({ id: text, move: text, key: text });

/** The whole document. Every key but the three that may be left out is present, a list with nothing in it where a puzzle has none. */
export const DOCUMENT = keys(
  {
    id: text,
    version: text,
    history: list(keys({ version: text, description: text })),
    mechanic: text,
    verb: text,
    round: keys({ tempo: either(keys({ kind: one("still") }), keys({ kind: one("ticking"), tickMs: whole })), ends: list(END), logLimit: whole }),
    board: either(keys({ shape: one("grid"), width: setting, height: setting, touch: one(4, 8), rim: flag }), keys({ shape: one("rings"), rings: setting, sectors: setting })),
    terrain: list(TERRAIN),
    zones: list(ZONE),
    settings: list(SETTING),
    relations: list(RELATION),
    deal: keys({ draws: list(DRAW), checks: list(CHECK), bounds: list(BOUND) }),
    layers: list(LAYER),
    ladder: list(STAGE),
    signals: keys({ in: list(SIGNAL), out: list(SIGNAL) }),
    pieces: list(PIECE),
    moves: list(MOVE),
    controls: list(CONTROL),
    events: list(EVENT),
    payouts: list(PAYOUT),
    multipliers: list(MULTIPLIER),
    tasks: list(TASK),
    gauges: list(GAUGE),
    stats: list(STAT),
    texts: list(TEXT),
    teaching: keys({ preview: flag, hint: flag }),
  },
  { streak: STREAK, evaluation: EVALUATION, moment: MOMENT },
);

const said = (value: unknown): string => (value === null ? "null" : Array.isArray(value) ? "a list" : typeof value === "object" ? "an object" : JSON.stringify(value) ?? typeof value);
const plain = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const wants = (shape: Shape): string => {
  if (shape.is === "text") return "a text";
  if (shape.is === "whole") return "a whole number";
  if (shape.is === "number") return "a number";
  if (shape.is === "flag") return "true or false";
  if (shape.is === "one") return shape.of.length === 1 ? JSON.stringify(shape.of[0]) : `one of ${shape.of.map((v) => JSON.stringify(v)).join(", ")}`;
  if (shape.is === "list") return "a list";
  if (shape.is === "none") return "an empty list";
  if (shape.is === "either") return shape.of.map(wants).filter((w, i, all) => all.indexOf(w) === i).join(" or ");
  return "an object";
};

function hold(shape: Shape, value: unknown, at: string, out: string[]): void {
  const wrong = (): void => void out.push(`${at || "the document"} is ${said(value)}, and must be ${wants(shape)}`);
  if (shape.is === "text") return typeof value === "string" ? undefined : wrong();
  if (shape.is === "number") return typeof value === "number" && Number.isFinite(value) ? undefined : wrong();
  if (shape.is === "whole") return typeof value === "number" && Number.isInteger(value) ? undefined : wrong();
  if (shape.is === "flag") return typeof value === "boolean" ? undefined : wrong();
  if (shape.is === "one") return shape.of.includes(value as string) ? undefined : wrong();
  if (shape.is === "none") {
    if (!Array.isArray(value)) return wrong();
    if (value.length > 0) out.push(`${at} holds something, and nothing reads it yet: it must be an empty list`);
    return;
  }
  if (shape.is === "list") {
    if (!Array.isArray(value)) return wrong();
    value.forEach((v, i) => hold(shape.each, v, `${at}[${plain(v) && typeof (v.id ?? v.key ?? v.stage) === "string" ? (v.id ?? v.key ?? v.stage) : i}]`, out));
    return;
  }
  if (shape.is === "table") {
    if (!plain(value)) return wrong();
    for (const k of Object.keys(value)) hold(shape.each, value[k], `${at}.${k}`, out);
    return;
  }
  if (shape.is === "keys") {
    if (!plain(value)) return wrong();
    for (const k of Object.keys(shape.keys)) {
      if (k in value) hold(shape.keys[k]!, value[k], at ? `${at}.${k}` : k, out);
      else out.push(`${at || "the document"} has no ${k}`);
    }
    for (const k of Object.keys(value)) {
      if (k in shape.keys) continue;
      if (k in shape.optional) hold(shape.optional[k]!, value[k], at ? `${at}.${k}` : k, out);
      else out.push(`${at || "the document"} has the key ${k}, which no document has`);
    }
    return;
  }
  // The nearest of the shapes it may take says what is wrong with it: one whose fixed words it has, such as a
  // tempo's kind, before one it only has fewer faults against.
  const told = (s: Shape): boolean => s.is === "keys" && plain(value) && Object.entries(s.keys).every(([k, v]) => v.is !== "one" || v.of.includes(value[k] as string));
  let best: { found: string[]; told: boolean } | null = null;
  for (const s of shape.of) {
    const found: string[] = [];
    hold(s, value, at, found);
    if (found.length === 0) return;
    if (found.length === 1 && found[0]!.startsWith(`${at || "the document"} is `)) continue;
    const next = { found, told: told(s) };
    if (best === null || (next.told && !best.told) || (next.told === best.told && found.length < best.found.length)) best = next;
  }
  if (best) out.push(...best.found);
  else wrong();
}

/** What a value shows wrong against a shape, a plain line for each. An empty list is a value of that shape. */
export function shapeProblems(value: unknown, shape: Shape = DOCUMENT): string[] {
  const out: string[] = [];
  hold(shape, value, "", out);
  return out;
}
