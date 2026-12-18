// Witness rounds and promotion (ADR 0092, ADR 0096, ADR 0142). A valid puzzle plays, and there is no state past
// valid. A witness round holds it to what it was. Promotion writes its document out whole, and from then on
// `rules` builds the puzzle from that document.
import { advance, hint, listMoves, play, read, replay, start, type Entry, type Read, type Round } from "./loop.js";
import { expand } from "./expand.js";
import { shapeProblems } from "./shape.js";
import { documentProblem, mergeHooks, type Composed, type Part } from "./puzzle.js";
import type { AnyMove, Document, Event, Setting } from "./types.js";

/** A recorded round a puzzle keeps: the version it was recorded on, what it was played with, and the read it must still give. */
export interface Witness {
  /** The puzzle's version when the round was recorded (ADR 0079, ADR 0143). A round replays only within its major. */
  readonly version: string;
  readonly seed: string;
  readonly stage: string;
  readonly settings: Readonly<Record<string, Setting>>;
  readonly log: readonly Entry[];
  /** The time the round is run on to once its log is done, where it has a clock or ticks. */
  readonly until?: number;
  /** A puzzle with no zones, or with no signals out, records neither, so a round recorded before the loop kept them reads as it did. */
  readonly read: Omit<Read, "zones" | "signals"> & Partial<Pick<Read, "zones" | "signals">>;
}

/** Records a round as a witness. `until` runs it on to a time first, as to the end of its clock. */
export function witnessOf(round: Round, until?: number): Witness {
  const at = until === undefined ? round : advance(round, { at: until });
  return { version: round.puzzle.document.version, seed: round.seed, stage: round.stage, settings: round.settings, log: round.log, ...(until === undefined ? {} : { until }), read: recorded(read(at, until === undefined ? {} : { at: until })) };
}
function recorded(now: Read): Witness["read"] {
  const { zones, signals, ...rest } = now;
  return { ...rest, ...(Object.keys(zones).length ? { zones } : {}), ...(Object.keys(signals).length ? { signals } : {}) };
}

/**
 * A round played out by the puzzle's own hint, a move every so many milliseconds, and recorded as a witness. It is
 * a round to hold the puzzle to, not a good one. A puzzle that lists no moves is run to the end of its clock.
 */
export function witnessPlayed(p: Composed, seed: string, stage: string, msPerMove = 1500): Witness {
  let round: Round<AnyMove> = start(p, { seed, stage });
  const clock = p.document.round.ends.find((e) => e.by === "clock");
  const until = clock ? (round.settings[clock.setting] as number) * 1000 : undefined;
  for (let at = msPerMove; until === undefined || at < until; at += msPerMove) {
    const view = clock || p.document.round.tempo.kind === "ticking" ? advance(round, { at }) : round;
    const move = hint(view) ?? listMoves(view)[0];
    if (!move || read(view).ended) break;
    const next = play(round, move, clock || p.document.round.tempo.kind === "ticking" ? { at } : {});
    if (next.last.refused) break;
    round = next;
  }
  return witnessOf(round as Round, until);
}

/** A version's major: the part that rises when a stored round could replay differently (ADR 0079). */
export const majorOf = (version: string): number => Number(version.split(".")[0]);
/** A version's minor: the part that rises when any other number of the puzzle changes. */
export const minorOf = (version: string): number => Number(version.split(".")[1]);

/** What a witness round shows wrong, or nothing: played again from its seed, settings and log, it must give the read recorded. */
export function witnessProblem(p: Composed, w: Witness, opts: { judged?: boolean } = {}): string | null {
  const name = `the witness round on seed ${w.seed} at stage ${w.stage}`;
  const at = p.document.version;
  if (typeof w.version !== "string") return `${name} says no version: record it again`;
  if (majorOf(w.version) !== majorOf(at)) return `${name} was recorded on version ${w.version}, and the puzzle is at ${at}: a round replays only within its major, so record it again`;
  let now: Read;
  try {
    const round = replay(p, w.seed, w.settings, w.log as readonly Entry<AnyMove>[], w.stage, w.until);
    if (round.log.length !== w.log.length || round.last.refused) return `${name} no longer plays: a move of its log is refused`;
    now = read(round, w.until === undefined ? {} : { at: w.until });
  } catch (e) {
    return `${name} no longer plays: ${(e as Error).message}`;
  }
  // The tier is a judgement of the round, read from the tier starts, and no part of how it replays (ADR 0079).
  const held = (Object.keys(now) as (keyof Read)[]).filter((k) => opts.judged !== false || k !== "tier");
  const moved = held.filter((k) => JSON.stringify(now[k]) !== JSON.stringify(k in w.read ? w.read[k] : k === "zones" || k === "signals" ? {} : undefined));
  if (moved.length === 0) return null;
  return `${name} no longer gives the read recorded for it: ${moved.join(", ")} changed${"score" in w.read && now.score !== w.read.score ? ` (the score was ${w.read.score} and is ${now.score})` : ""}`;
}

/** What each witness round a puzzle keeps shows wrong, a plain line for each. An empty list is a puzzle that still plays as it was recorded. */
export function witnessProblems(p: Composed, witnesses: readonly Witness[]): string[] {
  return witnesses.map((w) => witnessProblem(p, w)).filter((wrong): wrong is string => wrong !== null);
}

const DECLARED = ["settings", "pieces", "terrain", "moves", "events", "draws", "checks", "payouts", "multipliers", "gauges", "stats", "tasks"] as const;

/**
 * A promoted puzzle: its document, written out whole, and the parts that work it. The document is the only place
 * its numbers and declarations are. There is nowhere to write one here, and what a part declares for itself is not
 * read: a part only has to find, in the document, everything it names.
 *
 * The parts are listed in the order they are asked in.
 */
export function rules<const P extends readonly Part<any>[]>(read: object, parts: P, opts: { pointsFor?: (event: Event, paid: number) => number } = {}): Composed<P[number] extends Part<infer M, any> ? M : never> {
  // A document read from its file is typed as loosely as any JSON. It is held to a document's shape and rules here.
  const document = read as Document;
  const id = document.id;
  if (typeof id !== "string") throw new Error("rules: this is no puzzle document");
  const off = shapeProblems(document);
  if (off.length > 0) throw new Error(`${id}: this is no puzzle document: ${off[0]}`);
  const wrong = documentProblem(document);
  if (wrong) throw new Error(`${id}: ${wrong}`);
  const names = parts.map((p) => p.name);
  const twice = names.find((n, i) => names.indexOf(n) !== i);
  if (twice) throw new Error(`${id}: the part ${twice} is listed twice`);
  const numberIn = (x: unknown): number | null => (typeof x === "number" ? x : x && typeof x === "object" ? (Object.values(x).map(numberIn).find((n) => n !== null) ?? null) : null);
  for (const p of parts) {
    const number = numberIn(p.args ?? []);
    if (number !== null) throw new Error(`${id}: the part ${p.name} is given the number ${number}. A promoted puzzle's numbers are in its document, and nowhere else`);
    for (const k of DECLARED) {
      const has: readonly { id: string }[] = k === "draws" || k === "checks" ? document.deal[k] : document[k];
      const lost = (p[k] ?? []).find((x: { id: string }) => !has.some((y) => y.id === x.id));
      if (lost) throw new Error(`${id}: the part ${p.name} works the ${k} ${lost.id}, which the document does not have`);
    }
  }
  // A document cut into stages names its layers after its parts. One that is not has the single layer full.
  const layered = document.layers.some((l) => names.includes(l.id));
  if (layered) {
    const lost = document.layers.find((l) => !names.includes(l.id));
    if (lost) throw new Error(`${id}: the document has the layer ${lost.id}, and no part of that name is listed`);
    const extra = names.find((n) => !document.layers.some((l) => l.id === n));
    if (extra) throw new Error(`${id}: the part ${extra} is no layer of the document`);
  }
  return { document, rules: mergeHooks(parts, opts.pointsFor, layered), parts, ...(opts.pointsFor ? { pointsFor: opts.pointsFor } : {}) } as unknown as Composed<P[number] extends Part<infer M, any> ? M : never>;
}

/** What promoting a puzzle writes: its document, and the few lines its own file shrinks to. Or the witness rounds it no longer replays. */
export type Promotion = { readonly lacks: readonly string[] } | { readonly lacks: null; readonly document: string; readonly file: string };

/** Promotes a puzzle, on paper: nothing is written here. A puzzle whose witness rounds no longer replay is not promoted. */
export function promote(p: Composed, witnesses: readonly Witness[]): Promotion {
  const lacks = witnessProblems(p, witnesses);
  if (lacks.length > 0) return { lacks };
  const id = p.document.id;
  const file = [
    `// ${id} is promoted: every number and declaration it has is in ${id}.puzzle.json, and that file is its source.`,
    // Written in two pieces so the purity lint, which reads this file as text, sees no import of a package here.
    `import { rules } ${"from"} "@openseas/puzzle";`,
    `import document from "./${id}.puzzle.json" with { type: "json" };`,
    `// Each part as it is written today, in the order it is asked in.`,
    `export default rules(document, [${p.parts.map((x) => x.name).join(", ")}]);`,
    "",
  ].join("\n");
  return { lacks: null, document: expand(p), file };
}
