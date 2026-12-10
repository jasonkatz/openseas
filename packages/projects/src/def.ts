import { Hasher, InvalidMoveError, type PuzzleDef, type PuzzleId, type PuzzleSummary } from "@openseas/engine";
import { advance, play, read, relationProblem, signal, start, type AnyMove, type AnySignal, type Composed, type Round, type Setting } from "@openseas/puzzle";
import { settingProblem } from "./project.js";

/**
 * One entry of a project's round as a host logs it (ADR 0106): a move the player made, a signal the host sent
 * in, or, on a ticking tempo, time passing alone, so the server's round has run as far as the board's (ADR
 * 0111). Each is at its time in milliseconds from the round's start. The server replays exactly these.
 */
export type ProjectEntry = { readonly move: AnyMove; readonly at: number } | { readonly signal: AnySignal; readonly at: number } | { readonly at: number };

/** Plays one entry on a round: the one way every host and the server do it. */
export function playEntry(round: Round, entry: ProjectEntry): Round {
  if ("signal" in entry) return signal(round, entry.signal, { at: entry.at });
  if ("move" in entry) return play(round as Round<AnyMove>, entry.move, { at: entry.at });
  return advance(round, { at: entry.at });
}

/** A project's settings for one round: a value for every setting its document declares. */
export type ProjectSettings = Readonly<Record<string, Setting>>;

/** Every setting at its default: what a host deals unless it says otherwise. */
export const defaultsOf = (p: Composed): ProjectSettings => Object.fromEntries(p.document.settings.map((s) => [s.id, s.default]));

/** A fingerprint of everything a round holds, for the server and the client to agree on after every entry. */
export function hashRound(round: Round): string {
  return new Hasher().str(JSON.stringify(round.state)).digest();
}

/** The score, the moves and the best streak of a round so far. */
export function summarizeRound(round: Round): PuzzleSummary {
  const now = read(round);
  return { score: now.score, moves: now.movesMade, bestCombo: (round.state as { best?: number }).best ?? 0 };
}

/**
 * A project as every host drives a puzzle (ADR 0015, ADR 0106): dealt from a seed and settings, played an
 * entry at a time, refused moves thrown as the engine's own error, and fingerprinted after each. Any project
 * plays through this, so a host has one seam for all of them.
 */
export function projectDef(id: PuzzleId, p: Composed): PuzzleDef<Round, ProjectEntry, ProjectSettings> {
  return {
    id,
    version: p.document.version,
    stageOf: (round) => round.stage,
    defaultConfig: defaultsOf(p),
    validateConfig(settings) {
      for (const s of p.document.settings) {
        const wrong = settingProblem(s, settings[s.id] ?? s.default);
        if (wrong) throw new Error(`${id}: ${wrong}`);
      }
      // And to what the settings keep between one another (ADR 0165).
      const broke = relationProblem(p.document, settings);
      if (broke) throw new Error(`${id}: ${broke}`);
    },
    create: (seed, settings) => start(p, { seed, settings }) as Round,
    reduce(round, entry) {
      let next: Round;
      // Whatever the loop will not take, a time run backwards or a signal the document does not declare, is a
      // move the host refuses: never an error that escapes it.
      try {
        next = playEntry(round, entry);
      } catch (e) {
        throw new InvalidMoveError(e instanceof Error ? e.message : String(e), entry);
      }
      if (next.last.refused) throw new InvalidMoveError(next.last.refused, entry);
      return next;
    },
    hash: hashRound,
    summarize: summarizeRound,
    isFinished: (round) => read(round).ended !== null,
    maxMoves: () => p.document.round.logLimit,
    moveTimeMs: (entry) => entry.at,
  };
}
