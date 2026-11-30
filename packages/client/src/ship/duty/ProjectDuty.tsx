import { useCallback, useEffect, useRef, useState } from "react";
import type { ProjectPuzzleId, PuzzleDef } from "@openseas/engine";
import { GAME_PROJECTS, GAME_PUZZLES, shownAfter, type ProjectEntry, type ProjectSettings, type Shown } from "@openseas/projects";
import type { PuzzleStarted, ServerMessage } from "@openseas/protocol";
import { preview, read, type AnyMove, type Round } from "@openseas/puzzle";
import { ProjectBoard, content, sfx, t } from "@openseas/boards";
import { useDuty } from "./useDuty.js";
import type { DutyProps } from "./DutyBoards.jsx";

/** The ship's heat comes in as the signal `level`: once with the deal, then whenever a turn changes it. */
const level = (row: number, at: number): ProjectEntry => ({ signal: { signal: "level", value: row }, at });

/** On a ticking tempo, time passing is logged at least this often, so the ship reads the round as it stands. */
const LOG_EVERY_MS = 4000;
/** And once more this close to the deadline, so the server scores the round as the board last showed it. */
const LAST_LOG_MS = 600;

/**
 * A station whose puzzle the game deals from a project folder (ADR 0106): the board the workspace plays it on,
 * its own or the stock board (ADR 0109), drawn from the project's skin. The board hands back moves, which are
 * logged with their time, and asks for the cues in step with what it shows. A round on a ticking tempo runs on
 * with the clock (ADR 0111). Nothing here names the puzzle but the id it is given.
 */
export function ProjectDuty({ id, active, children }: DutyProps & { id: ProjectPuzzleId }) {
  const project = GAME_PROJECTS[id];
  const doc = project.composed.document;
  const def = GAME_PUZZLES[id] as unknown as PuzzleDef<Round, ProjectEntry, ProjectSettings>;
  const file = content.puzzles[id];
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
      shown.current = shownAfter(shown.current, r.state, at);
      setTicked((n) => n + 1);
    };
    const id = window.setInterval(step, tickMs);
    return () => window.clearInterval(id);
  }, [api, tickMs]);
  const now = read(shown.current?.round ?? showing.round);
  const onMove = useCallback(
    (move: AnyMove) => {
      if (!api.apply({ move, at: elapsed.current() })) return;
      // On a ticking round nothing travels with a move, so the board asks for no cue of its own for it.
      if (tickMs > 0) sfx.swap();
    },
    [api, tickMs],
  );
  const tryMove = useCallback((move: AnyMove) => (shown.current ? preview(shown.current.round as Round<AnyMove>, move) : null), []);
  // The board asks for each cue as it shows what the cue is for, so sound and picture cannot drift apart.
  const onCue = useCallback((name: "move" | "clear", detail: { step: number; size: number }) => (name === "move" ? sfx.swap() : sfx.clear(detail.step, detail.size)), []);
  return children({
    api,
    score: now.score,
    combo: now.streak,
    board: (interactive) => (
      <ProjectBoard
        board={project.board}
        settings={round.settings}
        skin={project.skin}
        words={project.words}
        round={`${id}/${round.seed}`}
        events={(shown.current ?? showing).events}
        interactive={interactive && api.phase === "playing" && !now.ended}
        onMove={onMove}
        preview={tryMove}
        onCue={onCue}
        label={project.words.how_to ?? t(`${id}.title`)}
        testId="duty-board"
      />
    ),
  });
}
