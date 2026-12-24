import { whenProblem, type Document } from "@openseas/puzzle";

/**
 * The document with one of its own fixed choices changed (ADR 0146 decision 3, ADR 0157): a closed choice of the
 * shape, a flag, or a whole number the document holds itself. Each gives back a document of the same shape, with
 * every other key as it was, and the same document where nothing would change. None adds, removes or renames a
 * declaration.
 */

type Tempo = Document["round"]["tempo"];
type Gesture = Document["moves"][number]["gesture"];

/** The tick a round is given when it is first set ticking. */
export const FIRST_TICK_MS = 200;

/** A whole number of at least one, or null for anything else: what a tick and a log cap may be. */
export const wholeFrom = (text: string): number | null => (/^\d+$/.test(text.trim()) && Number(text) >= 1 ? Number(text) : null);

/** The tempo set still or ticking. A round set ticking again keeps no tick from before: it starts at `tickMs`. */
export function withTempo(doc: Document, kind: Tempo["kind"], tickMs: number = FIRST_TICK_MS): Document {
  if (doc.round.tempo.kind === kind) return doc;
  return { ...doc, round: { ...doc.round, tempo: kind === "ticking" ? { kind, tickMs } : { kind } } };
}

/** How long a tick of a ticking round is. A still round has none. */
export function withTick(doc: Document, tickMs: number): Document {
  const tempo = doc.round.tempo;
  if (tempo.kind !== "ticking" || tempo.tickMs === tickMs) return doc;
  return { ...doc, round: { ...doc.round, tempo: { kind: "ticking", tickMs } } };
}

/** What one ending counts: a budget of moves, or the clock. */
export function withEnding(doc: Document, id: string, by: Document["round"]["ends"][number]["by"]): Document {
  if (!doc.round.ends.some((e) => e.id === id && e.by !== by)) return doc;
  return { ...doc, round: { ...doc.round, ends: doc.round.ends.map((e) => (e.id === id ? { ...e, by } : e)) } };
}

/** The most entries one round's log may hold. */
export const withLogLimit = (doc: Document, logLimit: number): Document => (doc.round.logLimit === logLimit ? doc : { ...doc, round: { ...doc.round, logLimit } });

/** The move the puzzle is built around: one of its own moves, and nothing else. */
export const withVerb = (doc: Document, verb: string): Document => (doc.verb === verb || !doc.moves.some((m) => m.id === verb) ? doc : { ...doc, verb });

/** The gesture that makes one move. */
export function withGesture(doc: Document, id: string, gesture: Gesture): Document {
  if (!doc.moves.some((m) => m.id === id && m.gesture !== gesture)) return doc;
  return { ...doc, moves: doc.moves.map((m) => (m.id === id ? { ...m, gesture } : m)) };
}

/** What the puzzle offers a player who is learning. */
export function withTeaching(doc: Document, patch: Partial<Document["teaching"]>): Document {
  const teaching = { ...doc.teaching, ...patch };
  return teaching.preview === doc.teaching.preview && teaching.hint === doc.teaching.hint ? doc : { ...doc, teaching };
}

/**
 * The board's shape changed between a grid and rings. The two numbers that size one size the other: a grid's width
 * is the rings' sectors and its height the rings, so the board is as many cells either way. A grid made from rings
 * is touched four ways and has no rim.
 */
export function withShape(doc: Document, shape: Document["board"]["shape"]): Document {
  const b = doc.board;
  if (b.shape === shape) return doc;
  if (b.shape === "grid") return { ...doc, board: { shape: "rings", rings: b.height, sectors: b.width } };
  return { ...doc, board: { shape: "grid", width: b.sectors, height: b.rings, touch: 4, rim: false } };
}

/** How many ways a grid's cell is touched, and whether it has a rim. Rings have neither. */
export function withGrid(doc: Document, patch: { touch?: 4 | 8; rim?: boolean }): Document {
  const b = doc.board;
  if (b.shape !== "grid") return doc;
  const next = { ...b, ...patch };
  return next.touch === b.touch && next.rim === b.rim ? doc : { ...doc, board: next };
}

/**
 * The lists a chapter adds to, renames in and removes from (ADR 0158). What names a declaration, and what a rename and
 * a remove do to it, is `refs.ts`; here is what a new one starts as, and the parts of one that are lists themselves:
 * a move's and an event's fields, what an event does on the board and its marks, and a terrain's or a piece's states.
 */

type Listed = "move" | "event" | "ending" | "terrain" | "piece" | "draw" | "check" | "payout" | "multiplier" | "task" | "gauge" | "stat" | "zone" | "control" | "signal" | "signal_out";
/** The kinds that hold a line saying what they are. */
export type Described = "move" | "event" | "draw" | "check" | "payout" | "multiplier" | "task" | "gauge" | "stat" | "signal" | "signal_out";
type Field = Document["events"][number]["fields"][string];
type Change = NonNullable<Document["events"][number]["changes"]>[number];

/**
 * The events a multiplier, a streak or the moment is read on. The document names them as ids joined by `or`, or
 * `every`, with an optional `when <condition>` after them.
 */
export function eventsIn(text: string): { readonly events: readonly string[]; readonly every: boolean; readonly when: string | null } {
  const [names = "", ...when] = text.split(/\s+when\s+/);
  const list = names.trim().split(/\s+or\s+/);
  const every = list.length === 1 && list[0] === "every";
  return { events: every ? [] : list, every, when: when.length > 0 ? when.join(" when ") : null };
}
const eventsText = (events: readonly string[], when: string | null): string => `${events.join(" or ")}${when === null ? "" : ` when ${when}`}`;
/** Whether such a text names an event by its id. */
export const namesEvent = (text: string, id: string): boolean => eventsIn(text).events.includes(id);
/** Such a text with one event renamed. */
export function withEventRenamed(text: string, id: string, to: string): string {
  const { events, every, when } = eventsIn(text);
  return every || !events.includes(id) ? text : eventsText(events.map((e) => (e === id ? to : e)), when);
}
/** Such a text with one event switched in or out, in the order the document declares them. The same text where it would name none. */
export function withEventSwitched(text: string, all: readonly string[], id: string, on: boolean): string {
  const { events, when } = eventsIn(text);
  if (events.includes(id) === on) return text;
  const next = all.filter((e) => (e === id ? on : events.includes(e)));
  return next.length === 0 ? text : eventsText(next, when);
}

/** The whole settings of a document: what an ending may read. */
export const wholeSettings = (doc: Document): string[] => doc.settings.filter((s) => s.type === "whole").map((s) => s.id);

/** The events a payout may pay on: the ones that carry points. */
export const paying = (doc: Document): string[] => doc.events.filter((e) => Object.values(e.fields).includes("points")).map((e) => e.id);

/** The tries a new check is given. */
export const FIRST_TRIES = 10;

/** A name as a field or a state is spelled: a small letter, then letters, digits and underscores. */
export const nameProblem = (taken: readonly string[], name: string): "empty" | "shape" | "taken" | null => (name === "" ? "empty" : !/^[a-z][a-zA-Z0-9_]*$/.test(name) || name.length > 40 ? "shape" : taken.includes(name) ? "taken" : null);

/**
 * The document with a new declaration at the foot of its list, as the shape's defaults make one: a move made by a
 * tap, an event that carries nothing, an ending on a budget that reads the first whole setting, a terrain and a piece
 * with no state, a draw of a kind, evenly, at the start, a check that covers nothing yet, a flat payout on the first
 * event that carries points, a multiplier that scales the first payout by the first whole setting, and a task, a gauge
 * and a stat with nothing but their id. The id is the caller's to have checked. Null where the document lacks what a
 * new one must name: a whole setting for an ending, an event with points for a payout, a payout and a whole setting
 * for a multiplier.
 */
export function added(doc: Document, kind: Listed, id: string): Document | null {
  if (kind === "move") return { ...doc, moves: [...doc.moves, { id, description: "", gesture: "tap", fields: {} }] };
  if (kind === "event") return { ...doc, events: [...doc.events, { id, description: "", fields: {} }] };
  if (kind === "terrain") return { ...doc, terrain: [...doc.terrain, { id }] };
  if (kind === "piece") return { ...doc, pieces: [...doc.pieces, { id }] };
  if (kind === "draw") return { ...doc, deal: { ...doc.deal, draws: [...doc.deal.draws, { id, description: "", gives: "kind", by: "even", when: "start", reads: [] }] } };
  if (kind === "check") return { ...doc, deal: { ...doc.deal, checks: [...doc.deal.checks, { id, description: "", draws: [], tries: FIRST_TRIES, fallback: "" }] } };
  if (kind === "task") return { ...doc, tasks: [...doc.tasks, { id, description: "", open: 1, ends: ["done"], graded: "none", grades: [] }] };
  if (kind === "gauge") return { ...doc, gauges: [...doc.gauges, { id, description: "" }] };
  if (kind === "stat") return { ...doc, stats: [...doc.stats, { id, description: "" }] };
  if (kind === "zone") return { ...doc, zones: [...doc.zones, { id, holds: 1, player: "watches" }] };
  if (kind === "control") {
    const key = freeKey(doc);
    return key === null ? null : { ...doc, controls: [...doc.controls, { id, move: "none", key }] };
  }
  if (kind === "signal") return { ...doc, signals: { ...doc.signals, in: [...doc.signals.in, { id, description: "", type: "number", when: "on-change" }] } };
  if (kind === "signal_out") return { ...doc, signals: { ...doc.signals, out: [...doc.signals.out, { id, description: "", type: "number", when: "on-change" }] } };
  if (kind === "payout") {
    const on = paying(doc)[0];
    return on === undefined ? null : { ...doc, payouts: [...doc.payouts, { id, description: "", on: [on], growth: "flat", reads: [] }] };
  }
  if (kind === "multiplier") {
    const scales = doc.payouts[0];
    const percent = wholeSettings(doc)[0];
    return !scales || percent === undefined ? null : { ...doc, multipliers: [...doc.multipliers, { id, description: "", scales: [scales.id], on: scales.on.join(" or "), by: { percent } }] };
  }
  const setting = wholeSettings(doc)[0];
  return setting === undefined ? null : { ...doc, round: { ...doc.round, ends: [...doc.round.ends, { id, by: "budget", setting }] } };
}

/**
 * The id a declaration had when merged, where it has only been renamed since: the merged list holds another id in its
 * place, and that id is nowhere in the list now. Undefined for one that is as merged, new, or moved.
 */
export function wasNamed(doc: Document, merged: Document | null | undefined, kind: Listed, id: string): string | undefined {
  if (!merged) return undefined;
  const then = listOf(merged, kind);
  const now = listOf(doc, kind);
  if (then.some((x) => x.id === id)) return undefined;
  const old = then[now.findIndex((x) => x.id === id)]?.id;
  return old !== undefined && !now.some((x) => x.id === old) ? old : undefined;
}

/** The list of a document a kind is declared in, read and written. */
function listOf(doc: Document, kind: Listed): readonly { readonly id: string }[] {
  if (kind === "draw") return doc.deal.draws;
  if (kind === "check") return doc.deal.checks;
  if (kind === "payout") return doc.payouts;
  if (kind === "multiplier") return doc.multipliers;
  if (kind === "task") return doc.tasks;
  if (kind === "gauge") return doc.gauges;
  if (kind === "stat") return doc.stats;
  if (kind === "zone") return doc.zones;
  if (kind === "control") return doc.controls;
  if (kind === "signal") return doc.signals.in;
  if (kind === "signal_out") return doc.signals.out;
  return kind === "move" ? doc.moves : kind === "event" ? doc.events : kind === "ending" ? doc.round.ends : kind === "terrain" ? doc.terrain : doc.pieces;
}
function withList(doc: Document, kind: Listed, list: readonly unknown[]): Document {
  if (kind === "move") return { ...doc, moves: list as Document["moves"] };
  if (kind === "event") return { ...doc, events: list as Document["events"] };
  if (kind === "ending") return { ...doc, round: { ...doc.round, ends: list as Document["round"]["ends"] } };
  if (kind === "terrain") return { ...doc, terrain: list as Document["terrain"] };
  if (kind === "draw") return { ...doc, deal: { ...doc.deal, draws: list as Document["deal"]["draws"] } };
  if (kind === "check") return { ...doc, deal: { ...doc.deal, checks: list as Document["deal"]["checks"] } };
  if (kind === "payout") return { ...doc, payouts: list as Document["payouts"] };
  if (kind === "multiplier") return { ...doc, multipliers: list as Document["multipliers"] };
  if (kind === "task") return { ...doc, tasks: list as Document["tasks"] };
  if (kind === "gauge") return { ...doc, gauges: list as Document["gauges"] };
  if (kind === "stat") return { ...doc, stats: list as Document["stats"] };
  if (kind === "zone") return { ...doc, zones: list as Document["zones"] };
  if (kind === "control") return { ...doc, controls: list as Document["controls"] };
  if (kind === "signal") return { ...doc, signals: { ...doc.signals, in: list as Document["signals"]["in"] } };
  if (kind === "signal_out") return { ...doc, signals: { ...doc.signals, out: list as Document["signals"]["out"] } };
  return { ...doc, pieces: list as Document["pieces"] };
}

/** One declaration as the document holds it, and where in its list. */
export function declared(doc: Document, kind: Listed, id: string): { readonly decl: unknown; readonly index: number } | null {
  const index = listOf(doc, kind).findIndex((x) => x.id === id);
  return index < 0 ? null : { decl: listOf(doc, kind)[index], index };
}

/** The key of a layer's `brings` each kind is listed under. */
const BROUGHT: Readonly<Record<Listed, string>> = { move: "moves", event: "events", ending: "endings", terrain: "terrain", piece: "pieces", draw: "draws", check: "checks", payout: "payouts", multiplier: "multipliers", task: "tasks", gauge: "gauges", stat: "stats", zone: "zones", control: "controls", signal: "signals", signal_out: "signals" };

/** The layers that bring a declaration, and where in each one's list: what a remove takes with it. */
export function broughtBy(doc: Document, kind: Listed, id: string): { readonly layer: string; readonly index: number }[] {
  return doc.layers.flatMap((l) => {
    const index = (l.brings[BROUGHT[kind]] ?? []).indexOf(id);
    return index < 0 ? [] : [{ layer: l.id, index }];
  });
}

/** A declaration put back where it was removed from, and into the layers that brought it, unless its id has been taken since. */
export function restored(doc: Document, kind: Listed, decl: unknown, index: number, brought: readonly { readonly layer: string; readonly index: number }[] = []): Document {
  const list = listOf(doc, kind);
  const id = (decl as { id: string }).id;
  if (list.some((x) => x.id === id)) return doc;
  const into = <T,>(of: readonly T[], it: T, at: number): T[] => [...of.slice(0, Math.min(at, of.length)), it, ...of.slice(Math.min(at, of.length))];
  const layers = doc.layers.map((l) => {
    const was = brought.find((b) => b.layer === l.id);
    const ids = l.brings[BROUGHT[kind]] ?? [];
    return was && !ids.includes(id) ? { ...l, brings: { ...l.brings, [BROUGHT[kind]]: into(ids, id, was.index) } } : l;
  });
  return withList(brought.length > 0 ? { ...doc, layers } : doc, kind, into(list, decl, index));
}

const patched = <T extends { id: string }>(list: readonly T[], id: string, change: (it: T) => T): T[] => list.map((x) => (x.id === id ? change(x) : x));

/** The line that says what a declaration is. */
export function withDescription(doc: Document, kind: Described, id: string, description: string): Document {
  const list = listOf(doc, kind) as readonly { readonly id: string; readonly description: string }[];
  const at = list.find((x) => x.id === id);
  if (!at || at.description === description) return doc;
  return withList(doc, kind, patched(list, id, (x) => ({ ...x, description })));
}

/** What in the document reads one field of an event: a payout that counts by it, a multiplier indexed by it, the moment sized by it. */
export function fieldReadBy(doc: Document, event: string, field: string): string[] {
  const fields = doc.events.find((e) => e.id === event)?.fields ?? {};
  // A payout pays the points its event carries: the one field that carries them is read by every payout on the event.
  const pays = fields[field] === "points" && Object.values(fields).filter((type) => type === "points").length === 1;
  return [
    ...doc.payouts.filter((p) => p.on.includes(event) && (pays || p.counts === field)).map((p) => `payout ${p.id}`),
    ...doc.multipliers.filter((m) => namesEvent(m.on, event) && "field" in m.by && m.by.field === field).map((m) => `multiplier ${m.id}`),
    ...(doc.moment && namesEvent(doc.moment.event, event) && (doc.moment.size === field || doc.moment.when === field) ? ["moment"] : []),
    ...(doc.streak && namesEvent(doc.streak.builds.event, event) && doc.streak.builds.when === field ? ["streak"] : []),
  ];
}

/**
 * A move's or an event's fields with one changed: `to` null takes it out, a new name renames it where it stands, a
 * type retypes it, and a name the table does not hold adds it at the end. An event's field renamed is renamed in what
 * reads it. The same document for a field that is read and would go, a name that is taken, or a type a move may not
 * carry.
 */
export function withField(doc: Document, kind: "move" | "event", id: string, name: string, to: { name?: string; type?: Field } | null): Document {
  const decl = (kind === "move" ? doc.moves : doc.events).find((x) => x.id === id);
  if (!decl) return doc;
  const fields = decl.fields as Readonly<Record<string, Field>>;
  if (to === null && (!(name in fields) || (kind === "event" && fieldReadBy(doc, id, name).length > 0))) return doc;
  if (to?.type === "points" && kind === "move") return doc;
  // The points a payout pays stay points.
  if (kind === "event" && to?.type !== undefined && to.type !== "points" && fields[name] === "points" && fieldReadBy(doc, id, name).length > 0) return doc;
  const next = to?.name ?? name;
  if (next !== name && nameProblem(Object.keys(fields), next) !== null) return doc;
  const entries: [string, Field][] = name in fields ? Object.entries(fields).flatMap(([k, v]): [string, Field][] => (k !== name ? [[k, v]] : to === null ? [] : [[next, to.type ?? v]])) : [...Object.entries(fields), [next, to?.type ?? "number"]];
  const table = Object.fromEntries(entries);
  if (JSON.stringify(table) === JSON.stringify(fields)) return doc;
  if (kind === "move") return { ...doc, moves: patched(doc.moves, id, (m) => ({ ...m, fields: table as typeof m.fields })) };
  const re = (x: string | undefined): string | undefined => (x === name ? next : x);
  const renames = next !== name;
  return {
    ...doc,
    events: patched(doc.events, id, (e) => ({ ...e, fields: table })),
    ...(renames
      ? {
          payouts: doc.payouts.map((p) => (p.on.includes(id) && p.counts === name ? { ...p, counts: next } : p)),
          multipliers: doc.multipliers.map((m) => (namesEvent(m.on, id) && "field" in m.by && m.by.field === name ? { ...m, by: { ...m.by, field: next } } : m)),
          ...(doc.moment && namesEvent(doc.moment.event, id) ? { moment: { ...doc.moment, size: re(doc.moment.size)!, ...(doc.moment.when === undefined ? {} : { when: re(doc.moment.when)! }) } } : {}),
          ...(doc.streak && namesEvent(doc.streak.builds.event, id) && doc.streak.builds.when === name ? { streak: { ...doc.streak, builds: { ...doc.streak.builds, when: next } } } : {}),
        }
      : {}),
  };
}

const CHANGES: readonly Change[] = ["arrive", "leave", "travel", "change"];

/** What an event does on the board: one kind of change switched on or off, kept in the shape's order. None on leaves no list. */
export function withChange(doc: Document, id: string, change: Change, on: boolean): Document {
  const e = doc.events.find((x) => x.id === id);
  if (!e || (e.changes ?? []).includes(change) === on) return doc;
  const changes = CHANGES.filter((k) => (k === change ? on : (e.changes ?? []).includes(k)));
  return { ...doc, events: patched(doc.events, id, ({ changes: _was, ...rest }) => (changes.length > 0 ? { ...rest, changes } : rest)) };
}

/** An event's mark, a step of the loop or a mistake, switched on or off. */
export function withMark(doc: Document, id: string, mark: "step" | "mistake", on: boolean): Document {
  const e = doc.events.find((x) => x.id === id);
  if (!e || (e[mark] === true) === on) return doc;
  return { ...doc, events: patched(doc.events, id, ({ [mark]: _was, ...rest }) => (on ? { ...rest, [mark]: true } : rest) as typeof e) };
}

/** The states a terrain or a piece changes between, in order: the first is what it starts in. None leaves it with no states. */
export function withStates(doc: Document, kind: "terrain" | "piece", id: string, states: readonly string[]): Document {
  const strip = <T extends { states?: unknown }>({ states: _was, ...rest }: T): Omit<T, "states"> => rest;
  if (kind === "terrain") {
    if (JSON.stringify(doc.terrain.find((x) => x.id === id)?.states ?? []) === JSON.stringify(states)) return doc;
    return { ...doc, terrain: patched(doc.terrain, id, (x) => (states.length > 0 ? { ...x, states: [...states] } : strip(x))) };
  }
  const p = doc.pieces.find((x) => x.id === id);
  if (!p || (p.states !== undefined && !Array.isArray(p.states)) || JSON.stringify(p.states ?? []) === JSON.stringify(states)) return doc;
  return { ...doc, pieces: patched(doc.pieces, id, (x) => (states.length > 0 ? { ...x, states: [...states] } : strip(x))) };
}

/** The setting an ending reads: one of the document's whole settings. */
export function withEndingSetting(doc: Document, id: string, setting: string): Document {
  if (!wholeSettings(doc).includes(setting) || !doc.round.ends.some((e) => e.id === id && e.setting !== setting)) return doc;
  return { ...doc, round: { ...doc.round, ends: patched(doc.round.ends, id, (e) => ({ ...e, setting })) } };
}

/**
 * What Deal's and Scoring's declarations fix (ADR 0159): each gives back the document with one thing changed, and the
 * same document where the change is none, or names something the document does not have.
 */

type Draw = Document["deal"]["draws"][number];
type Check = Document["deal"]["checks"][number];
type Payout = Document["payouts"][number];

/** What a draw gives, how it is drawn, and when. Drawn every so often, it reads the whole setting that says how often. */
export function withDraw(doc: Document, id: string, patch: { gives?: Draw["gives"]; by?: Draw["by"]; when?: "start" | "refill" | "task" | "tick" | "every"; every?: string }): Document {
  const d = doc.deal.draws.find((x) => x.id === id);
  if (!d) return doc;
  const whole = wholeSettings(doc);
  const was = typeof d.when === "string" ? null : d.when.every;
  const every = patch.every ?? was ?? whole[0];
  const kind = patch.when ?? (patch.every !== undefined ? "every" : typeof d.when === "string" ? d.when : "every");
  if (kind === "every" && (every === undefined || !whole.includes(every))) return doc;
  const when: Draw["when"] = kind === "every" ? { every: every! } : kind;
  // The setting that says how often is one the draw reads, and one it no longer times by is read no more.
  const reads = kind === "every" ? [...d.reads.filter((r) => r !== was), ...(d.reads.includes(every!) && every === was ? [] : [every!])] : d.reads.filter((r) => r !== was);
  const next = { ...d, ...(patch.gives ? { gives: patch.gives } : {}), ...(patch.by ? { by: patch.by } : {}), when, reads: [...new Set(reads)] };
  return JSON.stringify(next) === JSON.stringify(d) ? doc : { ...doc, deal: { ...doc.deal, draws: patched(doc.deal.draws, id, () => next) } };
}

/** A check's tries, what it falls back to, whether it asks for a settled board, and the event it runs again on in play. */
export function withCheck(doc: Document, id: string, patch: { tries?: number; fallback?: string; settled?: boolean; during?: string | null }): Document {
  const k = doc.deal.checks.find((x) => x.id === id);
  if (!k) return doc;
  if (typeof patch.during === "string" && !doc.events.some((e) => e.id === patch.during)) return doc;
  const { needs: _needs, during: _during, ...rest } = k;
  const settled = patch.settled ?? k.needs === "settled";
  const during = patch.during === undefined ? k.during : patch.during;
  const next: Check = { ...rest, ...(patch.tries === undefined ? {} : { tries: patch.tries }), ...(patch.fallback === undefined ? {} : { fallback: patch.fallback }), ...(settled ? { needs: "settled" as const } : {}), ...(during ? { during } : {}) };
  return JSON.stringify(next) === JSON.stringify(k) ? doc : { ...doc, deal: { ...doc.deal, checks: patched(doc.deal.checks, id, () => next) } };
}

/** One id switched in or out of a list of ids, kept in the order the document declares them. */
const switched = (of: readonly string[], all: readonly string[], id: string, on: boolean): string[] => all.filter((x) => (x === id ? on : of.includes(x)));

/** A draw a check covers, switched on or off. */
export function withCovered(doc: Document, id: string, draw: string, on: boolean): Document {
  const k = doc.deal.checks.find((x) => x.id === id);
  if (!k || k.draws.includes(draw) === on || !doc.deal.draws.some((d) => d.id === draw)) return doc;
  return { ...doc, deal: { ...doc.deal, checks: patched(doc.deal.checks, id, (x) => ({ ...x, draws: switched(x.draws, doc.deal.draws.map((d) => d.id), draw, on) })) } };
}

/** The fields of the events a payout pays on that it may count by: a number or places every one of them carries. */
export function countable(doc: Document, payout: Payout): string[] {
  const events = payout.on.map((id) => doc.events.find((e) => e.id === id)).filter((e) => e !== undefined);
  const first = events[0];
  return first ? Object.keys(first.fields).filter((f) => events.every((e) => ["number", "places"].includes(e.fields[f] ?? ""))) : [];
}

/**
 * An event a payout pays on, switched on or off. A payout pays on at least one event, each carrying points, and a
 * multiplier that scales it on the event keeps the event.
 */
export function withPaidOn(doc: Document, id: string, event: string, on: boolean): Document {
  const p = doc.payouts.find((x) => x.id === id);
  if (!p || p.on.includes(event) === on) return doc;
  if (on ? !paying(doc).includes(event) : p.on.length === 1 || doc.multipliers.some((m) => namesEvent(m.on, event) && m.scales.includes(id))) return doc;
  return { ...doc, payouts: patched(doc.payouts, id, (x) => ({ ...x, on: switched(x.on, doc.events.map((e) => e.id), event, on) })) };
}

/** The field a payout counts by, or none: a payout that grows counts by one. */
export function withCounts(doc: Document, id: string, counts: string | null): Document {
  const p = doc.payouts.find((x) => x.id === id);
  if (!p || (p.counts ?? null) === counts) return doc;
  if (counts === null ? p.growth !== "flat" : !countable(doc, p).includes(counts)) return doc;
  return { ...doc, payouts: patched(doc.payouts, id, ({ counts: _was, ...rest }) => (counts === null ? rest : { ...rest, counts })) };
}

/** A payout a multiplier scales, switched on or off. It scales at least one. */
export function withScaled(doc: Document, id: string, payout: string, on: boolean): Document {
  const m = doc.multipliers.find((x) => x.id === id);
  if (!m || m.scales.includes(payout) === on || (on ? !doc.payouts.some((p) => p.id === payout) : m.scales.length === 1)) return doc;
  return { ...doc, multipliers: patched(doc.multipliers, id, (x) => ({ ...x, scales: switched(x.scales, doc.payouts.map((p) => p.id), payout, on) })) };
}

/** An event a multiplier is read on, switched on or off. It is read on at least one. */
export function withMultiplierOn(doc: Document, id: string, event: string, on: boolean): Document {
  const m = doc.multipliers.find((x) => x.id === id);
  if (!m || !doc.events.some((e) => e.id === event)) return doc;
  const next = withEventSwitched(m.on, doc.events.map((e) => e.id), event, on);
  return next === m.on ? doc : { ...doc, multipliers: patched(doc.multipliers, id, (x) => ({ ...x, on: next })) };
}

/** What a streak counts, and an event that builds it or breaks it switched on or off. A streak that counts events takes no grace. */
export function withStreakOf(doc: Document, patch: { counts?: "moves" | "events"; builds?: { event: string; on: boolean }; breaks?: { event: string; on: boolean } }): Document {
  const s = doc.streak;
  if (!s) return doc;
  const has = (id: string): boolean => doc.events.some((e) => e.id === id);
  if ((patch.builds && !has(patch.builds.event)) || (patch.breaks && !has(patch.breaks.event))) return doc;
  const all = doc.events.map((e) => e.id);
  const { counts: _counts, ...rest } = s;
  const counts = patch.counts ?? s.counts;
  const next = {
    ...rest,
    ...(counts ? { counts } : {}),
    ...(counts === "events" ? { grace: 0 } : {}),
    ...(patch.builds ? { builds: { ...s.builds, event: withEventSwitched(s.builds.event, all, patch.builds.event, patch.builds.on) } } : {}),
    ...(patch.breaks ? { breaksOn: switched(s.breaksOn, all, patch.breaks.event, patch.breaks.on) } : {}),
  };
  return JSON.stringify(next) === JSON.stringify(s) ? doc : { ...doc, streak: next };
}

type Multiplier = Document["multipliers"][number];
/** What a multiplier scales by: a percent, or a table with an entry for each of the streak, the step or a field. */
export const BYS = ["percent", "streak", "step", "field"] as const;
export type By = (typeof BYS)[number];
export const byOf = (m: Multiplier): By => ("percent" in m.by ? "percent" : m.by.index);

/** The number fields every event a multiplier's payouts pay on carries: what it may be indexed by. */
export function indexable(doc: Document, m: Multiplier): string[] {
  const on = new Set(doc.payouts.filter((p) => m.scales.includes(p.id)).flatMap((p) => p.on));
  const events = doc.events.filter((e) => on.has(e.id));
  const first = events[0];
  return first ? Object.keys(first.fields).filter((f) => events.every((e) => e.fields[f] === "number")) : [];
}

/** Why a multiplier cannot scale by a kind in this document, as the key of what it lacks, or null. */
export function byProblem(doc: Document, id: string, by: By): "no_whole" | "no_list" | "no_streak" | "no_step" | "no_field" | null {
  const m = doc.multipliers.find((x) => x.id === id);
  if (!m) return null;
  if (by === "percent") return wholeSettings(doc).length === 0 ? "no_whole" : null;
  if (listSettings(doc).length === 0) return "no_list";
  if (by === "streak") return doc.streak ? null : "no_streak";
  if (by === "step") return doc.events.some((e) => e.step) ? null : "no_step";
  return indexable(doc, m).length === 0 ? "no_field" : null;
}

/**
 * What a multiplier scales by, changed. It keeps the setting it read where the type still fits, and otherwise reads
 * the first that does; by a field, it keeps its field or takes the first every event it is paid on carries.
 */
export function withScaledBy(doc: Document, id: string, by: By): Document {
  const m = doc.multipliers.find((x) => x.id === id);
  if (!m || byOf(m) === by || byProblem(doc, id, by) !== null) return doc;
  const was = "percent" in m.by ? m.by.percent : m.by.table;
  if (by === "percent") return { ...doc, multipliers: patched(doc.multipliers, id, (x) => ({ ...x, by: { percent: wholeSettings(doc).includes(was) ? was : wholeSettings(doc)[0]! } })) };
  const table = listSettings(doc).includes(was) ? was : listSettings(doc)[0]!;
  const fields = indexable(doc, m);
  const field = "field" in m.by && fields.includes(m.by.field) ? m.by.field : fields[0]!;
  return { ...doc, multipliers: patched(doc.multipliers, id, (x) => ({ ...x, by: by === "field" ? { table, index: "field", field } : { table, index: by } })) };
}

/** The setting a multiplier reads, of the type its kind takes, or the field it is indexed by. */
export function withScaleRead(doc: Document, id: string, patch: { setting?: string; field?: string }): Document {
  const m = doc.multipliers.find((x) => x.id === id);
  if (!m) return doc;
  let by = m.by;
  if (patch.setting !== undefined) {
    if ("percent" in by ? !wholeSettings(doc).includes(patch.setting) : !listSettings(doc).includes(patch.setting)) return doc;
    by = "percent" in by ? { percent: patch.setting } : { ...by, table: patch.setting };
  }
  if (patch.field !== undefined) {
    if (!("field" in by) || !indexable(doc, m).includes(patch.field)) return doc;
    by = { ...by, field: patch.field };
  }
  return JSON.stringify(by) === JSON.stringify(m.by) ? doc : { ...doc, multipliers: patched(doc.multipliers, id, (x) => ({ ...x, by })) };
}

/** The multipliers that scale by the streak: what keeps a streak from being removed. */
export const streakReadBy = (doc: Document): string[] => doc.multipliers.filter((m) => byOf(m) === "streak").map((m) => m.id);

/**
 * A streak for a document with none, the least that plays: it builds on the first event that pays, or the first
 * event, nothing breaks it, and it has no grace. Null where the document has no event, or has a streak.
 */
export function streakAdded(doc: Document): Document | null {
  const event = paying(doc)[0] ?? doc.events[0]?.id;
  return doc.streak || event === undefined ? null : { ...doc, streak: { builds: { event }, grace: 0, breaksOn: [] } };
}

/** The document with no streak. The same document while a multiplier scales by it. */
export function streakRemoved(doc: Document): Document {
  if (!doc.streak || streakReadBy(doc).length > 0) return doc;
  const { streak: _s, ...rest } = doc;
  return rest as Document;
}

/** The streak's grace: a whole number from none, or the whole setting that holds it. A streak that counts events takes none. */
export function withGrace(doc: Document, grace: number | string): Document {
  const s = doc.streak;
  if (!s || s.grace === grace || s.counts === "events") return doc;
  if (typeof grace === "string" ? !wholeSettings(doc).includes(grace) : !(Number.isInteger(grace) && grace >= 0)) return doc;
  return { ...doc, streak: { ...s, grace } };
}

/** The fields of an event that can size a moment: a number, or places that are counted. */
export const sizes = (doc: Document, event: string): string[] => Object.entries(doc.events.find((e) => e.id === event)?.fields ?? {}).flatMap(([f, type]) => (type === "number" || type === "places" ? [f] : []));
/** The events that can be a moment: each carries something to size it by. */
export const sizable = (doc: Document): string[] => doc.events.filter((e) => sizes(doc, e.id).length > 0).map((e) => e.id);

/** A moment for a document with none: the first event that can be one, sized by its first such field, the biggest at one. Null where no event can be. */
export function momentAdded(doc: Document): Document | null {
  const event = sizable(doc)[0];
  return doc.moment || event === undefined ? null : { ...doc, moment: { event, size: sizes(doc, event)[0]!, most: 1 } };
}

/** The document with no moment: it is played with no beat. */
export function momentRemoved(doc: Document): Document {
  if (!doc.moment) return doc;
  const { moment: _m, ...rest } = doc;
  return rest as Document;
}

/**
 * The moment's event, the field that sizes it, its biggest and its condition. A new event keeps the size and the
 * condition where it carries what they name, and otherwise takes its first field and drops the condition. The
 * condition is one comparison over the event's fields and the settings; null takes it off.
 */
export function withMoment(doc: Document, patch: { event?: string; size?: string; most?: number | string; when?: string | null }): Document {
  const m = doc.moment;
  if (!m) return doc;
  const settings = doc.settings.map((s) => s.id);
  const fieldsOf = (event: string): string[] => Object.keys(doc.events.find((e) => e.id === event)?.fields ?? {});
  let { event, size, most } = m;
  let when: string | undefined = m.when;
  if (patch.event !== undefined && patch.event !== event) {
    if (!sizable(doc).includes(patch.event)) return doc;
    event = patch.event;
    if (!sizes(doc, event).includes(size)) size = sizes(doc, event)[0]!;
    if (when !== undefined && whenProblem(when, fieldsOf(event), settings) !== null) when = undefined;
  }
  if (patch.size !== undefined) {
    if (!sizes(doc, event).includes(patch.size)) return doc;
    size = patch.size;
  }
  if (patch.most !== undefined) {
    if (typeof patch.most === "string" ? !wholeSettings(doc).includes(patch.most) : !(Number.isInteger(patch.most) && patch.most >= 1)) return doc;
    most = patch.most;
  }
  if (patch.when !== undefined) {
    if (patch.when !== null && whenProblem(patch.when, fieldsOf(event), settings) !== null) return doc;
    when = patch.when ?? undefined;
  }
  const next = { event, size, most, ...(when === undefined ? {} : { when }) };
  return JSON.stringify(next) === JSON.stringify(m) ? doc : { ...doc, moment: next };
}

type Task = Document["tasks"][number];
export type TaskEnd = Task["ends"][number];
export type TaskGraded = Task["graded"];
export const TASK_ENDS: readonly TaskEnd[] = ["done", "given-up", "out-of-time"];
export const TASK_GRADED: readonly TaskGraded[] = ["none", "par", "best"];

/** The controls that may give a task up: a button, whose move gives no other task up. */
export function givers(doc: Document, id: string): string[] {
  const moveOf = (control: string | undefined): string | undefined => doc.controls.find((c) => c.id === control)?.move;
  const taken = new Set(doc.tasks.filter((k) => k.id !== id && k.control !== undefined).map((k) => moveOf(k.control)));
  return doc.controls.filter((c) => c.move !== "none" && !taken.has(c.move)).map((c) => c.id);
}

/** The task's own event, which the loop reports its ending on: declared where it is missing, with the grade where the task is graded. */
function reported(doc: Document, k: Task): Document {
  if (k.graded === "none" && k.ends.every((e) => e === "done")) return doc;
  const now = doc.events.find((e) => e.id === k.id);
  if (!now) return { ...doc, events: [...doc.events, { id: k.id, description: "", fields: k.graded === "none" ? {} : { grade: "number" } }] };
  return k.graded === "none" || now.fields.grade === "number" ? doc : { ...doc, events: patched(doc.events, k.id, (e) => ({ ...e, fields: { ...e.fields, grade: "number" as const } })) };
}

const NO_TASK = { key: "reason.no_task", description: "Said when a task is given up and none is open.", form: "line" } as const;

/**
 * Why a task may not end a way, or stop ending it, or be graded so. Null where it may. A task ends some way; one
 * given up needs a button free to give it up, one timed a whole setting, and one graded two grades, a list setting
 * and an event of its own id that carries no grade of another type.
 */
export function taskProblem(doc: Document, id: string, patch: { end?: TaskEnd; on?: boolean; graded?: TaskGraded }): "last_end" | "no_control" | "no_whole" | "no_grades" | "no_list" | "grade_taken" | null {
  const k = doc.tasks.find((x) => x.id === id);
  if (!k) return null;
  if (patch.end !== undefined && patch.on === false) return k.ends.length === 1 && k.ends[0] === patch.end ? "last_end" : null;
  if (patch.end === "given-up" && givers(doc, id).length === 0) return "no_control";
  if (patch.end === "out-of-time" && wholeSettings(doc).length === 0) return "no_whole";
  if (patch.graded !== undefined && patch.graded !== "none") {
    if (k.grades.length < 2) return "no_grades";
    if (listSettings(doc).length === 0) return "no_list";
    const grade = doc.events.find((e) => e.id === id)?.fields.grade;
    if (grade !== undefined && grade !== "number") return "grade_taken";
  }
  return null;
}

/** A task ends a way more, or a way fewer. Given up, it takes the first button free to give it up, and timed, the first whole setting. */
export function withTaskEnd(doc: Document, id: string, end: TaskEnd, on: boolean): Document {
  const k = doc.tasks.find((x) => x.id === id);
  if (!k || k.ends.includes(end) === on || taskProblem(doc, id, { end, on }) !== null) return doc;
  const { control, setting, ...rest } = k;
  const next: Task = {
    ...rest,
    ends: TASK_ENDS.filter((e) => (e === end ? on : k.ends.includes(e))),
    ...(end === "given-up" ? (on ? { control: givers(doc, id)[0]! } : {}) : control === undefined ? {} : { control }),
    ...(end === "out-of-time" ? (on ? { setting: wholeSettings(doc)[0]! } : {}) : setting === undefined ? {} : { setting }),
  };
  const texts = end === "given-up" && on && !doc.texts.some((x) => x.key === NO_TASK.key) ? [...doc.texts, NO_TASK] : doc.texts;
  return reported({ ...doc, texts, tasks: patched(doc.tasks, id, () => next) }, next);
}

/** What a task is graded against: nothing, its par or its best. Graded, it reads the first list setting, or the one it read. */
export function withTaskGraded(doc: Document, id: string, graded: TaskGraded): Document {
  const k = doc.tasks.find((x) => x.id === id);
  if (!k || k.graded === graded || taskProblem(doc, id, { graded }) !== null) return doc;
  const { steps, ...rest } = k;
  const next: Task = { ...rest, graded, ...(graded === "none" ? {} : { steps: steps ?? listSettings(doc)[0]! }) };
  return reported({ ...doc, tasks: patched(doc.tasks, id, () => next) }, next);
}

/** What a task reads: the button that gives it up, the whole setting that times it, the list setting that grades it. Each only where the task has one. */
export function withTaskRead(doc: Document, id: string, patch: { control?: string; setting?: string; steps?: string }): Document {
  const k = doc.tasks.find((x) => x.id === id);
  if (!k) return doc;
  const next: Task = {
    ...k,
    ...(patch.control !== undefined && k.control !== undefined && givers(doc, id).includes(patch.control) ? { control: patch.control } : {}),
    ...(patch.setting !== undefined && k.setting !== undefined && wholeSettings(doc).includes(patch.setting) ? { setting: patch.setting } : {}),
    ...(patch.steps !== undefined && k.steps !== undefined && listSettings(doc).includes(patch.steps) ? { steps: patch.steps } : {}),
  };
  return JSON.stringify(next) === JSON.stringify(k) ? doc : { ...doc, tasks: patched(doc.tasks, id, () => next) };
}

/** How many of a task are open at once, and the grades it ends with, best first. A graded task keeps two grades at least. */
export function withTask(doc: Document, id: string, patch: { open?: number; grades?: readonly string[] }): Document {
  const k = doc.tasks.find((x) => x.id === id);
  if (!k) return doc;
  if (patch.grades && k.graded !== "none" && patch.grades.length < 2) return doc;
  const next = { ...k, ...(patch.open === undefined ? {} : { open: patch.open }), ...(patch.grades ? { grades: [...patch.grades] } : {}) };
  return JSON.stringify(next) === JSON.stringify(k) ? doc : { ...doc, tasks: patched(doc.tasks, id, () => next) };
}

/** The most a gauge reads, and where its danger starts: a number, or none. A setting that holds one is tuned in its own row. */
export function withGauge(doc: Document, id: string, key: "most" | "danger", value: number | null): Document {
  const g = doc.gauges.find((x) => x.id === id);
  if (!g || typeof g[key] === "string" || (g[key] ?? null) === value) return doc;
  return { ...doc, gauges: patched(doc.gauges, id, ({ [key]: _was, ...rest }) => (value === null ? rest : { ...rest, [key]: value }) as typeof g) };
}

// The five lists the shape admits since ADR 0165: zones, relations, bounds, controls and the signals a puzzle gives.

type Zone = Document["zones"][number];
type Relation = Document["relations"][number];
type Control = Document["controls"][number];
type Signal = Document["signals"]["in"][number];

/** The letters the shared scheme keeps: they move the cursor and turn and flip what is in hand. */
const SCHEME = "WASDQEF";
const kept = (doc: Document): string => (doc.board.shape === "grid" && doc.board.touch === 8 ? `${SCHEME}ZC` : SCHEME);

/** What is wrong with a letter for a control: no one letter, one the shared scheme uses, or one another control has. */
export function keyProblem(doc: Document, id: string, key: string): "shape" | "scheme" | "taken" | null {
  const k = key.toUpperCase();
  if (!/^[A-Z]$/.test(k)) return "shape";
  if (kept(doc).includes(k)) return "scheme";
  return doc.controls.some((c) => c.id !== id && c.key.toUpperCase() === k) ? "taken" : null;
}

/** The first letter no control has and the scheme does not keep, or null when every one is taken. */
export function freeKey(doc: Document): string | null {
  return [..."NMXVBGHJKLRTYUIOPZC"].find((k) => keyProblem(doc, "", k) === null) ?? null;
}

/** The moves a control may make: the ones that carry no place, so nothing is left to point at. */
/** The moves a control may make: the ones that carry nothing, since a button says only that it was used (ADR 0173). */
export const placeless = (doc: Document): string[] => doc.moves.filter((m) => Object.keys(m.fields).length === 0).map((m) => m.id);
/** The draws a bound may cap: the loop holds one on what a draw gives evenly, and a bag or a pick gives from a list (ADR 0173). */
export const cappable = (doc: Document): string[] => doc.deal.draws.filter((d) => d.by !== "bag" && d.by !== "pick").map((d) => d.id);

export function withControl(doc: Document, id: string, patch: { move?: string | null; key?: string }): Document {
  const now = doc.controls.find((c) => c.id === id);
  if (!now) return doc;
  const next: Control = { ...now };
  if (patch.move !== undefined && (patch.move === null || placeless(doc).includes(patch.move))) next.move = patch.move ?? "none";
  if (patch.key !== undefined && keyProblem(doc, id, patch.key) === null) next.key = patch.key.toUpperCase();
  return next.move === now.move && next.key === now.key ? doc : { ...doc, controls: patched(doc.controls, id, () => next) };
}

/** A zone changed. Whose it is narrows who may see it: a zone the round shares is seen by everyone or by nobody. */
export function withZone(doc: Document, id: string, patch: { holds?: number | string; player?: Zone["player"]; each?: NonNullable<Zone["each"]>; seenBy?: NonNullable<Zone["seenBy"]> }): Document {
  const now = doc.zones.find((z) => z.id === id);
  if (!now) return doc;
  const each = patch.each ?? now.each ?? "round";
  let seenBy = patch.seenBy ?? now.seenBy ?? "everyone";
  if ((seenBy === "seat" && each !== "seat") || (seenBy === "side" && each === "round")) seenBy = patch.seenBy !== undefined ? (now.seenBy ?? "everyone") : "everyone";
  const { each: _e, seenBy: _s, ...bare } = now;
  const next: Zone = { ...bare, holds: patch.holds ?? now.holds, player: patch.player ?? now.player, ...(each === "round" ? {} : { each }), ...(seenBy === "everyone" ? {} : { seenBy }) };
  return JSON.stringify(next) === JSON.stringify(now) ? doc : { ...doc, zones: patched(doc.zones, id, () => next) };
}

/** Who may see a zone that is whose: a seat's by its seat, a seat's or a side's by its side. */
export const seenByOf = (each: NonNullable<Zone["each"]>): NonNullable<Zone["seenBy"]>[] => (each === "seat" ? ["everyone", "seat", "side", "nobody"] : each === "side" ? ["everyone", "side", "nobody"] : ["everyone", "nobody"]);

export function withSignal(doc: Document, way: "in" | "out", id: string, patch: { type?: Signal["type"]; when?: Signal["when"]; min?: number | null; max?: number | string | null }): Document {
  const now = doc.signals[way].find((s) => s.id === id);
  if (!now) return doc;
  const next: { -readonly [K in keyof Signal]: Signal[K] } = { ...now, type: patch.type ?? now.type, when: patch.when ?? now.when };
  if (patch.min !== undefined) patch.min === null ? delete next.min : (next.min = patch.min);
  if (patch.max !== undefined) patch.max === null ? delete next.max : (next.max = patch.max);
  // A flag has no least and no most.
  if (next.type === "flag") {
    delete next.min;
    delete next.max;
  }
  return JSON.stringify(next) === JSON.stringify(now) ? doc : { ...doc, signals: { ...doc.signals, [way]: patched(doc.signals[way], id, () => next) } };
}

/** The settings that hold a list. */
export const listSettings = (doc: Document): string[] => doc.settings.filter((s) => s.type === "list").map((s) => s.id);

/** A relation of a kind, keeping what the one before named where the kind can hold it. Null where the puzzle has no setting it could name. */
export function relationAs(doc: Document, is: Relation["is"], was?: Relation): Relation | null {
  const whole = wholeSettings(doc);
  const lists = listSettings(doc);
  if (is === "ascending") {
    const a = was && lists.includes(was.a) ? was.a : lists[0];
    return a === undefined ? null : { is, a };
  }
  const a = was && whole.includes(was.a) ? was.a : whole[0];
  if (a === undefined) return null;
  if (is === "fits") return { is, a, b: "board" };
  const had = was && "b" in was && was.b !== a && whole.includes(was.b) ? was.b : undefined;
  const b = had ?? whole.find((s) => s !== a);
  return b === undefined ? null : { is, a, b };
}

/** The relation at a place in the list changed, or taken out when it is null. */
export function withRelation(doc: Document, index: number, to: Relation | null): Document {
  if (!doc.relations[index]) return doc;
  return { ...doc, relations: to === null ? doc.relations.filter((_, i) => i !== index) : doc.relations.map((r, i) => (i === index ? to : r)) };
}

/** A relation at the foot of the list: the first kind the puzzle's settings can hold. Null where they can hold none. */
export function relationAdded(doc: Document): Document | null {
  const first = relationAs(doc, "at-most") ?? relationAs(doc, "fits") ?? relationAs(doc, "ascending");
  return first === null ? null : { ...doc, relations: [...doc.relations, first] };
}

/** A relation put back where it was. */
export const relationRestored = (doc: Document, r: Relation, index: number): Document => ({ ...doc, relations: [...doc.relations.slice(0, index), r, ...doc.relations.slice(index)] });

/** A bound at the foot of the list, the first whole setting capping the first draw. Null where the puzzle has neither. */
export function boundAdded(doc: Document): Document | null {
  const setting = wholeSettings(doc)[0];
  const caps = cappable(doc)[0];
  return setting === undefined || caps === undefined ? null : { ...doc, deal: { ...doc.deal, bounds: [...doc.deal.bounds, { setting, caps }] } };
}

/** The bound at a place in the list changed, or taken out when it is null. */
export function withBound(doc: Document, index: number, to: { setting?: string; caps?: string } | null): Document {
  const now = doc.deal.bounds[index];
  if (!now) return doc;
  if (to === null) return { ...doc, deal: { ...doc.deal, bounds: doc.deal.bounds.filter((_, i) => i !== index) } };
  const next = { setting: to.setting !== undefined && wholeSettings(doc).includes(to.setting) ? to.setting : now.setting, caps: to.caps !== undefined && cappable(doc).includes(to.caps) ? to.caps : now.caps };
  return next.setting === now.setting && next.caps === now.caps ? doc : { ...doc, deal: { ...doc.deal, bounds: doc.deal.bounds.map((b, i) => (i === index ? next : b)) } };
}
