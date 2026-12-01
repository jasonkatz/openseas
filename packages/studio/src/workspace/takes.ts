import { read, start, type Composed, type Round } from "@openseas/puzzle";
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
  readonly from: { readonly n: number; readonly at: number } | null;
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
  return { id: `t${n}`, n, seed: of.seed, stage: of.stage, log: of.log.slice(0, at), records: of.records.slice(0, at), until, from: { n: of.n, at } };
}

/**
 * The takes kept after `take` is added or changed: in place where it is kept already, else last. A take
 * with nothing played is never kept but while it is the one on the board; past {@link TAKES_KEPT} the
 * oldest go.
 */
export function kept(takes: readonly Take[], take: Take): Take[] {
  const all = takes.some((t) => t.id === take.id) ? takes.map((t) => (t.id === take.id ? take : t)) : [...takes, take];
  const some = all.filter((t) => t.id === take.id || t.log.length > 0);
  while (some.length > TAKES_KEPT) some.splice(some.findIndex((t) => t.id !== take.id), 1);
  return some;
}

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
