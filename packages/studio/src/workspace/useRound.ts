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
}

/**
 * A round of a project on the workspace's board. It counts for nothing (ADR 0102): it is played here, by
 * the same engine every host runs, from a seed and a stage, and starts again whenever the document changes.
 * A round on a ticking tempo runs on with the page's clock from the moment it is dealt (ADR 0111).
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

  // The round's own time: milliseconds since it was dealt, never before what has been shown.
  const latest = useRef(current);
  latest.current = current;
  const elapsed = useCallback((): number => Math.max(latest.current.shown?.round.state.time ?? 0, Math.floor(performance.now() - first.at)), [first.at]);

  useEffect(() => {
    if (!live) return;
    const tempo = current.round!.puzzle.document.round.tempo;
    const id = window.setInterval(
      () =>
        setState((s) => {
          if (!s.round || !s.shown || s !== latest.current || read(s.shown.round, { at: s.shown.round.state.time }).ended !== null) return s;
          return { ...s, shown: shownAfter(s.shown, s.round as Round, elapsed()) };
        }),
      tempo.kind === "ticking" ? tempo.tickMs : 1000,
    );
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, current.key, elapsed]);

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
  };
}
