import { useCallback, useMemo, useRef } from "react";
import type { ProjectPuzzleId, PuzzleDef } from "@openseas/engine";
import { GAME_PROJECTS, GAME_PUZZLES, boardMove, moveOfCells, type ProjectEntry, type ProjectSettings } from "@openseas/projects";
import type { PuzzleStarted, ServerMessage } from "@openseas/protocol";
import { play, read, signal, start, type Cell, type Event, type Round } from "@openseas/puzzle";
import { GridBoard, content, sfx, t } from "@openseas/boards";
import { useDuty } from "./useDuty.js";
import type { DutyProps } from "./DutyBoards.jsx";

/** The ship's heat comes in as the signal `level`: once with the deal, then whenever a turn changes it. */
const level = (row: number, at: number): ProjectEntry => ({ signal: { signal: "level", value: row }, at });

/**
 * Every event a round has made, in order, for the one board to play. Kept as the round grows an entry at a
 * time; a round that changed any other way (a new deal, a board handed back) is played again from its log.
 */
function eventsOf(round: Round, seen: { seed: string; log: number; events: Event[] }): Event[] {
  if (seen.seed === round.seed && round.log.length === seen.log + 1) return [...seen.events, ...round.last.events];
  if (seen.seed === round.seed && round.log.length === seen.log) return seen.events;
  let r = start(round.puzzle, { seed: round.seed, settings: round.settings, stage: round.stage }) as Round;
  const events = [...r.last.events];
  for (const e of round.log as readonly ProjectEntry[]) {
    r = "signal" in e ? signal(r, e.signal, { at: e.at }) : play(r, e.move, { at: e.at });
    events.push(...r.last.events);
  }
  return events;
}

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
  // An entry's time is the round's own: milliseconds from the deal, never before the last entry's.
  elapsed.current = () => {
    const r = api.current();
    if (!r) return round.state.time;
    return Math.max(r.state.state.time, Math.floor(r.opts.clock.now() - r.opts.startedAt));
  };
  const seen = useRef<{ seed: string; log: number; events: Event[] }>({ seed: "", log: -1, events: [] });
  if (seen.current.seed !== round.seed || seen.current.log !== round.log.length) seen.current = { seed: round.seed, log: round.log.length, events: eventsOf(round, seen.current) };
  const now = read(round);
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
        events={seen.current.events}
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
