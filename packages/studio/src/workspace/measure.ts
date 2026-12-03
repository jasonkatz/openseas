import { GENERIC_BOTS, tierStartsFrom, type BotScores, type GenericBot, type ProjectRound, type TierStarts } from "@openseas/bots/project";
import { playEntry, ticks } from "@openseas/projects";
import { start, type Composed, type Document, type Round } from "@openseas/puzzle";
import { recordOf, type Take, type TakeRecord } from "./takes.js";

/**
 * Measure (ADR 0150): what the bench shows in the board's place when many rounds are wanted. The three generic
 * bots (ADR 0144) play the working copy over the same seeds, at its defaults and on the whole puzzle. Nothing
 * here plays a round or reads the page: the worker plays, and these read what it sends back.
 */

/** How many seeds a run may be asked for. Twelve is what the rule for tier starts is read over. */
export const MEASURE_SEEDS = [4, 12, 24] as const;
export const MEASURE_DEFAULT_SEEDS = 12;

/** A run: every round the three bots played on the project as it stood, each bot's in the order of the seeds. */
export interface Run {
  /** What the project was when it was played: a run is out of date once this is no longer the project's. */
  readonly of: string;
  readonly seeds: number;
  readonly rounds: Readonly<Record<GenericBot, readonly ProjectRound[]>>;
}

export type MeasureRequest = { readonly id: string; readonly files: Readonly<Record<string, string>>; readonly seeds: number };
export type MeasureReply = { readonly type: "round"; readonly round: ProjectRound } | { readonly type: "done" } | { readonly type: "error"; readonly message: string };

export const emptyRun = (of: string, seeds: number): Run => ({ of, seeds, rounds: { careless: [], "one move": [], rollout: [] } });

/** A run with one more round, in its bot's row. */
export const withRound = (run: Run, round: ProjectRound): Run => ({ ...run, rounds: { ...run.rounds, [round.bot]: [...run.rounds[round.bot], round] } });

export const roundsPlayed = (run: Run): number => GENERIC_BOTS.reduce((n, bot) => n + run.rounds[bot].length, 0);
/** Whether every bot has played every seed. */
export const whole = (run: Run): boolean => GENERIC_BOTS.every((bot) => run.rounds[bot].length === run.seeds);

export const meanOf = (rounds: readonly ProjectRound[]): number | null => (rounds.length === 0 ? null : rounds.reduce((a, r) => a + r.score, 0) / rounds.length);

const scoresOf = (run: Run): BotScores => Object.fromEntries(GENERIC_BOTS.map((bot) => [bot, run.rounds[bot].map((r) => r.score)])) as unknown as BotScores;

/** Where the rule (ADR 0144 decision 3) starts each tier on a whole run, or why it starts none. */
export const startsOf = (run: Run): TierStarts | { readonly problem: string } => tierStartsFrom(scoresOf(run));

/**
 * How a whole run's tier starts stand against the document's: `unset` where it has none, `match`, or
 * `differs`. `none` where the bots do not come apart and the rule sets nothing, with why.
 */
export function owed(run: Run, doc: Document): { readonly is: "unset" | "match" | "differs"; readonly starts: TierStarts } | { readonly is: "none"; readonly problem: string } {
  const starts = startsOf(run);
  if ("problem" in starts) return { is: "none", problem: starts.problem };
  const has = doc.evaluation?.tierStarts;
  if (!has) return { is: "unset", starts };
  return { is: (Object.keys(starts) as (keyof TierStarts)[]).every((tier) => has[tier] === starts[tier]) ? "match" : "differs", starts };
}

/** The document with its tier starts set to a run's. Its pace window is kept, or begins at ten seconds. */
export const withStarts = (doc: Document, starts: TierStarts): Document => ({ ...doc, evaluation: { tierStarts: starts, paceWindowSeconds: doc.evaluation?.paceWindowSeconds ?? 10 } });

/** The tier a score is in by the document's starts, or null where its rounds are not judged. */
export function tierOf(doc: Document, score: number): string | null {
  const has = doc.evaluation?.tierStarts;
  if (!has) return null;
  return score >= has.legendary ? "legendary" : score >= has.masterful ? "masterful" : score >= has.sharp ? "sharp" : score >= has.steady ? "steady" : "green";
}

/** A seed as a take's name says it: the number the runner counts it by, which is the end of the seed itself. */
export const seedLabel = (seed: string): string => seed.replace(/^\D+/, "");

/**
 * A round a bot played, as a take for the timeline (ADR 0147 decision 17): its seed, the whole puzzle's stage,
 * its log, and a record of what each entry did, read by replaying it on the project it was played on.
 */
export function takeOfRound(composed: Composed, round: ProjectRound, name: string): Omit<Take, "id" | "n"> {
  const stage = composed.document.ladder.at(-1)!.stage;
  let at = start(composed, { seed: round.seed, stage }) as Round;
  const live = ticks(at);
  const records: TakeRecord[] = [];
  const log = [];
  for (const entry of round.log) {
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
  return { seed: round.seed, stage, log, records, until: live ? (log.at(-1)?.at ?? 0) : 0, from: null, name };
}
