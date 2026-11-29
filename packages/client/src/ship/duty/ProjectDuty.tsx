import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ProjectPuzzleId, PuzzleDef } from "@openseas/engine";
import { GAME_PROJECTS, GAME_PUZZLES, boardMove, moveOfCells, shownAfter, type ProjectEntry, type ProjectSettings, type Shown } from "@openseas/projects";
import type { PuzzleStarted, ServerMessage } from "@openseas/protocol";
import { read, type Cell, type Round } from "@openseas/puzzle";
import { GridBoard, content, sfx, t } from "@openseas/boards";
import { useDuty } from "./useDuty.js";
import type { DutyProps } from "./DutyBoards.jsx";

/** The ship's heat comes in as the signal `level`: once with the deal, then whenever a turn changes it. */
const level = (row: number, at: number): ProjectEntry => ({ signal: { signal: "level", value: row }, at });

/** On a ticking tempo, time passing is logged at least this often, so the ship reads the round as it stands. */
const LOG_EVERY_MS = 4000;
/** And once more this close to the deadline, so the server scores the round as the board last showed it. */
const LAST_LOG_MS = 600;

/**
 * A station whose puzzle the game deals from a project folder (ADR 0106): the one board the workspace plays it
 * on, drawn from the project's skin, its moves made by the gesture its document declares and logged with their
 * time. Nothing here names the puzzle but the id it is given.
 */
export function ProjectDuty({ id, active, children }: DutyProps & { id: ProjectPuzzleId }) {
  const project = GAME_PROJECTS[id];
  const doc = project.composed.document;
  const def = GAME_PUZZLES[id] as unknown as PuzzleDef<Round, ProjectEntry, ProjectSettings>;
  const file = content.puzzles[id];
  const made = useMemo(() => boardMove(doc), [doc]);
  const elapsed = useRef<() => number>(() => 0);
  const tempo = doc.round.tempo;
  const tickMs = tempo.kind === "ticking" ? tempo.tickMs : 0;
  const api = useDuty<Round, ProjectEntry, ProjectSettings>({
    puzzle: id,
    def,
    config: file.config,
    roundSeconds: file.roundSeconds,
    active,
    dealt: (started: PuzzleStarted) => (started.duty?.heat !== undefined ? [level(started.duty.heat, 0)] : []),
    shipMove: (m: ServerMessage, sessionId: string) => (m.type === "duty.heat" && m.sessionId === sessionId ? level(m.row, elapsed.current()) : null),
  });
  const { state: round } = api;
  const shown = useRef<Shown | null>(null);
  // An entry's time is the round's own: milliseconds from the deal, never before the last entry's, nor before
  // what the board has shown. A ticking round runs a tick behind the clock, so no claim gets ahead of the server's.
  elapsed.current = () => {
    const r = api.current();
    if (!r) return round.state.time;
    return Math.max(r.state.state.time, shown.current?.round.state.time ?? 0, Math.floor(r.opts.clock.now() - r.opts.startedAt) - tickMs);
  };
  const showing = shownAfter(shown.current, round);
  shown.current = showing;
  // A ticking round runs on with the clock: the board is shown it a tick at a time, and time passing is logged now and then.
  const [, setTicked] = useState(0);
  const lastLog = useRef({ seed: "", at: 0, final: false });
  useEffect(() => {
    if (tickMs === 0 || api.phase !== "playing") return;
    const step = (): void => {
      const r = api.current();
      if (!r || r.isFinished || !shown.current) return;
      const at = elapsed.current();
      if (lastLog.current.seed !== r.state.seed) lastLog.current = { seed: r.state.seed, at: 0, final: false };
      const left = r.opts.deadlineAt - r.opts.clock.now();
      if ((left < LAST_LOG_MS && !lastLog.current.final) || at - Math.max(lastLog.current.at, r.state.state.time) >= LOG_EVERY_MS) {
        lastLog.current = { ...lastLog.current, at, final: lastLog.current.final || left < LAST_LOG_MS };
        api.apply({ at }, false);
        return;
      }
      const before = shown.current.round.state.points;
      shown.current = shownAfter(shown.current, r.state, at);
      // What the clock set off is heard as a move's clear is: a turret loading, a broadside.
      if (shown.current.round.state.points > before) sfx.clear(1, 1);
      setTicked((n) => n + 1);
    };
    const id = window.setInterval(step, tickMs);
    return () => window.clearInterval(id);
  }, [api, tickMs]);
  const now = read(shown.current?.round ?? showing.round);
  const onCells = useCallback(
    (cells: readonly Cell[]) => {
      const move = moveOfCells(doc, cells);
      if (!move) return;
      const before = api.current()?.state.state.points ?? 0;
      if (!api.apply({ move, at: elapsed.current() })) return;
      sfx.swap();
      const after = api.current()?.state;
      if (after && after.state.points > before) sfx.clear(1, after.last.events.filter((e) => e.changes.some((c) => c.change === "leave")).length);
    },
    [api, doc],
  );
  return children({
    api,
    score: now.score,
    combo: now.streak,
    board: (interactive) => (
      <GridBoard
        width={now.board[0]?.length ?? 0}
        height={now.board.length}
        round={`${id}/${round.seed}`}
        events={(shown.current ?? showing).events}
        live={tickMs > 0}
        pieces={project.skin.pieces}
        terrain={project.skin.terrain}
        gesture={interactive && api.phase === "playing" && !now.ended ? (made?.gesture ?? null) : null}
        onCells={onCells}
        label={project.words.how_to ?? t(`${id}.title`)}
        testId="duty-board"
      />
    ),
  });
}
