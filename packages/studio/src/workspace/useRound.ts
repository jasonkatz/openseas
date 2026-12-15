import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hint, play, preview, read, type AnyMove, type Composed, type Event, type Read, type Round } from "@openseas/puzzle";
import { shownAfter, ticks, type ProjectEntry, type Shown } from "@openseas/projects";
import { accepted, branched, dealt, endOf, kept, loadTakes, marksOf, pinned, recordOf, repinned, replayed, saveTakes, snippetAt, snippetHeld, stageOf, standing, stepFrom, type Standing, type Take } from "./takes.js";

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
  /** Puts a kept take on the board: at its end, or with the playhead at `at`. On the take already there it sets the playhead. */
  open(id: string, at?: number): void;
  /** How each kept take stands on the project as it is now, by the take's id (ADR 0147 decision 4). A take just dealt has none yet. */
  readonly stands: Readonly<Record<string, Standing>>;
  /** Makes what a take does now its record (decision 6). */
  accept(id: string): void;
  /** Drops a take. Dropping the one on the board deals a fresh take on its seed. */
  discard(id: string): void;
  /** Sets a pin at the playhead, or removes the one there (decision 12). */
  pin(): void;
  /** Names the pin at `at` on a take, or, given null, removes it. */
  repin(id: string, at: number, name: string | null): void;
  /** Puts a take made elsewhere on the board, a scenario opened: kept with the rest, or the one already kept of that scenario. */
  adopt(take: Omit<Take, "id" | "n">): void;
  /** Whether playback repeats the snippet. */
  readonly loop: boolean;
  setLoop(on: boolean): void;
  /** The snippet the playhead is in: the stretch from one pinned move to the next, kept until the playhead leaves it. Null on a take with no pin. */
  readonly snippet: readonly [number, number] | null;
}

/** A take read against its record, or nothing where the project cannot deal it at all. */
function stood(composed: Composed, take: Take): Standing | null {
  try {
    return standing(composed, take);
  } catch {
    return null;
  }
}
const standsOf = (composed: Composed, takes: readonly Take[]): Record<string, Standing> => Object.fromEntries(takes.flatMap((t) => { const st = stood(composed, t); return st ? [[t.id, st] as const] : []; }));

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
  /** The working copy the takes were last read against their records on, and how each stood. */
  readonly stood: string;
  readonly stands: Readonly<Record<string, Standing>>;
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
  const [state, setState] = useState<State>(() => ({ takes: loadTakes(project), id: "", dealt: "", basis: "", at: null, broke: null, head: null, view: null, playing: false, refused: null, problem: null, seek: 0, stood: "", stands: {} }));
  const time = useRef({ base: 0, anchor: performance.now(), rate: 1, paused: false });
  const [paused, setPaused] = useState(false);
  const [speed, setSpeedState] = useState(1);
  const [gap, setGapState] = useState(readGap);
  const [loop, setLoopState] = useState(false);
  /** The snippet the playhead is in, held until the playhead leaves it, so that resting on its far pin does not move it on (ADR 0167). */
  const looping = useRef<readonly [number, number] | null>(null);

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
  // Every kept take is read against its record on each change (ADR 0147 decision 2), so each track says how it stands.
  if (composed && current.stood !== generation) current = { ...current, stood: generation, stands: standsOf(composed, current.takes) };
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
    (to: number, jump: boolean, stay = false): void => {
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
      looping.current = snippetHeld(t, head, last, looping.current);
      // A snippet that runs to the take's end is shown there and repeated, so `stay` keeps the board reviewed.
      if (head >= last && s.broke === null && !stay) {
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
      const playing = s.playing && (head < reachOf(t, s.broke) || (stay && s.broke === null));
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
        const t = s.takes.find((x) => x.id === s.id);
        const next = live ? s.head + tickMs : s.head + 1;
        const range = loop && t ? (looping.current = snippetHeld(t, s.head, endOf(t, live), looping.current)) : null;
        if (!range) return goTo(next, false);
        // The snippet on repeat (ADR 0147 decision 12): played to its far pin, then drawn again from its near one.
        if (s.head >= range[1]) return goTo(range[0], true, true);
        goTo(Math.min(next, range[1]), false, true);
      },
      live ? tickMs / speed : gap,
    );
    return () => window.clearInterval(id);
  }, [playing, take, live, tickMs, speed, gap, goTo, loop]);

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
      // What it just did is its record, so it stands as it stood, a move longer.
      const was = current.stands[take.id];
      const now = read(next as Round);
      const stands = { ...current.stands, [take.id]: { diverged: was?.diverged ?? null, broke: null, now: [...(was?.now ?? take.records), grown.records.at(-1)!], score: now.score, tier: now.tier } };
      setState({ ...current, takes: kept(current.takes, grown), stands, at: { logged: next as Round, shown: shownAfter(at.shown, next as Round) }, refused: null });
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
      to: (h) => {
        goTo(h, true);
      },
      step: (by) => {
        const s = latest.current;
        const t = live && s.head === null ? { ...take, until: playedTo(s) } : take;
        goTo(stepFrom(t, live, s.head ?? reachOf(t, s.broke), by), by < 0);
      },
      toggle: () => {
        const s = latest.current;
        if (s.playing && s.head !== null) return setState((x) => ({ ...x, playing: false }));
        const last = endOf(take, live);
        const range = loop ? snippetHeld(take, s.head ?? last, last, looping.current) : null;
        if (range) looping.current = range;
        if (range) {
          // The snippet plays from the playhead where it is inside it, else from its near pin.
          if (s.head === null || s.head >= range[1]) goTo(range[0], true, true);
          return setState((x) => ({ ...x, playing: true }));
        }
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
        const st = stood(composed, made);
        setState({ ...s, stands: st ? { ...s.stands, [made.id]: st } : s.stands, takes: kept(s.takes, made), id: made.id, basis: `${generation}|${made.id}`, at: { logged: r.logged, shown: r.shown }, broke: r.broke, head: null, view: null, playing: false, refused: null, seek: s.seek + 1 });
      },
      open: (id, at) => {
        const s = latest.current;
        const t = s.takes.find((x) => x.id === id);
        if (!t) return;
        looping.current = null;
        if (t.id === s.id) return at === undefined ? undefined : goTo(at, true);
        // Leaving the end of a ticking take keeps how far it was played.
        const takes = live && s.head === null ? s.takes.map((x) => (x.id === s.id ? { ...x, until: playedTo(s) } : x)) : s.takes;
        const last = endOf(t, live);
        const broke = s.stands[id]?.broke ?? null;
        const head = at === undefined || (at >= last && broke === null) ? null : Math.max(0, Math.min(reachOf(t, broke), Math.round(at)));
        if (live) hold(last);
        setState({ ...s, takes, id: t.id, dealt: `${t.seed}/${t.stage}/${again}`, basis: "", head, view: null, playing: false, refused: null, seek: s.seek + 1 });
        onOpen(t.seed, t.stage);
      },
      stands: current.stands,
      accept: (id) => {
        const s = latest.current;
        const t = s.takes.find((x) => x.id === id);
        const st = s.stands[id];
        if (!t || !st || !composed) return;
        const next = accepted(t, st);
        const now = stood(composed, next);
        setState({ ...s, takes: s.takes.map((x) => (x.id === id ? next : x)), stands: now ? { ...s.stands, [id]: now } : s.stands });
      },
      discard: (id) => {
        const s = latest.current;
        const takes = s.takes.filter((x) => x.id !== id);
        const stands = Object.fromEntries(Object.entries(s.stands).filter(([k]) => k !== id));
        if (id !== s.id) return setState({ ...s, takes, stands });
        // The take on the board: a fresh one is dealt in its place, on its seed.
        setState({ ...s, takes, stands, id: "", dealt: "", basis: "", head: null, view: null, playing: false, refused: null });
      },
      pin: () => {
        const s = latest.current;
        const at = Math.round(s.head ?? (live ? playedTo(s) : endOf(take, false)));
        const next = { ...pinned(take, at), until: live ? Math.max(take.until, at) : take.until };
        // A pin set after another ends the snippet that one starts: the two pinned moves are the snippet (ADR 0167).
        const ends = (next.pins ?? []).some((p) => p.at === at) && (next.pins ?? []).some((p) => p.at < at);
        looping.current = ends ? snippetAt(next, at - 0.5, Math.max(endOf(next, live), at)) : null;
        setState({ ...s, takes: s.takes.map((x) => (x.id === take.id ? next : x)) });
      },
      repin: (id, at, name) => {
        const s = latest.current;
        looping.current = null;
        setState({ ...s, takes: s.takes.map((x) => (x.id === id ? repinned(x, at, name) : x)) });
      },
      adopt: (made) => {
        const s = latest.current;
        looping.current = null;
        const have = made.scenario === undefined ? undefined : s.takes.find((x) => x.scenario === made.scenario);
        const n = Math.max(0, ...s.takes.map((x) => x.n)) + 1;
        const t: Take = have ?? { ...made, id: `t${n}`, n };
        if (t.id === s.id) return;
        const takes = live && s.head === null ? s.takes.map((x) => (x.id === s.id ? { ...x, until: playedTo(s) } : x)) : s.takes;
        const st = have || !composed ? null : stood(composed, t);
        if (live) hold(endOf(t, true));
        setState({ ...s, takes: have ? takes : kept(takes, t), stands: st ? { ...s.stands, [t.id]: st } : s.stands, id: t.id, dealt: `${t.seed}/${t.stage}/${again}`, basis: "", head: null, view: null, playing: false, refused: null, seek: s.seek + 1 });
        onOpen(t.seed, t.stage);
      },
      loop,
      setLoop: (on) => {
        setLoopState(on);
      },
      snippet: snippetHeld(take, current.head ?? end, end, looping.current),
    };
  }, [take, current, live, end, reach, reviewing, gap, loop, goTo, playedTo, reachOf, hold, composed, generation, again, onOpen]);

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
