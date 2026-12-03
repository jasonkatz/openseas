/**
 * A project as the bot runner plays it (ADR 0144): any puzzle in `puzzles/<id>/`, taught to the runner from
 * its document and its rules alone, with nothing written for it. A choice is one move the rules list, made at
 * a person's pace. So the three bots every puzzle gets play every project, and where its tiers start is read
 * from how they score.
 */
import type { PuzzleDef, PrototypePuzzleId } from "@openseas/engine";
import { projectDef, type ProjectEntry, type ProjectSettings } from "@openseas/projects";
import { advance, listMoves, read, type AnyMove, type Composed, type Round, type Tier } from "@openseas/puzzle";
import { carelessBot, oneMoveBot, playRound, rolloutBot, type AnyBotGame, type Bot, type Choice, type RolloutOptions } from "./core.js";

/** How long a person takes over a move, in milliseconds. The same pace a witness round is played at. */
export const MOVE_MS = 1500;
/**
 * The most choices the rollout bot weighs at each decision it plays on, taken at random from those the rules
 * list. A board may offer hundreds, and playing on weighs them many times over. The decision itself weighs all.
 */
export const PLAYED_ON_MOST = 12;

/** How long a round of a project may last, in seconds: its clock, or its budget of moves at a person's pace. */
export function roundSecondsOf(p: Composed, settings: ProjectSettings): number {
  const clock = p.document.round.ends.find((e) => e.by === "clock");
  if (clock) return settings[clock.setting] as number;
  const budget = p.document.round.ends.find((e) => e.by === "budget");
  const moves = budget ? (settings[budget.setting] as number) : p.document.round.logLimit;
  return (Math.min(moves, p.document.round.logLimit) * MOVE_MS) / 1000;
}

/** The round as a player sees it when the next move is due: on a ticking tempo, run on to that time. */
const due = (round: Round): { at: number; seen: Round } => {
  const at = round.state.time + MOVE_MS;
  return { at, seen: round.puzzle.document.round.tempo.kind === "ticking" ? advance(round, { at }) : round };
};

/**
 * A project taught to the runner. `open` is false for a puzzle whose rules list no moves: nothing can be
 * weighed, so only the careless bot could play, and it has nothing to choose from either.
 */
export function projectGame(id: string, p: Composed): AnyBotGame<Round, ProjectEntry> {
  const def = projectDef(id as never, p) as unknown as PuzzleDef<Round, ProjectEntry, unknown>;
  return {
    id: id as PrototypePuzzleId,
    def,
    pace: `a move every ${MOVE_MS / 1000} s`,
    elapsed: (round) => round.state.time / 1000,
    choices(round): Choice<ProjectEntry>[] {
      if (read(round).ended !== null) return [];
      const { at, seen } = due(round);
      if (read(seen, { at }).ended !== null) return [];
      return listMoves(seen as Round<AnyMove>).map((move) => ({ moves: [{ move, at }] }));
    },
    end: (_round, roundSeconds) => ({ at: roundSeconds * 1000 }),
    open: p.rules.listMoves !== undefined,
    // A round keeps a stream for each draw and what is left in each bag (ADR 0075): all drawn afresh.
    reseed: (round, seed) => ({ ...round, state: { ...round.state, streams: {}, bags: {}, streamKey: seed } }) as Round,
  };
}

/**
 * How far the rollout bot looks on a project. Narrower than the runner's own: a project's round is played on
 * the loop, a list of moves weighed at each step, and the wider search takes minutes a round.
 */
export const PROJECT_ROLLOUT: RolloutOptions = { width: 4, tries: 2, depth: 3 };

/** The one-move bot as the rollout bot plays on with it: the best of a few choices taken at random, by what each scores now. */
function fewMovesBot(most: number): Bot<Round, ProjectEntry> {
  return {
    name: "few moves",
    about: `Takes the best of ${most} choices taken at random.`,
    choose(round, ctx) {
      const all = ctx.game.choices(round);
      const few = all.length <= most ? all : Array.from({ length: most }, () => ctx.rng.pick(all));
      let best: Choice<ProjectEntry> | null = null;
      let top = -Infinity;
      for (const choice of few) {
        const after = ctx.apply(round, choice);
        if (after !== null && ctx.score(after) > top) [best, top] = [choice, ctx.score(after)];
      }
      return best;
    },
  };
}

/** The three bots every puzzle gets, by the names the runner gives them. */
export const GENERIC_BOTS = ["careless", "one move", "rollout"] as const;
export type GenericBot = (typeof GENERIC_BOTS)[number];

/** What each generic bot scored on a project, over the same seeds. */
export type BotScores = Readonly<Record<GenericBot, readonly number[]>>;

/** The seed of a project's nth round, counted from 0: the seeds the three bots share (ADR 0144 decision 3). */
export const seedOf = (n: number): string => `starts-${n}`;

/** One round a generic bot played on a project: its seed, what it scored, and the whole log, the end included. */
export interface ProjectRound {
  readonly bot: GenericBot;
  readonly seed: string;
  readonly score: number;
  readonly log: readonly ProjectEntry[];
}

/**
 * A project made ready for the three generic bots, at its defaults and on the whole puzzle: `play` is one
 * round of one bot on one seed. Or why no bot can play it.
 */
export function projectRounds(id: string, p: Composed): { play(bot: GenericBot, seed: string): ProjectRound } | { readonly problem: string } {
  const game = projectGame(id, p);
  if (!game.open) return { problem: "its rules list no moves, so no bot can weigh one" };
  const settings = game.def.defaultConfig as ProjectSettings;
  const roundSeconds = roundSecondsOf(p, settings);
  const bots: Record<GenericBot, Bot<Round, ProjectEntry>> = { careless: carelessBot(), "one move": oneMoveBot(), rollout: rolloutBot(PROJECT_ROLLOUT, "rollout", fewMovesBot(PLAYED_ON_MOST)) };
  return {
    play(bot, seed) {
      const { score, log } = playRound(game, bots[bot], seed, settings, roundSeconds);
      return { bot, seed, score, log };
    },
  };
}

/** Plays each of the three generic bots on a project, a round a seed, at its defaults and on the whole puzzle. */
export function playProject(id: string, p: Composed, seeds: number, onRound?: (bot: string, seed: number, score: number) => void): BotScores | { readonly problem: string } {
  const rounds = projectRounds(id, p);
  if ("problem" in rounds) return rounds;
  const out: Record<string, number[]> = {};
  for (const bot of GENERIC_BOTS) {
    out[bot] = [];
    for (let n = 0; n < seeds; n++) {
      const { score } = rounds.play(bot, seedOf(n));
      out[bot]!.push(score);
      onRound?.(bot, n, score);
    }
  }
  return out as unknown as BotScores;
}

const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
/** A score as a tier start is written: a whole number, to the nearest ten once it is past two hundred. */
const tidy = (score: number): number => (score > 200 ? Math.round(score / 10) * 10 : Math.round(score));

export type TierStarts = Readonly<Record<Exclude<Tier, "green">, number>>;

/**
 * Where a puzzle's tiers start, from how the three generic bots scored (ADR 0144):
 *
 * - Steady starts halfway from the careless bot's mean to the one-move bot's, so play at random reads Green.
 * - Sharp starts at the one-move bot's mean: taking the best move in sight, and looking no further.
 * - Masterful starts at the rollout bot's mean: planning a few moves on.
 * - Legendary starts a tenth above the best single round any of the three played, so no bot reaches it.
 *
 * Or why they cannot be set: the bots do not come apart, which is the puzzle's to answer and no number's.
 */
export function tierStartsFrom(scores: BotScores): TierStarts | { readonly problem: string } {
  const [careless, one, rollout] = [mean(scores.careless), mean(scores["one move"]), mean(scores.rollout)];
  if (one <= careless) return { problem: `taking the best move in sight scores ${Math.round(one)}, no more than play at random, ${Math.round(careless)}` };
  if (rollout <= one) return { problem: `planning ahead scores ${Math.round(rollout)}, no more than taking the best move in sight, ${Math.round(one)}` };
  const best = Math.max(...scores.careless, ...scores["one move"], ...scores.rollout);
  const starts = { steady: tidy(careless + (one - careless) / 2), sharp: tidy(one), masterful: tidy(rollout), legendary: Math.max(tidy(best * 1.1), best + 1) };
  const rising = [starts.steady, starts.sharp, starts.masterful, starts.legendary].every((n, i, all) => n > (all[i - 1] ?? 0));
  return rising ? starts : { problem: `the bots score too close to tell four tiers apart: ${Math.round(careless)}, ${Math.round(one)} and ${Math.round(rollout)}, best ${best}` };
}
