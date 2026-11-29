import { advance, start, type Event, type Round } from "@openseas/puzzle";
import { playEntry, type ProjectEntry } from "./def.js";

/**
 * What the one board is shown of a round: the round as far as it has run, and every event it has made, in
 * order. On a ticking tempo it runs ahead of the logged round, by time alone (ADR 0109); every other round
 * shows just what its log made.
 */
export interface Shown {
  readonly seed: string;
  /** How many of the logged round's entries it has taken. */
  readonly logged: number;
  readonly round: Round;
  readonly events: readonly Event[];
}

/** Whether a round runs on its own clock, ticking whether a move is made or not. */
export const ticks = (round: Round): boolean => round.puzzle.document.round.tempo.kind === "ticking";

/** The round dealt again and its log played in, every event kept. */
function rebuilt(logged: Round): Shown {
  let round = start(logged.puzzle, { seed: logged.seed, settings: logged.settings, stage: logged.stage }) as Round;
  const events = [...round.last.events];
  for (const e of logged.log as readonly ProjectEntry[]) {
    round = playEntry(round, e);
    events.push(...round.last.events);
  }
  return { seed: logged.seed, logged: logged.log.length, round, events };
}

/**
 * What the board is shown next: what it was shown, with the logged round's new entries played on, and, on a
 * ticking tempo, time run on to `at`. An entry the shown round has already run past by time alone adds only what
 * it brings: time passing it has shown already, and a move or a signal is played at its own time, which a host
 * never stamps before what it has shown. A round dealt again, or handed back, is played again from its log.
 */
export function shownAfter(prev: Shown | null, logged: Round, at?: number): Shown {
  let next: Shown | null = prev && prev.seed === logged.seed && prev.logged <= logged.log.length ? prev : null;
  if (next && next.logged < logged.log.length) {
    let round = next.round;
    const events = [...next.events];
    for (const e of (logged.log as readonly ProjectEntry[]).slice(next.logged)) {
      if (!("move" in e) && !("signal" in e) && e.at <= round.state.time) continue;
      if (e.at < round.state.time) {
        next = null;
        break;
      }
      round = playEntry(round, e);
      events.push(...round.last.events);
    }
    if (next) next = { seed: logged.seed, logged: logged.log.length, round, events };
  }
  if (!next) next = rebuilt(logged);
  if (at === undefined || !ticks(logged) || at <= next.round.state.time || next.round.state.ended) return next;
  const round = advance(next.round, { at });
  return round.last.events.length === 0 ? { ...next, round } : { ...next, round, events: [...next.events, ...round.last.events] };
}
