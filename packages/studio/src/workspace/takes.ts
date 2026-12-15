import { read, start, type Composed, type Event, type Read, type Round } from "@openseas/puzzle";
import { playEntry, shownAfter, ticks, type ProjectEntry, type Shown } from "@openseas/projects";

/**
 * Takes (ADR 0147): every round a project's page plays is kept as its seed, its stage and its log, with a
 * record of what each entry did when it was played. A take holds no numbers of its own, so it is replayed on
 * the working copy as it now stands. Nothing here reads a clock or the page: the hook that plays a take, and
 * the timeline under the board, are built on these.
 */
export interface Take {
  readonly id: string;
  /** The take's number on the page, counting up: what the timeline calls it. */
  readonly n: number;
  readonly seed: string;
  readonly stage: string;
  readonly log: readonly ProjectEntry[];
  /** What each entry of the log did when it was played: the score after it, and the board it left. */
  readonly records: readonly TakeRecord[];
  /** How far a ticking take was played, in milliseconds of the round's own time. 0 for a still take. */
  readonly until: number;
  /** The take this one was branched from, by number, and where: after how many of its entries. */
  readonly from: { readonly n: number; readonly at: number; /** On a ticking take, the time it left at. */ readonly ms?: number } | null;
  /** The points marked on it, in the timeline's own measure (ADR 0147 decision 12). Left out where it has none. */
  readonly pins?: readonly Pin[];
  /** What the owner called it. A take with a name is kept until it is deleted. */
  readonly name?: string;
  /** The scenario it was opened from, by name (decision 14): Accept on it rewrites that scenario's record. */
  readonly scenario?: string;
}

/** A marked point on a take: after how many moves on a still take, at what time in milliseconds on a ticking one. */
export interface Pin {
  readonly at: number;
  readonly name?: string;
}

export interface TakeRecord {
  readonly score: number;
  readonly board: string;
}

/** How many takes the browser keeps of one project, the newest; past it the oldest are dropped (ADR 0147 decision 13). */
export const TAKES_KEPT = 20;

/** A board as a line of text, each piece's kind or state, row by row: what the HUD and a record both say of it. */
export const boardText = (round: Round): string =>
  read(round)
    .board.map((r) => r.map((p) => (p ? String(p.kind ?? p.state ?? p.piece) : "0")).join(""))
    .join("/");

/** What an entry did, read from the round it left. */
export const recordOf = (round: Round): TakeRecord => ({ score: read(round).score, board: boardText(round) });

/** The stage a take is dealt on, on the project as it stands: the one asked for, or the ladder's last where it has none. */
export const stageOf = (composed: Composed, stage: string): string => (composed.document.ladder.some((s) => s.stage === stage) ? stage : composed.document.ladder.at(-1)!.stage);

/** A take with nothing played: what a new round is, before its first move. */
export function dealt(takes: readonly Take[], seed: string, stage: string): Take {
  const n = Math.max(0, ...takes.map((t) => t.n)) + 1;
  return { id: `t${n}`, n, seed, stage, log: [], records: [], until: 0, from: null };
}

/**
 * A new take that shares everything of `of` before the playhead and nothing after (ADR 0147 decision 8):
 * `at` is how many of its entries it keeps, and `until` where a ticking take's own time stands.
 */
export function branched(takes: readonly Take[], of: Take, at: number, until: number): Take {
  const n = Math.max(0, ...takes.map((t) => t.n)) + 1;
  return { id: `t${n}`, n, seed: of.seed, stage: of.stage, log: of.log.slice(0, at), records: of.records.slice(0, at), until, from: { n: of.n, at, ...(until > 0 ? { ms: until } : {}) } };
}

/**
 * The takes kept after `take` is added or changed: in place where it is kept already, else last. A take
 * with nothing played is never kept but while it is the one on the board; past {@link TAKES_KEPT} the
 * oldest go.
 */
export function kept(takes: readonly Take[], take: Take): Take[] {
  const all = takes.some((t) => t.id === take.id) ? takes.map((t) => (t.id === take.id ? take : t)) : [...takes, take];
  const some = all.filter((t) => t.id === take.id || t.log.length > 0);
  // A take with a name or a pin is kept until it is deleted (decision 13): only the rest are counted and dropped.
  const loose = (t: Take): boolean => t.id !== take.id && !held(t);
  while (some.filter((t) => !held(t)).length > TAKES_KEPT && some.some(loose)) some.splice(some.findIndex(loose), 1);
  return some;
}

/**
 * A log played elsewhere, by a bot or kept as a witness round, as a take for the timeline (ADR 0147 decision 17):
 * its seed, its stage, as much of the log as the project takes as it stands, and a record of what each entry did,
 * read by replaying it. So it opens holding, and is read against that record from then on.
 */
export function takeOfLog(composed: Composed, seed: string, stage: string, entries: readonly ProjectEntry[], name: string): Omit<Take, "id" | "n"> {
  let at = start(composed, { seed, stage: stageOf(composed, stage) }) as Round;
  const live = ticks(at);
  const log: ProjectEntry[] = [];
  const records: TakeRecord[] = [];
  for (const entry of entries) {
    let next: Round;
    try {
      next = playEntry(at, entry);
    } catch {
      break;
    }
    if (next.last.refused) break;
    at = next;
    log.push(entry);
    records.push(recordOf(at));
  }
  return { seed, stage: at.stage, log, records, until: live ? (log.at(-1)?.at ?? 0) : 0, from: null, name };
}

/** A take the owner has marked as worth keeping: one with a name or a pin. */
export const held = (take: Take): boolean => (take.name ?? "") !== "" || (take.pins?.length ?? 0) > 0;

/** A take replayed: the round its log made, the round as the board shows it, and where the rules refused it. */
export interface Replayed {
  /** The round as far as its log was taken: what a move made now is played on. */
  readonly logged: Round;
  /** What the board is shown: the logged round, and on a ticking tempo time run on to the playhead. */
  readonly shown: Shown;
  /** The first entry the rules refused, by its place in the log, or null where every entry up to the playhead was taken. */
  readonly broke: number | null;
}

/**
 * A take replayed on the project as it stands (ADR 0147 decision 2), up to a playhead: on a still tempo how
 * many entries, on a ticking one a time in milliseconds, every entry at or before it played at its logged
 * time. The rules are always given the log's own times. Replay stops at the first entry the rules refuse:
 * a take is never repaired (decision 5), so what follows it is no round.
 */
export function replayed(composed: Composed, take: Take, head: number): Replayed {
  const first = start(composed, { seed: take.seed, stage: stageOf(composed, take.stage) }) as Round;
  const live = ticks(first);
  let round = first;
  let broke: number | null = null;
  for (let i = 0; i < take.log.length; i++) {
    const entry = take.log[i]!;
    if (live ? entry.at > head : i >= head) break;
    let next: Round;
    try {
      next = playEntry(round, entry);
    } catch {
      broke = i;
      break;
    }
    if (next.last.refused) {
      broke = i;
      break;
    }
    round = next;
  }
  return { logged: round, shown: shownAfter(null, round, live ? head : undefined), broke };
}

/** How a take stands on the project as it is now (ADR 0147 decision 4), every entry replayed. */
export interface Standing {
  /** The first entry whose board is no longer the one its record says was played on; null where every board is. */
  readonly diverged: number | null;
  /** The first entry the rules refuse; null where every entry is taken. */
  readonly broke: number | null;
  /** What each entry does now, as far as the rules take them: what Accept makes the take's record. */
  readonly now: readonly TakeRecord[];
  /** Where the take stands at the last entry the rules take: its score, and the tier that score is in. */
  readonly score: number;
  readonly tier: string | null;
}

/**
 * A take replayed whole on the project as it stands, and read against its record. It holds where both marks
 * are null, though what its moves paid may differ. It diverges at the first entry that is still taken and
 * leaves another board, and breaks at the first the rules refuse; what comes before a break still holds or
 * diverges. Nothing is repaired (decision 5).
 */
export function standing(composed: Composed, take: Take): Standing {
  let round = start(composed, { seed: take.seed, stage: stageOf(composed, take.stage) }) as Round;
  let diverged: number | null = null;
  let broke: number | null = null;
  const now: TakeRecord[] = [];
  for (let i = 0; i < take.log.length; i++) {
    let next: Round | null = null;
    try {
      next = playEntry(round, take.log[i]!);
    } catch {
      next = null;
    }
    if (!next || next.last.refused) {
      broke = i;
      break;
    }
    round = next;
    const record = recordOf(round);
    now.push(record);
    if (diverged === null && take.records[i] !== undefined && take.records[i]!.board !== record.board) diverged = i;
  }
  const end = read(round);
  return { diverged, broke, now, score: end.score, tier: end.tier };
}

/**
 * What a take paid when it was played against what it pays now, read at the last entry both have: null where
 * the two agree. A take that holds may still pay differently (decision 4), and that is all this says.
 */
export function repaid(take: Take, stands: Standing): { readonly then: number; readonly now: number } | null {
  const i = Math.min(take.records.length, stands.now.length) - 1;
  if (i < 0) return null;
  const then = take.records[i]!.score;
  const now = stands.now[i]!.score;
  return then === now ? null : { then, now };
}

/** A take's row in the stack: how deep it hangs under the takes it was branched from, and the one it left, where that is still kept. */
export interface Row {
  readonly take: Take;
  readonly depth: number;
  readonly parent: Take | null;
}

/**
 * The takes in the order their tracks are stacked (decision 9): a branch directly under the take it left, the
 * family with the newest take on top. A branch whose parent is gone stands as a family of its own.
 */
export function stacked(takes: readonly Take[]): Row[] {
  const byN = new Map(takes.map((t) => [t.n, t]));
  const parentOf = (t: Take): Take | null => (t.from ? (byN.get(t.from.n) ?? null) : null);
  const kids = new Map<number, Take[]>();
  const roots: Take[] = [];
  for (const t of takes) {
    const p = parentOf(t);
    if (p) kids.set(p.n, [...(kids.get(p.n) ?? []), t]);
    else roots.push(t);
  }
  const newest = (t: Take): number => Math.max(t.n, ...(kids.get(t.n) ?? []).map(newest));
  const rows: Row[] = [];
  const walk = (t: Take, depth: number): void => {
    rows.push({ take: t, depth, parent: parentOf(t) });
    for (const k of [...(kids.get(t.n) ?? [])].sort((a, b) => a.n - b.n)) walk(k, depth + 1);
  };
  for (const r of [...roots].sort((a, b) => newest(b) - newest(a))) walk(r, 0);
  return rows;
}

/** The entry under the playhead as the readouts say it (ADR 0146 decision 7): what it reported, and the round it left. */
export interface Under {
  /** Its place in the log; -1 at the deal. */
  readonly index: number;
  /** The move's or the signal's id, or null for an entry that is neither. */
  readonly name: string | null;
  readonly events: readonly Event[];
  /** What the score gained across it. */
  readonly gained: number;
  /** The round as the entry left it. */
  readonly after: Read;
}

/** How many of a take's entries stand at or before a playhead. */
export const entriesAt = (take: Take, live: boolean, head: number): number => (live ? take.log.filter((e) => e.at <= head).length : Math.min(take.log.length, Math.max(0, Math.floor(head))));

/**
 * The entry under the playhead, replayed on the project as it stands: the events the engine reported for it
 * and what the score gained. It reads the round and computes nothing of it. Null where the rules refuse an
 * entry before it.
 */
export function under(composed: Composed, take: Take, count: number): Under | null {
  let round = start(composed, { seed: take.seed, stage: stageOf(composed, take.stage) }) as Round;
  let before = read(round).score;
  for (let i = 0; i < count; i++) {
    before = read(round).score;
    try {
      round = playEntry(round, take.log[i]!);
    } catch {
      return null;
    }
    if (round.last.refused) return null;
  }
  const after = read(round);
  if (count === 0) return { index: -1, name: null, events: [], gained: 0, after };
  const entry = take.log[count - 1] as unknown as { move?: { move?: string }; signal?: { signal?: string } };
  return { index: count - 1, name: entry.move?.move ?? entry.signal?.signal ?? null, events: round.last.events, gained: after.score - before, after };
}

/**
 * The take with what it does now as its record (decision 6): a change that was meant stops reading as a
 * divergence. Entries past a break keep the record they had, since they are no round now.
 */
export const accepted = (take: Take, stands: Standing): Take => ({ ...take, records: [...stands.now, ...take.records.slice(stands.now.length)] });

/** The take with its pin at `at` named, or, given null, removed. */
export function repinned(take: Take, at: number, name: string | null): Take {
  const pins = take.pins ?? [];
  if (name === null) return { ...take, pins: pins.filter((p) => p.at !== at) };
  return { ...take, pins: pins.map((p) => (p.at !== at ? p : name === "" ? { at } : { at, name })) };
}

/** The take with a pin set at `at`, or with the pin there removed. A pin at the deal marks nothing and is not set. */
export function pinned(take: Take, at: number): Take {
  const pins = take.pins ?? [];
  if (pins.some((p) => p.at === at)) return { ...take, pins: pins.filter((p) => p.at !== at) };
  if (at <= 0) return take;
  return { ...take, pins: [...pins, { at }].sort((a, b) => a.at - b.at) };
}

/**
 * The snippet a playhead that has just come to `head` is in (ADR 0147 decision 12, ADR 0167): the stretch from the
 * pinned move at or before it to the next pinned move after it, both moves in it, the deal and the take's end
 * standing in where there is no pin on a side. A pinned move ends one snippet and starts the next, and read alone
 * it starts one; `snippetHeld` says which it is for a playhead that came from somewhere. Null on a take with no pin.
 */
export function snippetAt(take: Take, head: number, end: number): readonly [number, number] | null {
  const pins = (take.pins ?? []).map((p) => p.at).filter((at) => at > 0 && at <= end);
  if (pins.length === 0) return null;
  const from = Math.max(0, ...pins.filter((at) => at <= head && at < end));
  const to = Math.min(end, ...pins.filter((at) => at > from && at > head));
  return to > from ? [from, to] : null;
}

/**
 * The snippet the playhead is in, given the one it was in (ADR 0167): a snippet is kept until the playhead leaves
 * it, so a playhead that comes to rest on its last pinned move is still in it. A snippet the take's pins no longer
 * make is not kept.
 */
export function snippetHeld(take: Take, head: number, end: number, held: readonly [number, number] | null): readonly [number, number] | null {
  if (held && head >= held[0] && head <= held[1]) {
    const pins = (take.pins ?? []).map((p) => p.at).filter((at) => at > 0 && at <= end);
    const edge = (at: number, side: number): boolean => at === side || pins.includes(at);
    if (held[1] > held[0] && edge(held[0], 0) && edge(held[1], end) && !pins.some((at) => at > held[0] && at < held[1])) return held;
  }
  return snippetAt(take, head, end);
}

/** Where a take ends: on a still tempo its entries, on a ticking one the time it was played to. */
export const endOf = (take: Take, live: boolean): number => (live ? Math.max(take.until, take.log.at(-1)?.at ?? 0) : take.log.length);

/** Where each entry of a take falls on its timeline, in the timeline's own measure. */
export const marksOf = (take: Take, live: boolean): number[] => take.log.map((e, i) => (live ? e.at : i + 1));

/** Where to step from `head`, a move at a time: the playhead of the entry before or after it. */
export function stepFrom(take: Take, live: boolean, head: number, by: -1 | 1): number {
  const end = endOf(take, live);
  if (!live) return Math.max(0, Math.min(end, head + by));
  const marks = marksOf(take, live);
  if (by > 0) return marks.find((m) => m > head) ?? end;
  return [...marks].reverse().find((m) => m < head) ?? 0;
}

/** A time on a ticking take's timeline, in seconds to a tenth. */
export const secondsOf = (ms: number): string => (ms / 1000).toFixed(1);

const KEY = (project: string): string => `openseas.studio.takes.${project}`;

/** The takes the browser keeps of a project (ADR 0147 decision 13). A store that cannot be read keeps none. */
export function loadTakes(project: string): Take[] {
  try {
    const raw = window.localStorage.getItem(KEY(project));
    const all = raw ? (JSON.parse(raw) as Take[]) : [];
    return Array.isArray(all) ? all.filter((t) => t && typeof t.id === "string" && Array.isArray(t.log)) : [];
  } catch {
    return [];
  }
}

export function saveTakes(project: string, takes: readonly Take[]): void {
  try {
    window.localStorage.setItem(KEY(project), JSON.stringify(takes.filter((t) => t.log.length > 0)));
  } catch {
    // A browser that keeps nothing keeps no takes: the page plays on.
  }
}
