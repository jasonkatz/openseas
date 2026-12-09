import type { Document } from "@openseas/puzzle";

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

type Listed = "move" | "event" | "ending" | "terrain" | "piece";
type Field = Document["events"][number]["fields"][string];
type Change = NonNullable<Document["events"][number]["changes"]>[number];

/** The whole settings of a document: what an ending may read. */
export const wholeSettings = (doc: Document): string[] => doc.settings.filter((s) => s.type === "whole").map((s) => s.id);

/** A name as a field or a state is spelled: a small letter, then letters, digits and underscores. */
export const nameProblem = (taken: readonly string[], name: string): "empty" | "shape" | "taken" | null => (name === "" ? "empty" : !/^[a-z][a-zA-Z0-9_]*$/.test(name) || name.length > 40 ? "shape" : taken.includes(name) ? "taken" : null);

/**
 * The document with a new declaration at the foot of its list, as the shape's defaults make one: a move made by a
 * tap, an event that carries nothing, an ending on a budget that reads the first whole setting, a terrain and a piece
 * with no state. The id is the caller's to have checked. Null for an ending where the document has no whole setting
 * for it to read.
 */
export function added(doc: Document, kind: Listed, id: string): Document | null {
  if (kind === "move") return { ...doc, moves: [...doc.moves, { id, description: "", gesture: "tap", fields: {} }] };
  if (kind === "event") return { ...doc, events: [...doc.events, { id, description: "", fields: {} }] };
  if (kind === "terrain") return { ...doc, terrain: [...doc.terrain, { id }] };
  if (kind === "piece") return { ...doc, pieces: [...doc.pieces, { id }] };
  const setting = wholeSettings(doc)[0];
  return setting === undefined ? null : { ...doc, round: { ...doc.round, ends: [...doc.round.ends, { id, by: "budget", setting }] } };
}

/** The list of a document a kind is declared in, read and written. */
function listOf(doc: Document, kind: Listed): readonly { readonly id: string }[] {
  return kind === "move" ? doc.moves : kind === "event" ? doc.events : kind === "ending" ? doc.round.ends : kind === "terrain" ? doc.terrain : doc.pieces;
}
function withList(doc: Document, kind: Listed, list: readonly unknown[]): Document {
  if (kind === "move") return { ...doc, moves: list as Document["moves"] };
  if (kind === "event") return { ...doc, events: list as Document["events"] };
  if (kind === "ending") return { ...doc, round: { ...doc.round, ends: list as Document["round"]["ends"] } };
  if (kind === "terrain") return { ...doc, terrain: list as Document["terrain"] };
  return { ...doc, pieces: list as Document["pieces"] };
}

/** One declaration as the document holds it, and where in its list. */
export function declared(doc: Document, kind: Listed, id: string): { readonly decl: unknown; readonly index: number } | null {
  const index = listOf(doc, kind).findIndex((x) => x.id === id);
  return index < 0 ? null : { decl: listOf(doc, kind)[index], index };
}

/** The key of a layer's `brings` each kind is listed under. */
const BROUGHT: Readonly<Record<Listed, string>> = { move: "moves", event: "events", ending: "endings", terrain: "terrain", piece: "pieces" };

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

/** The line that says what a move or an event is. */
export function withDescription(doc: Document, kind: "move" | "event", id: string, description: string): Document {
  if ((kind === "move" ? doc.moves : doc.events).find((x) => x.id === id)?.description === description) return doc;
  return kind === "move" ? { ...doc, moves: patched(doc.moves, id, (m) => ({ ...m, description })) } : { ...doc, events: patched(doc.events, id, (e) => ({ ...e, description })) };
}

/** What in the document reads one field of an event: a payout that counts by it, a multiplier indexed by it, the moment sized by it. */
export function fieldReadBy(doc: Document, event: string, field: string): string[] {
  const fields = doc.events.find((e) => e.id === event)?.fields ?? {};
  // A payout pays the points its event carries: the one field that carries them is read by every payout on the event.
  const pays = fields[field] === "points" && Object.values(fields).filter((type) => type === "points").length === 1;
  return [
    ...doc.payouts.filter((p) => p.on.includes(event) && (pays || p.counts === field)).map((p) => `payout ${p.id}`),
    ...doc.multipliers.filter((m) => m.on === event && "field" in m.by && m.by.field === field).map((m) => `multiplier ${m.id}`),
    ...(doc.moment && doc.moment.event === event && (doc.moment.size === field || doc.moment.when === field) ? ["moment"] : []),
    ...(doc.streak && doc.streak.builds.event === event && doc.streak.builds.when === field ? ["streak"] : []),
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
          multipliers: doc.multipliers.map((m) => (m.on === id && "field" in m.by && m.by.field === name ? { ...m, by: { ...m.by, field: next } } : m)),
          ...(doc.moment && doc.moment.event === id ? { moment: { ...doc.moment, size: re(doc.moment.size)!, ...(doc.moment.when === undefined ? {} : { when: re(doc.moment.when)! }) } } : {}),
          ...(doc.streak && doc.streak.builds.event === id && doc.streak.builds.when === name ? { streak: { ...doc.streak, builds: { ...doc.streak.builds, when: next } } } : {}),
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
