// Cooling as the tests play it: the project the game deals (ADR 0106), driven through the host's seam.
import type { PuzzleDef } from "@openseas/engine";
import { GAME_PUZZLES, type ProjectEntry, type ProjectSettings } from "@openseas/projects";
import { listMoves, read, type Round } from "@openseas/puzzle";

export const COOLING = GAME_PUZZLES.cooling as unknown as PuzzleDef<Round, ProjectEntry, ProjectSettings>;

/** The first move the board takes, at the round's own time. */
export function firstLegal(round: Round): ProjectEntry {
  for (const move of listMoves(round)) {
    const entry = { move, at: round.state.time };
    try {
      COOLING.reduce(round, entry);
      return entry;
    } catch {
      /* the next one */
    }
  }
  throw new Error("no legal move");
}

/** A move that scores, or the first legal one when none does. */
export function scoringMove(round: Round): ProjectEntry {
  for (const move of listMoves(round)) {
    const entry = { move, at: round.state.time };
    try {
      if (read(COOLING.reduce(round, entry)).score > read(round).score) return entry;
    } catch {
      /* the next one */
    }
  }
  return firstLegal(round);
}

/** The ship's heat, as the board logs it: the signal `level`. */
export const heatEntry = (row: number, round: Round): ProjectEntry => ({ signal: { signal: "level", value: row }, at: round.state.time });
