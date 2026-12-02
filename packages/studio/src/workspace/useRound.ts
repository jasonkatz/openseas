import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hint, play, preview, read, type AnyMove, type Composed, type Event, type Read, type Round } from "@openseas/puzzle";
import { shownAfter, ticks, type ProjectEntry, type Shown } from "@openseas/projects";
import { branched, dealt, endOf, kept, loadTakes, marksOf, recordOf, replayed, saveTakes, stageOf, stepFrom, type Take } from "./takes.js";

export { cellsOf } from "@openseas/projects";

export interface Playing {
  readonly round: Round<AnyMove> | null;
  /** Names what the board shows: the take, so a new take is a new board. */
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
  /** The take on the board and where the playhead stands on it (ADR 0147). Null while there is no round. */
  readonly timeline: Timeline | null;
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
 * The strip under the board (ADR 0147): the take on the board laid out from its deal to its end, and a
 * playhead set anywhere on it. A still take is measured in moves, a ticking take in milliseconds of its own
 * time. Away from the end the board is being reviewed and takes no touch; at the end, playing on extends the
 * take. Branch starts a new take at the playhead.
 */
export interface Timeline {
  /** Every take kept of the project, oldest first, the one on the board among them. */
  readonly takes: readonly Take[];
  readonly take: Take;
  readonly unit: "moves" | "time";
  /** Where the playhead stands. */
  readonly head: number;
  /** Where the take ends. */
  readonly end: number;
  /** How far the take can be replayed on the project as it stands: its end, or the entry the rules now refuse. */
  readonly reach: number;
  /** The first entry the rules now refuse, by its place in the log; null where the take still plays through. */
  readonly broke: number | null;
  /** Where each entry falls. */
  readonly marks: readonly number[];
  /** The playhead is away from the end: the board is shown, not played. */
  readonly reviewing: boolean;
  /** The take is being played back at the bench's pace. */
  readonly playing: boolean;
  /** A still take's pace of playback: the wait between two moves, in milliseconds. */
  readonly gap: number;
  /** Counts the times the playhead jumped rather than ran on: the board is drawn again at once each time. */
  readonly seek: number;
  setGap(ms: number): void;
  /** Sets the playhead; at or past the end, the take is played on. */
  to(head: number): void;
  /** Steps the playhead a move back or on. */
  step(by: -1 | 1): void;
  /** Plays the take back from the playhead, or holds the playback. A still take at its end plays back from its start. */
  toggle(): void;
  /** Starts a new take at the playhead, sharing everything before it, and plays it on. */
  branch(): void;
  /** Puts a kept take on the board, at its end. */
  open(id: string): void;
}

/** How long a still take waits between two moves as it plays back, unless the owner says otherwise (ADR 0147 decision 11). */
export const GAP_MS = 2000;
export const GAPS = [500, 1000, 2000, 3000, 5000] as const;
const GAP_KEY = "openseas.studio.gap";
const readGap = (): number => {
  try {
    const v = Number(window.localStorage.getItem(GAP_KEY));
    return v > 0 ? v : GAP_MS;
  } catch {
    return GAP_MS;
  }
};

interface State {
  readonly takes: readonly Take[];
  readonly id: string;
  /** The seed, stage and deal count the take on the board answers. A change deals a new take. */
  readonly dealt: string;
  /** The working copy and the take the board was replayed for. A change replays it. */
  readonly basis: string;
  /** The take at its end: the round its log made, and what the board shows of it. */
  readonly at: { readonly logged: Round; readonly shown: Shown } | null;
  readonly broke: number | null;
  /** The playhead while reviewing; null at the end. */
  readonly head: number | null;
  /** What the board shows at the playhead while reviewing. */
  readonly view: Shown | null;
  readonly playing: boolean;
  readonly refused: string | null;
  readonly problem: string | null;
  readonly seek: number;
}

/**
 * A project's round on the workspace's board, kept as a take (ADR 0147). It counts for nothing (ADR 0102): it
 * is played here, by the same engine every host runs, from a seed and a stage. Every round dealt is a take; a
 * change to the working copy replays the take on the board, and a new seed, stage or deal starts a new one.
 * A round on a ticking tempo runs on with the page's clock (ADR 0111), which is the page's to hold, step and
 * speed (ADR 0138): the round's time is what the clock has run, so a held round takes no tick. Played back,
 * a ticking take is given its logged times, and only what is watched is paced by the bench.
 */
export function useRound(project: string, composed: Composed | null, seed: string, stage: string, generation: string, again: number, onOpen: (seed: string, stage: string) => void): Playing {
  const dealKey = `${seed}/${stage}/${again}`;
  const [state, setState] = useState<State>(() => ({ takes: loadTakes(project), id: "", dealt: "", basis: "", at: null, broke: null, head: null, view: null, playing: false, refused: null, problem: null, seek: 0 }));
  const time = useRef({ base: 0, anchor: performance.now(), rate: 1, paused: false });
  const [paused, setPaused] = useState(false);
  const [speed, setSpeedState] = useState(1);
  const [gap, setGapState] = useState(readGap);

  // Reconcile what the page asks for with what the board holds: a new deal is a new take, and a new working
  // copy replays the take on the board where it stands.
  let current = state;
  if (composed && current.dealt !== dealKey) {
    const take = dealt(current.takes, seed, stageOf(composed, stage));
    current = { ...current, takes: kept(current.takes, take), id: take.id, dealt: dealKey, basis: "", head: null, view: null, playing: false, refused: null };
    time.current = { base: 0, anchor: performance.now(), rate: time.current.rate, paused: false };
    if (paused) setPaused(false);
  }
  const basis = `${generation}|${current.id}`;
  if (composed && current.basis !== basis) {
    const take = current.takes.find((t) => t.id === current.id)!;
    try {
      const live = composed.document.round.tempo.kind === "ticking";
      const end = replayed(composed, take, endOf(take, live));
      const view = current.head === null ? null : replayed(composed, take, Math.min(current.head, endOf(take, live))).shown;
      current = { ...current, basis, at: { logged: end.logged, shown: end.shown }, broke: end.broke, view, problem: null, seek: current.basis === "" ? current.seek : current.seek + 1 };
    } catch (e) {
      current = { ...current, basis, at: null, broke: null, view: null, problem: (e as Error).message };
    }
  }
  if (current !== state) setState(current);

  const take = current.takes.find((t) => t.id === current.id) ?? null;
  const logged = current.at?.logged ?? null;
  const live = logged !== null && ticks(logged);
  const end = take ? endOf(take, live) : 0;
  const reach = take && current.broke !== null ? (live ? take.log[current.broke]!.at : current.broke) : end;
  const reviewing = current.head !== null;
  // A held clock is one at the end. A take the rules now refuse has no end to play on from.
  const playable = !reviewing && current.broke === null;
  const isPaused = live && (paused || reviewing || current.broke !== null);

  useEffect(() => saveTakes(project, current.takes), [project, current.takes]);

  const latest = useRef(current);
  latest.current = current;
  const run = useCallback((): number => {
    const c = time.current;
    return c.paused ? c.base : c.base + (performance.now() - c.anchor) * c.rate;
  }, []);
  const settle = useCallback((): void => {
    time.current.base = run();
    time.current.anchor = performance.now();
  }, [run]);
  const hold = useCallback(
    (at: number): void => {
      time.current = { ...time.current, base: at, anchor: performance.now(), paused: true };
      setPaused(true);
    },
    [],
  );
  const elapsed = useCallback((): number => Math.max(latest.current.at?.shown.round.state.time ?? 0, Math.floor(run())), [run]);
  /** Show the round as far as its clock has run. */
  const advanceShown = useCallback(
    (): void =>
      setState((s) => {
        if (!s.at || s !== latest.current || s.head !== null || read(s.at.shown.round, { at: s.at.shown.round.state.time }).ended !== null) return s;
        return { ...s, at: { ...s.at, shown: shownAfter(s.at.shown, s.at.logged, elapsed()) } };
      }),
    [elapsed],
  );
  const tempo = live ? logged!.puzzle.document.round.tempo : null;
  const tickMs = tempo && tempo.kind === "ticking" ? tempo.tickMs : 1000;

  useEffect(() => {
    if (!live || isPaused) return;
    const id = window.setInterval(advanceShown, tickMs / speed);
    return () => window.clearInterval(id);
  }, [live, current.id, advanceShown, tickMs, isPaused, speed]);

  /** How far a ticking take has been played: its end as kept, or the time the board has run to. */
  const playedTo = useCallback((s: State): number => {
    const t = s.takes.find((x) => x.id === s.id)!;
    return Math.max(endOf(t, true), s.at?.shown.round.state.time ?? 0);
  }, []);

  /** Where a take can be replayed to on the project as it stands: its end, or the entry the rules now refuse. */
  const reachOf = useCallback((t: Take, broke: number | null): number => (broke === null ? endOf(t, live) : live ? t.log[broke]!.at : broke), [live]);

  /** Sets the playhead. `jump` says the board is drawn there at once, rather than played on to it. */
  const goTo = useCallback(
    (to: number, jump: boolean): void => {
      const s = latest.current;
      let t = s.takes.find((x) => x.id === s.id);
      if (!composed || !t || !s.at) return;
      let takes = s.takes;
      // Leaving the end of a ticking take keeps how far it was played.
      if (live && s.head === null) {
        const until = playedTo(s);
        if (until !== t.until) {
          t = { ...t, until };
          takes = kept(takes, t);
        }
      }
      const last = endOf(t, live);
      const head = Math.max(0, Math.min(reachOf(t, s.broke), Math.round(to)));
      const seek = jump ? s.seek + 1 : s.seek;
      if (head >= last && s.broke === null) {
        // At the end the take is played on. A ticking one waits there, held, for its clock to be let go.
        if (s.head === null) return;
        if (live) hold(last);
        const r = replayed(composed, t, last);
        return setState({ ...s, takes, at: { logged: r.logged, shown: r.shown }, head: null, view: null, playing: false, seek });
      }
      if (live && s.head === null) {
        settle();
        time.current.paused = true;
        setPaused(true);
      }
      // A ticking playhead that runs on through time alone runs on from what is shown; anything else is replayed from the deal.
      const from = s.head !== null && head >= s.head ? s.view : null;
      const view = live && from && t.log.every((e) => e.at <= s.head! || e.at > head) ? shownAfter(from, from.round, head) : replayed(composed, t, head).shown;
      const playing = s.playing && head < reachOf(t, s.broke);
      setState({ ...s, takes, head, view, playing, seek });
    },
    [composed, live, hold, settle, playedTo, reachOf],
  );

  // Playback at the bench's pace: a still take a move each gap, a ticking take a tick each tick at the bench's speed.
  const playing = current.playing && reviewing;
  useEffect(() => {
    if (!playing || !take) return;
    const id = window.setInterval(
      () => {
        const s = latest.current;
        if (s.head === null) return;
        goTo(live ? s.head + tickMs : s.head + 1, false);
      },
      live ? tickMs / speed : gap,
    );
    return () => window.clearInterval(id);
  }, [playing, take, live, tickMs, speed, gap, goTo]);

  const clock = useMemo<RoundClock | null>(
    () =>
      live
        ? {
            paused: isPaused,
            speed,
            pause: () => {
              if (latest.current.head !== null) return setState((s) => ({ ...s, playing: false }));
              settle();
              time.current.paused = true;
              setPaused(true);
            },
            resume: () => {
              if (!playable) return;
              time.current.anchor = performance.now();
              time.current.paused = false;
              setPaused(false);
            },
            step: () => {
              if (!playable) return;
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
    [live, isPaused, playable, speed, settle, advanceShown, tickMs],
  );

  const move = useCallback(
    (m: AnyMove) => {
      const at = current.at;
      if (!at || !take || current.head !== null || current.broke !== null) return;
      const next = live ? play(at.logged, m, { at: elapsed() }) : play(at.logged, m);
      if (next.last.refused) return setState({ ...current, refused: next.last.refused });
      // Playing on at the end extends the take: its log is the round's, and what the move did is its record.
      const grown: Take = { ...take, log: next.log as readonly ProjectEntry[], records: [...take.records, recordOf(next as Round)], until: live ? next.state.time : 0 };
      setState({ ...current, takes: kept(current.takes, grown), at: { logged: next as Round, shown: shownAfter(at.shown, next as Round) }, refused: null });
    },
    [current, take, live, elapsed],
  );

  const shown = current.head !== null ? current.view : (current.at?.shown ?? null);
  const tryMove = useCallback((m: AnyMove) => (shown && playable ? preview(shown.round as Round<AnyMove>, m) : null), [shown, playable]);
  const giveHint = useCallback(() => (shown && playable ? hint(shown.round as Round<AnyMove>) : null), [shown, playable]);

  const timeline = useMemo<Timeline | null>(() => {
    if (!take || !current.at) return null;
    const head = current.head ?? (live ? Math.max(end, current.at.shown.round.state.time) : reach);
    return {
      takes: current.takes,
      take,
      unit: live ? "time" : "moves",
      head,
      end: live && current.head === null ? head : end,
      reach,
      broke: current.broke,
      marks: marksOf(take, live),
      reviewing,
      playing: current.playing,
      gap,
      seek: current.seek,
      setGap: (ms) => {
        setGapState(ms);
        try {
          window.localStorage.setItem(GAP_KEY, String(ms));
        } catch {
          // Kept for this page only.
        }
      },
      to: (h) => goTo(h, true),
      step: (by) => {
        const s = latest.current;
        const t = live && s.head === null ? { ...take, until: playedTo(s) } : take;
        goTo(stepFrom(t, live, s.head ?? reachOf(t, s.broke), by), by < 0);
      },
      toggle: () => {
        const s = latest.current;
        if (s.head === null) {
          // A still take at its end plays back from its deal.
          if (live || endOf(take, false) === 0) return;
          goTo(0, true);
          return setState((x) => ({ ...x, playing: true }));
        }
        setState((x) => ({ ...x, playing: !x.playing }));
      },
      branch: () => {
        const s = latest.current;
        if (s.head === null || !composed) return;
        const at = live ? take.log.filter((e) => e.at <= s.head!).length : s.head;
        const made = branched(s.takes, take, at, live ? s.head : 0);
        const r = replayed(composed, made, endOf(made, live));
        if (live) {
          time.current = { ...time.current, base: s.head, anchor: performance.now(), paused: false };
          setPaused(false);
        }
        setState({ ...s, takes: kept(s.takes, made), id: made.id, basis: `${generation}|${made.id}`, at: { logged: r.logged, shown: r.shown }, broke: r.broke, head: null, view: null, playing: false, refused: null, seek: s.seek + 1 });
      },
      open: (id) => {
        const s = latest.current;
        const t = s.takes.find((x) => x.id === id);
        if (!t || t.id === s.id) return;
        if (live) hold(endOf(t, true));
        setState({ ...s, id: t.id, dealt: `${t.seed}/${t.stage}/${again}`, basis: "", head: null, view: null, playing: false, refused: null, seek: s.seek + 1 });
        onOpen(t.seed, t.stage);
      },
    };
  }, [take, current, live, end, reach, reviewing, gap, goTo, playedTo, reachOf, hold, composed, generation, again, onOpen]);

  const shownRound = shown?.round ?? null;
  return {
    round: logged as Round<AnyMove> | null,
    key: take ? take.id : "",
    events: shown?.events ?? [],
    now: shownRound ? read(shownRound, live ? { at: shownRound.state.time } : {}) : null,
    live,
    refused: current.refused,
    problem: current.problem,
    move,
    preview: tryMove,
    hint: giveHint,
    clock,
    timeline,
  };
}
