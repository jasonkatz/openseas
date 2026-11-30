import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hint, play, preview, read, start, type AnyMove, type Composed, type Event, type Read, type Round } from "@openseas/puzzle";
import { shownAfter, ticks, type Shown } from "@openseas/projects";

export { cellsOf } from "@openseas/projects";

export interface Playing {
  readonly round: Round<AnyMove> | null;
  readonly key: string;
  readonly events: readonly Event[];
  readonly now: Read | null;
  /** True when the round runs on its own clock (a ticking tempo, ADR 0111). */
  readonly live: boolean;
  /** Why the last move was refused, by the key the puzzle's words say it with. */
  readonly refused: string | null;
  readonly problem: string | null;
  /** Makes a move the board handed back. */
  move(move: AnyMove): void;
  /** What a move would do, tried on a copy of the round: the board asks while a gesture is under way. */
  preview(move: AnyMove): readonly Event[] | null;
  hint(): AnyMove | null;
  /** The clock of a round that runs on one, for the transport under the board; null for a round that waits on its moves. */
  readonly clock: RoundClock | null;
}

/** A ticking round's clock, as the transport drives it: held, stepped on a tick while held, and run slower or faster. */
export interface RoundClock {
  readonly paused: boolean;
  readonly speed: number;
  pause(): void;
  resume(): void;
  step(): void;
  setSpeed(speed: number): void;
}

/**
 * A round of a project on the workspace's board. It counts for nothing (ADR 0102): it is played here, by
 * the same engine every host runs, from a seed and a stage, and starts again whenever the document changes.
 * A round on a ticking tempo runs on with the page's clock from the moment it is dealt (ADR 0111). That clock
 * is the page's to hold, step and speed (ADR 0138): the round's time is what the clock has run, so a held
 * round takes no tick and a move made on it lands at the moment it was held.
 */
export function useRound(composed: Composed | null, seed: string, stage: string, generation: string): Playing {
  const key = `${seed}/${stage}/${generation}`;
  const first = useMemo(() => {
    if (!composed) return { round: null, problem: null, at: 0 };
    try {
      const at = composed.document.ladder.some((s) => s.stage === stage) ? stage : composed.document.ladder.at(-1)!.stage;
      return { round: start(composed, { seed, stage: at }) as Round<AnyMove>, problem: null, at: performance.now() };
    } catch (e) {
      return { round: null, problem: (e as Error).message, at: 0 };
    }
    // The key names the round: a new document, parts file, seed or stage deals a new one. A project opened again
    // with the same two (its skin redrawn, a word rewritten) composes anew and is the same puzzle: the round goes on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composed === null, key]);
  type State = { key: string; base: Round<AnyMove> | null; round: Round<AnyMove> | null; shown: Shown | null; refused: string | null };
  const [state, setState] = useState<State>({ key: "", base: null, round: null, shown: null, refused: null });
  const current: State =
    state.base === first.round && state.key === key ? state : { key, base: first.round, round: first.round, shown: first.round ? shownAfter(null, first.round as Round) : null, refused: null };
  if (current !== state) setState(current);
  const live = current.round !== null && ticks(current.round as Round);

  // The round's own time: what its clock has run since it was dealt, never before what has been shown. The
  // clock runs at a speed and can be held; a new round starts it again, running, at the speed it had.
  const latest = useRef(current);
  latest.current = current;
  const time = useRef({ of: first, base: 0, anchor: first.at, rate: 1, paused: false });
  const [paused, setPaused] = useState(false);
  const [speed, setSpeedState] = useState(1);
  if (time.current.of !== first) {
    time.current = { of: first, base: 0, anchor: first.at, rate: time.current.rate, paused: false };
    if (paused) setPaused(false);
  }
  const run = useCallback((): number => {
    const c = time.current;
    return c.paused ? c.base : c.base + (performance.now() - c.anchor) * c.rate;
  }, []);
  const settle = useCallback((): void => {
    time.current.base = run();
    time.current.anchor = performance.now();
  }, [run]);
  const elapsed = useCallback((): number => Math.max(latest.current.shown?.round.state.time ?? 0, Math.floor(run())), [run]);
  /** Show the round as far as its clock has run. */
  const advanceShown = useCallback(
    (): void =>
      setState((s) => {
        if (!s.round || !s.shown || s !== latest.current || read(s.shown.round, { at: s.shown.round.state.time }).ended !== null) return s;
        return { ...s, shown: shownAfter(s.shown, s.round as Round, elapsed()) };
      }),
    [elapsed],
  );
  const tempo = live ? current.round!.puzzle.document.round.tempo : null;
  const tickMs = tempo && tempo.kind === "ticking" ? tempo.tickMs : 1000;

  useEffect(() => {
    if (!live || paused) return;
    const id = window.setInterval(advanceShown, tickMs / speed);
    return () => window.clearInterval(id);
  }, [live, current.key, advanceShown, tickMs, paused, speed]);

  const clock = useMemo<RoundClock | null>(
    () =>
      live
        ? {
            paused,
            speed,
            pause: () => {
              settle();
              time.current.paused = true;
              setPaused(true);
            },
            resume: () => {
              time.current.anchor = performance.now();
              time.current.paused = false;
              setPaused(false);
            },
            step: () => {
              settle();
              time.current.base += tickMs;
              advanceShown();
            },
            setSpeed: (next) => {
              if (!(next > 0)) return;
              settle();
              time.current.rate = next;
              setSpeedState(next);
            },
          }
        : null,
    [live, paused, speed, settle, advanceShown, tickMs],
  );

  const move = useCallback(
    (m: AnyMove) => {
      const round = current.round;
      if (!round) return;
      const next = live ? play(round, m, { at: elapsed() }) : play(round, m);
      if (next.last.refused) return setState({ ...current, refused: next.last.refused });
      setState({ ...current, round: next, shown: shownAfter(current.shown, next as Round), refused: null });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [current, composed, live, elapsed],
  );
  const tryMove = useCallback((m: AnyMove) => (current.shown ? preview(current.shown.round as Round<AnyMove>, m) : null), [current.shown]);
  const giveHint = useCallback(() => (current.shown ? hint(current.shown.round as Round<AnyMove>) : null), [current.shown]);
  const shownRound = current.shown?.round ?? null;
  return {
    round: current.round,
    key,
    events: current.shown?.events ?? [],
    now: shownRound ? read(shownRound, live ? { at: shownRound.state.time } : {}) : null,
    live,
    refused: current.refused,
    problem: first.problem,
    move,
    preview: tryMove,
    hint: giveHint,
    clock,
  };
}
