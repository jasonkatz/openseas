import { useCallback, useMemo, useState } from "react";
import { hint, play, read, start, type AnyMove, type Cell, type Composed, type Event, type Read, type Round } from "@openseas/puzzle";
import { boardMove, moveOfCells } from "@openseas/projects";

export { boardMove, cellsOf } from "@openseas/projects";

export interface Playing {
  readonly round: Round<AnyMove> | null;
  readonly key: string;
  readonly events: readonly Event[];
  readonly now: Read | null;
  /** Why the last move was refused, by the key the puzzle's words say it with. */
  readonly refused: string | null;
  readonly problem: string | null;
  move(cells: readonly Cell[]): void;
  hint(): AnyMove | null;
}

/**
 * A round of a project on the workspace's board. It counts for nothing (ADR 0102): it is played here, by
 * the same engine every host runs, from a seed and a stage, and starts again whenever the document changes.
 */
export function useRound(composed: Composed | null, seed: string, stage: string, generation: string): Playing {
  const key = `${seed}/${stage}/${generation}`;
  const first = useMemo(() => {
    if (!composed) return { round: null, problem: null };
    try {
      const at = composed.document.ladder.some((s) => s.stage === stage) ? stage : composed.document.ladder.at(-1)!.stage;
      return { round: start(composed, { seed, stage: at }) as Round<AnyMove>, problem: null };
    } catch (e) {
      return { round: null, problem: (e as Error).message };
    }
    // The key names the round: a new document, parts file, seed or stage deals a new one. A project opened again
    // with the same two (its skin redrawn, a word rewritten) composes anew and is the same puzzle: the round goes on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composed === null, key]);
  const [state, setState] = useState<{ key: string; base: Round<AnyMove> | null; round: Round<AnyMove> | null; events: readonly Event[]; refused: string | null }>({ key: "", base: null, round: null, events: [], refused: null });
  const current = state.base === first.round && state.key === key ? state : { key, base: first.round, round: first.round, events: first.round?.last.events ?? [], refused: null };
  if (current !== state) setState(current);

  const moveName = composed ? boardMove(composed.document)?.move.id : undefined;
  const move = useCallback(
    (cells: readonly Cell[]) => {
      const round = current.round;
      const m = composed ? moveOfCells(composed.document, cells) : null;
      if (!round || !m) return;
      const next = play(round, m);
      if (next.last.refused) return setState({ ...current, refused: next.last.refused });
      setState({ ...current, round: next, events: [...current.events, ...next.last.events], refused: null });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [current, moveName, composed],
  );
  const giveHint = useCallback(() => (current.round ? hint(current.round) : null), [current.round]);
  return { round: current.round, key, events: current.events, now: current.round ? read(current.round) : null, refused: current.refused, problem: first.problem, move, hint: giveHint };
}
