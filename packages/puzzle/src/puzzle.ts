// Rungs 1 to 3: puzzle() with a default for every key, numbers as data, and parts.
// A part is a slice of the puzzle document plus the hooks that work it. puzzle() merges parts into
// one whole document and one flat rules object, which is all the loop ever sees.
import { eventsNamed } from "./loop.js";
import { shapeProblems } from "./shape.js";
import { whenProblem } from "./when.js";
import type { AnyMove, AnySignal, CheckDecl, Ctx, Document, DrawDecl, EndDecl, Evaluation, Event, EventDecl, GaugeDecl, LayerDecl, Moment, MoveDecl, MultiplierDecl, PayoutDecl, PieceDecl, Puzzle, Rules, Setting, SettingDecl, SignalDecl, StageDecl, StatDecl, StreakDecl, TaskDecl, TaskEnded, TerrainDecl, TextDecl, Tick, View } from "./types.js";

/** A part's hooks. Each is handed the part's own state, and an "on" hook gives back the next one, or nothing to keep it. */
export interface PartHooks<S = any> {
  onStart?(ctx: Ctx<S>): S | void;
  onFallback?(ctx: Ctx<S>): S | void;
  /** One answer for each move the part has a say on. */
  canMove?: Record<string, (view: View<S>, move: any) => string | null>;
  onMove?: Record<string, (ctx: Ctx<S>, seat: 0, move: any) => S | void>;
  onCascade?(ctx: Ctx<S>): S | void;
  onMoveEnd?(ctx: Ctx<S>): S | void;
  onTick?(ctx: Ctx<S>, tick: Tick): S | void;
  /** One answer for each signal in the part has a say on. */
  onSignal?: Record<string, (ctx: Ctx<S>, signal: any) => S | void>;
  onTaskNeeded?(ctx: Ctx<S>): S | void;
  onTaskEnd?(ctx: Ctx<S>, ended: TaskEnded): S | void;
  listMoves?(view: View<S>): AnyMove[];
  hint?(view: View<S>): AnyMove | null;
  pointsFor?(event: Event, paid: number): number;
}

/** A setting as a part declares it. One with no default is named by the part and given its value by the puzzle. */
export type SettingNeed = Omit<SettingDecl, "default"> & { readonly default?: Setting };

export interface Part<M extends AnyMove = never, S = any> {
  /** How the part is written in a puzzle, for expand to print: its name and what it was called with. Its state is kept under the name. */
  readonly name: string;
  readonly args?: readonly unknown[];
  /** One plain line: what the part adds. It becomes part of the mechanic. */
  readonly rule: string;
  readonly settings?: readonly SettingNeed[];
  readonly pieces?: readonly PieceDecl[];
  readonly terrain?: readonly TerrainDecl[];
  readonly moves?: readonly MoveDecl[];
  readonly events?: readonly EventDecl[];
  readonly draws?: readonly DrawDecl[];
  readonly checks?: readonly CheckDecl[];
  readonly payouts?: readonly PayoutDecl[];
  readonly multipliers?: readonly MultiplierDecl[];
  readonly gauges?: readonly GaugeDecl[];
  readonly stats?: readonly StatDecl[];
  readonly tasks?: readonly TaskDecl[];
  /** The signals in it takes from outside the puzzle. */
  readonly signals?: readonly SignalDecl[];
  /** The puzzle's streak, where this part is the rule that keeps one. A puzzle has at most one. */
  readonly streak?: StreakDecl;
  /** The text keys it needs words for, such as each reason it refuses a move with. */
  readonly texts?: readonly string[];
  readonly hooks: PartHooks<S>;
  /** Only a type: the moves this part brings. */
  readonly __moves?: M;
}
/** A rules object written whole, by hand: the top rung. It gives back what it was handed, typed. */
export const defineRules = <M extends AnyMove, S = unknown>(rules: Rules<M, S>): Rules<M, S> => rules;

/** An author's own part is written the same way a stock one is. */
export const part = <M extends AnyMove = never, S = any>(p: Part<M, S>): Part<M, S> => p;

export interface BoardSpec { readonly board: Document["board"]; readonly settings: readonly SettingNeed[] }
export interface EndSpec { readonly end: EndDecl; readonly settings: readonly SettingNeed[] }
/** A setting as a puzzle writes it: a bare value is its default, and an object may bound and describe it. */
export type SettingSpec = Setting | { readonly default: Setting; readonly min?: number; readonly max?: number; readonly unit?: string; readonly description?: string; readonly group?: SettingDecl["group"] };
export interface PayoutSpec { readonly on: string | readonly string[]; readonly counts?: string; readonly growth?: PayoutDecl["growth"]; readonly cap?: number | string; readonly reads?: string; readonly description?: string }
/**
 * `by` names the setting that holds the percent, or with `index` the list that holds one for each count: the streak,
 * the cascade's step, or `{ field }`, a number the event carries.
 */
export interface MultiplierSpec { readonly scales: string | readonly string[]; readonly on?: string; readonly by: string; readonly index?: "streak" | "step" | { readonly field: string }; readonly description?: string }
export interface StreakSpec { readonly builds: string | readonly string[]; readonly when?: string; readonly counts?: "moves" | "events"; readonly grace?: number | string; readonly breaksOn?: readonly string[] }
/** One stage of a puzzle's ladder: the parts it switches on, and the bar a player clears to move past it. */
export interface StageSpec<Q extends Part<any> = Part<any>> { readonly stage: string; readonly parts: readonly Q[]; readonly advance?: StageDecl["advance"] }
export const stage = <Q extends Part<any>>(id: string, parts: readonly Q[], opts: { advance?: StageDecl["advance"] } = {}): StageSpec<Q> => ({ stage: id, parts, ...opts });
/** A stage is passed by a best round of this many points. */
export const bestRound = (threshold: number): NonNullable<StageDecl["advance"]> => ({ measure: "best-round", threshold });

interface Common {
  readonly board: BoardSpec;
  /**
   * How many kinds of piece are dealt. It becomes the setting `kinds`: write `"kinds"` to give its value among the
   * settings. Left out, the puzzle has no kinds: every piece it has is one a part declares.
   */
  readonly pieces?: number | "kinds";
  /** How the puzzle's time moves. Left out, it is still: nothing happens between moves. */
  readonly tempo?: Document["round"]["tempo"];
  readonly ends: EndSpec | readonly EndSpec[];
  /** The order the parts are asked in, by name, where it is not the order the stages list them in. */
  readonly order?: readonly string[];
  /** Numbers by name. One a part or the board already declares takes this value. Any other is the puzzle's own. */
  readonly settings?: Readonly<Record<string, SettingSpec>>;
  /** What an event is worth. An event that carries points and has no payout pays one point for each place it names. */
  readonly payouts?: Readonly<Record<string, PayoutSpec>>;
  readonly multipliers?: Readonly<Record<string, MultiplierSpec>>;
  readonly streak?: StreakSpec;
  /** How a round is judged: the score each tier starts at. A puzzle plays without it, and its rounds are then scored and never judged. */
  readonly evaluation?: Evaluation;
  /** The puzzle's biggest event, which every skin plays its beat on. A puzzle plays without it, and no skin then plays a beat. */
  readonly moment?: Moment;
  /** Asked last, after every part's own. */
  readonly pointsFor?: (event: Event, paid: number) => number;
}
/**
 * A puzzle lists its parts, all on in every round, or its stages, each switching more parts on. A part in a
 * stage is a layer: it is never asked, and nothing it declares exists, until the round's stage has reached it.
 */
export type Spec<P extends readonly Part<any>[], Q extends Part<any> = never> = Common & ({ readonly parts: P; readonly stages?: undefined } | { readonly stages: readonly StageSpec<Q>[]; readonly parts?: undefined });
type MovesOf<T> = T extends Part<infer M, any> ? M : never;
export interface Composed<M extends AnyMove = AnyMove> extends Puzzle<M> {
  readonly parts: readonly Part<any>[];
  /** The puzzle's own last word on points, as it was written: kept so the parts can be composed again with it. */
  readonly pointsFor?: (event: Event, paid: number) => number;
}

/** How parts merge. This table is the whole rule, and `explain` prints it for any puzzle. */
export const MERGE = {
  onStart: "every part, in the order listed",
  onFallback: "every part, in the order listed",
  canMove: "every part with a say on the move, in order: the first reason refuses it",
  onMove: "every part with a say on the move, in order",
  onCascade: "parts in order: the first to report anything ends the step",
  onMoveEnd: "every part, in order",
  onTick: "every part, in the order listed",
  onSignal: "every part with a say on the signal, in order",
  onTaskNeeded: "every part, in order",
  onTaskEnd: "every part, in order",
  listMoves: "every part's moves, in order",
  hint: "the first part with an answer",
  pointsFor: "each part in order, handed what the last one paid",
} as const;

/** What one part is handed: the loop's own context or view, with the part's state in place of the whole. */
const own = <T extends View>(base: T, name: string, states: Record<string, unknown>, more: PropertyDescriptorMap = {}): T => Object.create(base, { state: { get: () => states[name], enumerable: true }, ...more }) as T;

export function mergeHooks<M extends AnyMove>(all: readonly Part<any>[], last?: (event: Event, paid: number) => number, layered = false): Rules<M, Record<string, unknown>> {
  const any = (k: keyof PartHooks): boolean => all.some((p) => p.hooks[k]);
  /** The parts that are on: every one, or where the puzzle has stages, those the round's stage has reached. */
  const onAt = (view: View<unknown>): readonly Part<any>[] => (layered ? all.filter((p) => view.on(p.name)) : all);
  const statesOf = (view: View<unknown>): Record<string, unknown> => ({ ...(view.state as Record<string, unknown> | undefined) });
  /** Tells every part, in order. Each part's answer is its own next state, kept under its name. */
  const tell = (ctx: Ctx<unknown>, each: (p: Part<any>, ctx: Ctx) => unknown, untilReported = false): Record<string, unknown> | void => {
    const states = statesOf(ctx);
    let changed = false;
    for (const p of onAt(ctx)) {
      let reported = false;
      const next = each(p, own(ctx, p.name, states, { emit: { value: (...a: Parameters<Ctx["emit"]>) => ((reported = true), ctx.emit(...a)) } }));
      if (next !== undefined) (states[p.name] = next), (changed = true);
      if (untilReported && reported) break;
    }
    return changed ? states : undefined;
  };
  const pays = all.flatMap((p) => (p.hooks.pointsFor ? [p.hooks.pointsFor] : [])).concat(last ? [last] : []);
  const rules: Rules<M, Record<string, unknown>> = {
    onStart: (ctx) => tell(ctx, (p, c) => p.hooks.onStart?.(c)),
    canMove: (view, move) => {
      const states = statesOf(view);
      for (const p of onAt(view)) {
        const reason = p.hooks.canMove?.[move.move]?.(own(view, p.name, states), move);
        if (reason) return reason;
      }
      return null;
    },
    onMove: (ctx, seat, move) => tell(ctx, (p, c) => p.hooks.onMove?.[move.move]?.(c, seat, move)),
  };
  if (any("onFallback")) rules.onFallback = (ctx) => tell(ctx, (p, c) => p.hooks.onFallback?.(c));
  if (any("onCascade")) rules.onCascade = (ctx) => tell(ctx, (p, c) => p.hooks.onCascade?.(c), true);
  if (any("onMoveEnd")) rules.onMoveEnd = (ctx) => tell(ctx, (p, c) => p.hooks.onMoveEnd?.(c));
  if (any("onSignal")) rules.onSignal = (ctx, signal: AnySignal) => tell(ctx, (p, c) => p.hooks.onSignal?.[signal.signal]?.(c, signal));
  if (any("onTick")) rules.onTick = (ctx, tick) => tell(ctx, (p, c) => p.hooks.onTick?.(c, tick));
  if (any("onTaskNeeded")) rules.onTaskNeeded = (ctx) => tell(ctx, (p, c) => p.hooks.onTaskNeeded?.(c));
  if (any("onTaskEnd")) rules.onTaskEnd = (ctx, ended) => tell(ctx, (p, c) => p.hooks.onTaskEnd?.(c, ended));
  if (any("listMoves")) rules.listMoves = (view) => onAt(view).flatMap((p) => p.hooks.listMoves?.(own(view, p.name, statesOf(view))) ?? []) as M[];
  if (any("hint")) rules.hint = (view) => onAt(view).reduce<AnyMove | null>((found, p) => found ?? p.hooks.hint?.(own(view, p.name, statesOf(view))) ?? null, null) as M | null;
  if (pays.length) rules.pointsFor = (event, paid) => pays.reduce((n, f) => f(event, n), paid);
  return rules;
}

/** The reasons the loop itself refuses a move with. Every puzzle has words for them. */
export const LOOP_REASONS = ["reason.round_over", "reason.unknown_move", "reason.off_board"] as const;

/** What each reason the loop or a stock part refuses a move with is said for. */
const REASON_SAYS: Readonly<Record<string, string>> = {
  "reason.round_over": "Said when a move is made after the round has ended.",
  "reason.unknown_move": "Said when the board is sent a move the puzzle does not have.",
  "reason.off_board": "Said when a move names a place that is not on the board.",
  "reason.no_task": "Said when a task is given up and none is open.",
  "reason.side_by_side": "Said when a move is refused because the two pieces picked are not side by side.",
  "reason.no_piece": "Said when a move is refused because the place picked holds no piece.",
  "reason.same_kind": "Said when a move is refused because the two pieces picked are the same kind, so a swap would change nothing.",
  "reason.along_row": "Said when a move is refused because the two pieces picked are one above the other: a swap is made along a row.",
  "reason.along_column": "Said when a move is refused because the two pieces picked are side by side: a swap is made along a column.",
};

/**
 * A text key as the engine declares one for a puzzle written in rungs: its description read from the key, by
 * the kinds every puzzle shares, and its form. Only how to play is prose; every other is one line. A promoted
 * puzzle's document says each key's own (ADR 0140), and this is where its author starts from.
 */
export function textDecl(key: string): TextDecl {
  const [kind, id = ""] = key.split(".");
  const line = (description: string): TextDecl => ({ key, description, form: "line" });
  if (key === "name") return line("The puzzle's name, wherever it is listed or titled.");
  if (key === "how_to") return { key, description: "How to play, in a few sentences, read beside the board before a first round.", form: "prose" };
  if (REASON_SAYS[key]) return line(REASON_SAYS[key]);
  if (kind === "stage") {
    const stage = id.replace(/_intro$/, "");
    const named = stage === "full" ? "the whole puzzle, its last stage" : `the stage ${stage}`;
    return id.endsWith("_intro") ? line(`The one-line card a player reads on meeting ${named}.`) : line(`The name of ${named}, on the board's bar and in the list of stages.`);
  }
  if (kind === "piece") return /^kind_\d+$/.test(id) ? line(`The name of the piece of kind ${id.slice("kind_".length)}.`) : line(`The name of the piece ${id}.`);
  if (kind === "reason") return line(`Said when a move is refused: ${id.replace(/_/g, " ")}.`);
  if (kind === "callout" || kind === "event") return line(`Called out over the board: ${id.replace(/_/g, " ")}.`);
  if (kind === "stat") return line(`The label of the stat ${id} on the result card.`);
  if (kind === "gauge") return line(`The label of the gauge ${id}.`);
  if (kind === "control") return line(`The label of the control ${id}.`);
  return line("A text of the puzzle's own.");
}

function gather<T extends { id: string }>(what: string, sources: readonly (readonly [string, readonly T[] | undefined])[]): T[] {
  const by = new Map<string, string>();
  const out: T[] = [];
  for (const [from, list] of sources) {
    for (const item of list ?? []) {
      const other = by.get(item.id);
      if (other) throw new Error(`${what} "${item.id}" is declared by both ${other} and ${from}`);
      by.set(item.id, from);
      out.push(item);
    }
  }
  return out;
}

const list = <T>(x: T | readonly T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? [...x] : [x as T]);

/** What is wrong with a document's shape, with what it declares, its history and its scoring, or nothing. Every id it names must be one the puzzle has. */
export function documentProblem(doc: Document): string | null {
  // Its shape first: everything below reads it as a document (ADR 0145).
  const off = shapeProblems(doc);
  if (off.length > 0) return off[0]!;
  // A version with no line in the history is a change nobody was told of (ADR 0079).
  if (!Array.isArray(doc.history) || !doc.history.some((h) => h.version === doc.version)) return `its history has no line for version ${doc.version}`;
  const settings = doc.settings.map((s) => s.id);
  const event = (id: string): EventDecl | undefined => doc.events.find((e) => e.id === id);
  const typed = (id: string, type: SettingDecl["type"]): boolean => doc.settings.find((s) => s.id === id)?.type === type;
  const named = (what: string, text: string, extra?: string): string | null => {
    const { events, when } = eventsNamed(text);
    const ids = events === "every" ? doc.events.map((e) => e.id) : events;
    for (const id of ids) if (!event(id)) return `${what} names the event ${id}, which the puzzle does not have`;
    for (const w of [when, extra ?? null]) {
      if (!w) continue;
      for (const id of events === "every" ? [] : ids) {
        const wrong = whenProblem(w, Object.keys(event(id)!.fields), settings);
        if (wrong) return `${what}: ${wrong}`;
      }
    }
    return null;
  };
  for (const p of doc.payouts) {
    const what = `payout ${p.id}`;
    for (const id of p.on) {
      const e = event(id);
      if (!e) return `${what} pays on the event ${id}, which the puzzle does not have`;
      if (!Object.values(e.fields).includes("points")) return `${what} pays on the event ${id}, which carries no points`;
      if (p.growth !== "flat" && !["number", "places"].includes(e.fields[p.counts ?? ""] ?? "")) return `${what} counts ${p.counts}, which is no number or places of the event ${id}`;
    }
    for (const id of p.reads) if (!typed(id, p.growth === "stepped" ? "list" : "whole")) return `${what} reads ${id}, which is no ${p.growth === "stepped" ? "list" : "whole number"} among the settings`;
    if (p.growth === "stepped" && p.reads.length === 0) return `${what} is stepped, so it reads a list`;
  }
  for (const m of doc.multipliers) {
    const what = `multiplier ${m.id}`;
    for (const id of m.scales) if (!doc.payouts.some((p) => p.id === id)) return `${what} scales the payout ${id}, which the puzzle does not have`;
    const wrong = named(what, m.on);
    if (wrong) return wrong;
    if ("percent" in m.by ? !typed(m.by.percent, "whole") : !typed(m.by.table, "list")) return `${what} reads ${"percent" in m.by ? `${m.by.percent}, which is no whole number` : `${m.by.table}, which is no list`} among the settings`;
    if ("index" in m.by && m.by.index === "streak" && !doc.streak) return `${what} is indexed by the streak, and the puzzle declares none`;
    if ("index" in m.by && m.by.index === "step" && !doc.events.some((e) => e.step)) return `${what} is indexed by the step, and no event of the puzzle counts as one`;
    if ("field" in m.by) {
      const field = m.by.field;
      const on = new Set(doc.payouts.filter((p) => m.scales.includes(p.id)).flatMap((p) => p.on));
      const lacking = doc.events.find((e) => on.has(e.id) && e.fields[field] !== "number");
      if (lacking) return `${what} is indexed by the field ${field}, and the event ${lacking.id} carries no such number`;
    }
  }
  if (doc.streak) {
    const wrong = named("the streak", doc.streak.builds.event, doc.streak.builds.when);
    if (wrong) return wrong;
    if (doc.streak.counts === "events" && doc.streak.grace !== 0) return "the streak counts events, which have no misses, and so takes no grace";
    if (typeof doc.streak.grace === "string" && !typed(doc.streak.grace, "whole")) return `the streak's grace reads ${doc.streak.grace}, which is no whole number among the settings`;
    for (const id of doc.streak.breaksOn) if (!event(id)) return `the streak breaks on the event ${id}, which the puzzle does not have`;
  }
  if (doc.moment) {
    const { moment } = doc;
    const wrong = named("the moment", moment.event, moment.when);
    if (wrong) return wrong;
    if (!["number", "places"].includes(event(moment.event)!.fields[moment.size] ?? "")) return `the moment's size is ${moment.size}, which is no number or places of the event ${moment.event}`;
    if (typeof moment.most === "string" ? !typed(moment.most, "whole") : !(Number.isInteger(moment.most) && moment.most >= 1)) return `the moment's most is ${moment.most}, which is no whole number, and no whole number among the settings`;
  }
  const givers = new Set<string>();
  for (const k of doc.tasks) {
    const what = `task ${k.id}`;
    if (k.ends.length === 0 || new Set(k.ends).size !== k.ends.length) return `${what} ends ${k.ends.length === 0 ? "in no way" : "one way twice"}`;
    if (k.ends.includes("given-up") !== (k.control !== undefined)) return k.control === undefined ? `${what} may be given up, and names no control that gives it up` : `${what} names the control ${k.control}, and is never given up`;
    if (k.control !== undefined) {
      const control = doc.controls.find((c) => c.id === k.control);
      if (!control) return `${what} is given up with the control ${k.control}, which the puzzle does not have`;
      if (control.move === "none") return `${what} is given up with the control ${k.control}, which is a switch and makes no move`;
      if (givers.has(control.move)) return `${what} is given up with the control ${k.control}, whose move gives another task up`;
      givers.add(control.move);
      if (!doc.texts.some((x) => x.key === "reason.no_task")) return `${what} may be given up, and the puzzle has no text reason.no_task to say when none is open`;
    }
    if (k.ends.includes("out-of-time") !== (k.setting !== undefined)) return k.setting === undefined ? `${what} may run out of time, and names no setting that times it` : `${what} names the setting ${k.setting}, and never runs out of time`;
    if (k.setting !== undefined && !typed(k.setting, "whole")) return `${what} is timed by ${k.setting}, which is no whole number among the settings`;
    if ((k.graded !== "none") !== (k.steps !== undefined)) return k.steps === undefined ? `${what} is graded by ${k.graded}, and names no list that says what each grade takes` : `${what} names the list ${k.steps}, and is not graded`;
    if (k.steps !== undefined && !typed(k.steps, "list")) return `${what} reads ${k.steps} for its grades, which is no list among the settings`;
    if (k.graded !== "none" && k.grades.length < 2) return `${what} is graded by ${k.graded}, and has fewer than two grades`;
    // A task the loop grades, or ends itself, is reported on an event of the task's own id.
    if (k.graded !== "none" || k.ends.some((e) => e !== "done")) {
      const e = event(k.id);
      if (!e) return `${what} is ${k.graded !== "none" ? "graded" : "ended by the loop"}, and the puzzle has no event ${k.id} to report it on`;
      if (k.graded !== "none" && e.fields.grade !== "number") return `${what} is graded, and the event ${k.id} carries no number named grade`;
    }
  }
  if (doc.evaluation) {
    const { tierStarts: t, paceWindowSeconds } = doc.evaluation;
    const starts = [t.steady, t.sharp, t.masterful, t.legendary];
    if (!starts.every((n, i) => Number.isInteger(n) && n > (starts[i - 1] ?? 0))) return "the tier starts are whole numbers that rise: steady, then sharp, then masterful, then legendary";
    if (!(Number.isInteger(paceWindowSeconds) && paceWindowSeconds >= 1)) return "pace is read over a whole number of seconds";
  }
  if (doc.pieces.some((x) => x.id === "unseen")) return "a piece is named unseen, which is what a piece a seat may not see is shown as";
  // The five lists the shape kept empty until ADR 0165: what each names is the puzzle's own.
  for (const z of doc.zones) {
    if (typeof z.holds === "string" ? !typed(z.holds, "whole") : !(Number.isInteger(z.holds) && z.holds >= 1)) return `zone ${z.id} holds ${z.holds}, which is no whole number of pieces, and no whole number among the settings`;
    const each = z.each ?? "round";
    if (z.seenBy === "seat" && each !== "seat") return `zone ${z.id} is seen by its seat, so it must be one a seat`;
    if (z.seenBy === "side" && each === "round") return `zone ${z.id} is seen by its side, so it must be one a seat or a side`;
  }
  for (const r of doc.relations) {
    const what = `the relation ${r.is} on ${r.a}`;
    if (!typed(r.a, r.is === "ascending" ? "list" : "whole")) return `${what} holds for ${r.a}, which is no ${r.is === "ascending" ? "list" : "whole number"} among the settings`;
    if ((r.is === "at-most" || r.is === "below") && !typed(r.b, "whole")) return `${what} is held against ${r.b}, which is no whole number among the settings`;
    if ((r.is === "at-most" || r.is === "below") && r.a === r.b) return `${what} is held against itself`;
  }
  for (const b of doc.deal.bounds) {
    if (!typed(b.setting, "whole")) return `a bound's cap is ${b.setting}, which is no whole number among the settings`;
    const draw = doc.deal.draws.find((d) => d.id === b.caps);
    if (!draw) return `the bound ${b.setting} caps the draw ${b.caps}, which the puzzle does not have`;
    // The loop holds a bound on what a draw gives evenly (ADR 0173). A bag or a pick gives from a list, and has no number to cap.
    if (draw.by === "bag" || draw.by === "pick") return `the bound ${b.setting} caps the draw ${b.caps}, which gives from a ${draw.by === "bag" ? "bag" : "list"}, and has no number to cap`;
  }
  const letters = new Set<string>();
  for (const c of doc.controls) {
    const what = `control ${c.id}`;
    if (c.move !== "none") {
      const move = doc.moves.find((m) => m.id === c.move);
      if (!move) return `${what} makes the move ${c.move}, which the puzzle does not have`;
      if (Object.values(move.fields).some((f) => f === "place" || f === "places")) return `${what} makes the move ${c.move}, which carries a place, and a control points at none`;
      // A button says nothing but that it was used (ADR 0173), so the move it makes carries nothing.
      const [field] = Object.keys(move.fields);
      if (field !== undefined) return `${what} makes the move ${c.move}, which carries ${field}, and a control gives a move nothing to carry`;
    }
    const key = c.key.toUpperCase();
    if (!/^[A-Z]$/.test(key)) return `${what} has the key ${c.key}, which is no one letter`;
    if ("WASDQEF".includes(key)) return `${what} has the key ${key}, which the shared scheme uses`;
    if (doc.board.shape === "grid" && doc.board.touch === 8 && "ZC".includes(key)) return `${what} has the key ${key}, which moves the cursor on a grid whose cells touch on eight`;
    if (letters.has(key)) return `${what} has the key ${key}, which another control uses`;
    letters.add(key);
  }
  for (const [what, list] of [["zone", doc.zones], ["control", doc.controls], ["signal", [...doc.signals.in, ...doc.signals.out]]] as const) {
    const seen = new Set<string>();
    for (const { id } of list) {
      if (seen.has(id)) return `two ${what}s are named ${id}`;
      seen.add(id);
    }
  }
  return null;
}

/**
 * What a round's settings break of the relations the document declares (ADR 0165), or null. Every host holds a
 * round's settings to them before it starts, with each setting's own bounds, so every host refuses the same
 * settings. A setting left out is read at its default.
 */
export function relationProblem(doc: Document, settings: Readonly<Record<string, Setting | undefined>> = {}): string | null {
  const of = (id: string): Setting | undefined => settings[id] ?? doc.settings.find((s) => s.id === id)?.default;
  const cells = (): number | null => {
    const sides = doc.board.shape === "grid" ? [of(doc.board.width), of(doc.board.height)] : [of(doc.board.rings), of(doc.board.sectors)];
    return typeof sides[0] === "number" && typeof sides[1] === "number" ? sides[0] * sides[1] : null;
  };
  for (const r of doc.relations) {
    const a = of(r.a);
    if (r.is === "ascending") {
      if (Array.isArray(a) && a.some((n, i) => i > 0 && typeof n === "number" && typeof a[i - 1] === "number" && n < (a[i - 1] as number))) return `${r.a} falls from one entry to the next, and must never fall`;
      continue;
    }
    if (typeof a !== "number") continue;
    if (r.is === "fits") {
      const most = cells();
      if (most !== null && a > most) return `${r.a} is ${a}, and the board has ${most} cells`;
      continue;
    }
    const b = of(r.b);
    if (typeof b !== "number") continue;
    if (r.is === "at-most" && a > b) return `${r.a} is ${a}, and must be at most ${r.b}, which is ${b}`;
    if (r.is === "below" && a >= b) return `${r.a} is ${a}, and must be below ${r.b}, which is ${b}`;
  }
  return null;
}

export function puzzle<const P extends readonly Part<any>[], Q extends Part<any> = never>(id: string, spec: Spec<P, Q>): Composed<MovesOf<P[number] | Q>> {
  const staged = spec.stages;
  const listed: readonly Part<any>[] = staged ? staged.flatMap((x) => x.parts) : spec.parts!;
  if (staged) {
    const twice = listed.find((p, i) => listed.findIndex((q) => q.name === p.name) !== i);
    if (twice) throw new Error(`${id}: the part ${twice.name} is in two stages. Each part is switched on by exactly one`);
    if (staged.at(-1)?.stage !== "full") throw new Error(`${id}: the last stage of a ladder is the whole puzzle, and is called full`);
  }
  for (const name of spec.order ?? []) if (!listed.some((p) => p.name === name)) throw new Error(`${id}: the order names ${name}, which is no part of the puzzle`);
  const place = (p: Part<any>): number => (spec.order?.includes(p.name) ? spec.order.indexOf(p.name) : (spec.order?.length ?? 0) + listed.indexOf(p));
  const parts = [...listed].sort((a, b) => place(a) - place(b));
  const from = <K extends "settings" | "pieces" | "terrain" | "moves" | "events" | "draws" | "checks" | "payouts" | "multipliers" | "gauges" | "stats" | "tasks" | "signals">(k: K) => parts.map((p) => [p.name, p[k]] as const);
  const ends = list(spec.ends);
  const kinds: SettingNeed = { id: "kinds", type: "whole", ...(spec.pieces === "kinds" ? {} : { default: spec.pieces }), min: 2, max: 8, description: "kinds of piece dealt", group: "board" };
  const needs = gather<SettingNeed>("setting", [["the board", spec.board.settings], ["the pieces", spec.pieces === undefined ? [] : [kinds]], ...ends.map((e) => [`the ending ${e.end.id}`, e.settings] as const), ...from("settings")]);
  const given = spec.settings ?? {};
  const written = (v: SettingSpec): Exclude<SettingSpec, Setting> => (typeof v === "object" && !Array.isArray(v) ? (v as Exclude<SettingSpec, Setting>) : { default: v as Setting });
  const settings: SettingDecl[] = needs.map((need) => {
    const made = { ...need, ...(need.id in given ? written(given[need.id]!) : {}) };
    if (made.default === undefined) throw new Error(`${id}: the setting ${need.id} has no value. Give it one among the settings`);
    return made as SettingDecl;
  });
  for (const [name, v] of Object.entries(given)) {
    if (needs.some((n) => n.id === name)) continue;
    const w = written(v);
    settings.push({ id: name, type: typeof w.default === "boolean" ? "flag" : typeof w.default === "number" ? "whole" : Array.isArray((w.default as readonly unknown[])[0]) ? "maps" : "list", description: name, group: "scoring", ...w });
  }
  const pieces = gather<PieceDecl>("piece", [["the pieces", spec.pieces === undefined ? [] : [{ id: "kind", family: "kinds" }]], ...from("pieces")]);
  const terrain = gather<TerrainDecl>("terrain", from("terrain"));
  const moves = gather<MoveDecl>("move", from("moves"));
  const events = gather<EventDecl>("event", from("events"));
  const draws = gather<DrawDecl>("draw", from("draws"));
  const checks = gather<CheckDecl>("check", from("checks"));
  const mine: PayoutDecl[] = Object.entries(spec.payouts ?? {}).map(([name, p]) => ({ id: name, description: p.description ?? name, on: list(p.on), ...(p.counts ? { counts: p.counts } : {}), growth: p.growth ?? (p.counts ? "linear" : "flat"), ...(p.cap === undefined ? {} : { cap: p.cap }), reads: list(p.reads) }));
  const payouts = gather<PayoutDecl>("payout", [...from("payouts"), ["the puzzle", mine]]);
  // The default scoring: an event that carries points and has no payout pays one for each place it names.
  for (const e of events) {
    const places = Object.entries(e.fields).find(([, t]) => t === "places")?.[0];
    if (!places || !Object.values(e.fields).includes("points") || payouts.some((p) => p.on.includes(e.id))) continue;
    if (payouts.some((p) => p.id === e.id)) continue;
    payouts.push({ id: e.id, description: `one point for each piece of a ${e.id}`, on: [e.id], counts: places, growth: "linear", reads: [] });
  }
  const scaled: MultiplierDecl[] = Object.entries(spec.multipliers ?? {}).map(([name, m]) => {
    const scales = list(m.scales);
    // Left unsaid, a multiplier applies on every event its payouts pay on.
    const on = m.on ?? [...new Set(payouts.filter((p) => scales.includes(p.id)).flatMap((p) => p.on))].join(" or ");
    return { id: name, description: m.description ?? name, scales, on, by: !m.index ? { percent: m.by } : typeof m.index === "string" ? { table: m.by, index: m.index } : { table: m.by, index: "field", field: m.index.field } };
  });
  const multipliers = gather<MultiplierDecl>("multiplier", [...from("multipliers"), ["the puzzle", scaled]]);
  const gauges = gather<GaugeDecl>("gauge", from("gauges"));
  const stats = gather<StatDecl>("stat", from("stats"));
  const tasks = gather<TaskDecl>("task", from("tasks"));
  const signals = gather<SignalDecl>("signal", from("signals"));
  const streaks = [...parts.flatMap((p) => (p.streak ? [[p.name, p.streak] as const] : [])), ...(spec.streak ? [["the puzzle", { builds: { event: list(spec.streak.builds).join(" or "), ...(spec.streak.when ? { when: spec.streak.when } : {}) }, ...(spec.streak.counts ? { counts: spec.streak.counts } : {}), grace: spec.streak.grace ?? 0, breaksOn: [...(spec.streak.breaksOn ?? [])] } satisfies StreakDecl] as const] : [])];
  if (streaks.length > 1) throw new Error(`${id}: a puzzle has at most one streak, and both ${streaks[0]![0]} and ${streaks[1]![0]} declare one`);
  const streak: StreakDecl | undefined = streaks[0]?.[1];
  if (moves.length === 0) throw new Error(`${id} has no move: add a part that brings one`);
  if (ends.length === 0) throw new Error(`${id} has no ending: give it one`);
  const mechanic = parts.map((p) => p.rule).join("; ");
  const rules = mergeHooks<MovesOf<P[number] | Q>>(parts, spec.pointsFor, Boolean(staged));
  const ids = (list: readonly { id: string }[] | undefined): string[] => (list ?? []).map((x) => x.id);
  /** What a part brings as a layer: everything it declares, by what it is. The default payout of an event it brings is its too. */
  const brings = (p: Part<any>): Record<string, string[]> => {
    const events = ids(p.events);
    const all: Record<string, string[]> = { draws: ids(p.draws), pieces: ids(p.pieces), events, settings: ids(p.settings), gauges: ids(p.gauges), stats: ids(p.stats), payouts: [...ids(p.payouts), ...payouts.filter((x) => events.includes(x.id) && !ids(p.payouts).includes(x.id) && !mine.includes(x)).map((x) => x.id)], multipliers: ids(p.multipliers), tasks: ids(p.tasks) };
    return Object.fromEntries(Object.entries(all).filter(([, v]) => v.length > 0));
  };
  const layers: LayerDecl[] = staged
    ? listed.map((p) => ({ id: p.name, rule: p.rule, brings: brings(p) }))
    : [{ id: "full", rule: mechanic, brings: { draws: ids(draws), pieces: ids(pieces), events: ids(events), settings: ids(settings), payouts: ids(payouts), ...(multipliers.length ? { multipliers: ids(multipliers) } : {}) } }];
  const ladder: StageDecl[] = staged ? staged.map((x) => ({ stage: x.stage, adds: x.parts.map((p) => p.name), ...(x.advance ? { advance: x.advance } : {}) })) : [{ stage: "full", adds: ["full"] }];
  const kindsMost = spec.pieces === undefined ? 0 : (settings.find((s) => s.id === "kinds")!.max ?? 8);
  const document: Document = {
    id,
    version: "0.1",
    history: [{ version: "0.1", description: "First version" }],
    mechanic: mechanic[0]!.toUpperCase() + mechanic.slice(1),
    verb: moves[0]!.id,
    round: { tempo: spec.tempo ?? { kind: "still" }, ends: ends.map((e) => e.end), logLimit: 1000 },
    board: spec.board.board,
    terrain,
    zones: [],
    settings,
    relations: [],
    deal: { draws, checks, bounds: [] },
    layers,
    ladder,
    signals: { in: signals, out: [] },
    pieces,
    moves,
    controls: [],
    events,
    payouts,
    multipliers,
    ...(streak ? { streak } : {}),
    tasks,
    gauges,
    stats,
    ...(spec.evaluation ? { evaluation: spec.evaluation } : {}),
    ...(spec.moment ? { moment: spec.moment } : {}),
    texts: ["name", "how_to", ...ladder.flatMap((x) => [`stage.${x.stage}`, `stage.${x.stage}_intro`]), ...Array.from({ length: kindsMost }, (_, i) => `piece.kind_${i + 1}`), ...pieces.filter((p) => !p.family).map((p) => `piece.${p.id}`), ...LOOP_REASONS, ...gather("text", parts.map((p) => [p.name, (p.texts ?? []).map((id) => ({ id }))] as const)).map((x) => x.id)].map(textDecl),
    teaching: { preview: false, hint: Boolean(rules.listMoves || rules.hint) },
  };
  const wrong = documentProblem(document);
  if (wrong) throw new Error(`${id}: ${wrong}`);
  return { document, rules, parts, ...(spec.pointsFor ? { pointsFor: spec.pointsFor } : {}) };
}
