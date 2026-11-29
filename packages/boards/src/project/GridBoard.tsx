import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { groundAfter, seenAfter, seenEmpty, type Cell, type Event, type Seen, type SeenGround } from "@openseas/puzzle";
import { MOTION } from "../look/tokens.js";
import { CELL, paintGrid, type SkinPieces, type SkinTerrain } from "./paint.js";

/**
 * How the board takes a move: two cells (a drag from one to the other, or a tap on each), one cell (a tap),
 * or both, when a second tap on the cell picked makes the one-cell move (ADR 0109). It is read from the moves
 * the document declares, so the board names no puzzle.
 */
export type Gesture = "two" | "one" | "both";

export interface GridBoardProps {
  readonly width: number;
  readonly height: number;
  /** Every event of the round so far, in order. A new `round` starts the board empty again. */
  readonly events: readonly Event[];
  /** Names the round the events are of. */
  readonly round: string;
  /** The skin's drawings. */
  readonly pieces: SkinPieces;
  /** The skin's looks for its terrain (ADR 0107). */
  readonly terrain?: SkinTerrain | undefined;
  /** How a move is made, or null when the board takes none. */
  readonly gesture: Gesture | null;
  /** The cells a move was made with. Never called while an event is still playing out. */
  onCells(cells: readonly Cell[]): void;
  /**
   * A round that runs on its own clock (a ticking tempo, ADR 0109): the board takes a move while it is still
   * playing what came before, and when it falls behind it shows the board as it now stands at once.
   */
  readonly live?: boolean | undefined;
  /** Cells a hint points at. */
  readonly hinted?: readonly Cell[] | null;
  /** What a screen reader says the board is. */
  readonly label: string;
  readonly testId?: string;
}

const same = (a: Cell | null, b: Cell): boolean => a !== null && a.x === b.x && a.y === b.y;
/** How long one event plays: a clear a little longer than a move, as the look's motion has it. */
const msOf = (e: Event): number => (e.changes.length === 0 ? 0 : (e.changes.some((c) => c.change === "leave") ? MOTION.clear : MOTION.move) + 40);
/** What a screen holds, as a line of text: each piece's kind or state, row by row. The smoke reads it. */
export const seenText = (board: Seen): string => board.map((row) => row.map((p) => (p ? String(p.kind ?? p.state ?? p.piece) : "0")).join("")).join("/");
/** What a screen holds of the cells themselves, as a line of text: each terrain's id, `.` for plain, a cell to a column. */
export const groundText = (ground: SeenGround): string => ground.map((row) => row.map((g) => (g ? g.terrain : ".")).join(" ")).join("/");
const groundEmpty = (width: number, height: number): SeenGround => Array.from({ length: height }, () => Array.from({ length: width }, () => null));
const NO_TERRAIN: SkinTerrain = {};

/**
 * The one board (ADR 0102), as far as it draws today: a grid of cells with pieces arriving, leaving,
 * travelling and changing, on cells whose terrain the skin washes and edges (ADR 0107). It never reads a round's state. It starts empty and applies each event's
 * changes, a step at a time, so what it shows is what the round holds. Layout comes from the document,
 * look from the skin. A board that must draw more grows here, for every project.
 */
export function GridBoard(p: GridBoardProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState<{ round: string; seen: Seen; ground: SeenGround; played: number; since: number }>(() => ({ round: p.round, seen: seenEmpty(p.width, p.height), ground: groundEmpty(p.width, p.height), played: 0, since: 0 }));
  const terrain = p.terrain ?? NO_TERRAIN;
  const [cursor, setCursor] = useState<Cell>({ x: 0, y: 0 });
  const [picked, setPicked] = useState<Cell | null>(null);
  const drag = useRef<Cell | null>(null);
  const started = useRef<{ key: string; at: number }>({ key: "", at: 0 });

  // A new round, or a board of another size: empty, and the round's events played in from the first.
  const fresh = shown.round !== p.round || shown.seen.length !== p.height || shown.seen[0]?.length !== p.width;
  useEffect(() => {
    if (!fresh) return;
    setShown({ round: p.round, seen: seenEmpty(p.width, p.height), ground: groundEmpty(p.width, p.height), played: 0, since: performance.now() });
    setPicked(null);
    setCursor({ x: 0, y: 0 });
  }, [fresh, p.round, p.width, p.height]);

  const behind = p.events.length - shown.played;
  // A live board never makes a player wait for what the clock set off; a board told a move waits for its playing out.
  const busy = fresh || (!p.live && behind > 0);
  // Far behind, a live board catches up at once rather than playing a backlog.
  useEffect(() => {
    if (!p.live || fresh || behind <= 2) return;
    setShown((s) => {
      if (s.round !== p.round) return s;
      let seen = s.seen;
      let ground = s.ground;
      for (const e of p.events.slice(s.played, p.events.length - 1)) {
        seen = seenAfter(seen, e);
        ground = groundAfter(ground, e);
      }
      return { ...s, seen, ground, played: p.events.length - 1, since: performance.now() };
    });
  }, [p.live, fresh, behind, p.events, p.round]);

  // Play what is new, an event at a time. The board takes no move until it has played out.
  useEffect(() => {
    const el = canvas.current;
    if (!el || fresh) return;
    const marks = { cursor, picked, hinted: busy || behind > 0 ? null : (p.hinted ?? null) };
    if (shown.played >= p.events.length) {
      paintGrid(el, shown.seen, p.pieces, null, marks, shown.ground, terrain);
      return;
    }
    const event = p.events[shown.played]!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The event's own start: when the board first came to it, however long it waited for it to arrive.
    const key = `${shown.round}/${shown.played}`;
    if (started.current.key !== key) started.current = { key, at: performance.now() };
    const since = started.current.at;
    let frame = 0;
    const tick = (now: number): void => {
      // A live board's events come every tick, so each plays within one.
      const length = p.live ? Math.min(msOf(event), 100) : msOf(event);
      const at = still || length === 0 ? 1 : Math.min(1, (now - since) / length);
      paintGrid(el, shown.seen, p.pieces, { event, t: at }, { cursor, picked }, shown.ground, terrain);
      if (at < 1) {
        frame = requestAnimationFrame(tick);
        return;
      }
      setShown((s) => (s.round === shown.round && s.played === shown.played ? { ...s, seen: seenAfter(s.seen, event), ground: groundAfter(s.ground, event), played: s.played + 1, since: performance.now() } : s));
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [shown, p.events, p.pieces, terrain, p.hinted, cursor, picked, busy, behind, fresh, p.live]);

  const make = (cells: readonly Cell[]): void => {
    setPicked(null);
    if (busy || !p.gesture) return;
    p.onCells(cells);
  };
  const cellAt = (e: PointerEvent<HTMLCanvasElement>): Cell => {
    const box = e.currentTarget.getBoundingClientRect();
    const clamp = (n: number, most: number): number => Math.max(0, Math.min(most - 1, n));
    return { x: clamp(Math.floor(((e.clientX - box.left) / box.width) * p.width), p.width), y: clamp(Math.floor(((e.clientY - box.top) / box.height) * p.height), p.height) };
  };
  const onDown = (e: PointerEvent<HTMLCanvasElement>): void => {
    const at = cellAt(e);
    setCursor(at);
    drag.current = at;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onUp = (e: PointerEvent<HTMLCanvasElement>): void => {
    const from = drag.current;
    drag.current = null;
    if (!from) return;
    const to = cellAt(e);
    if (p.gesture === "one") return make([to]);
    // A drag makes a move from the cell it began on to the one it ended on. A tap picks one, and a second tap makes it.
    if (!same(from, to)) return make([from, to]);
    if (picked && !same(picked, to)) return make([picked, to]);
    // With a one-cell move as well, a second tap on the cell picked makes that move.
    if (p.gesture === "both" && same(picked, to)) return make([to]);
    setPicked(same(picked, to) ? null : to);
  };
  const onKey = (e: KeyboardEvent<HTMLCanvasElement>): void => {
    const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, readonly [number, number]>)[e.key];
    if (step) {
      e.preventDefault();
      const to = { x: cursor.x + step[0], y: cursor.y + step[1] };
      if (to.x < 0 || to.y < 0 || to.x >= p.width || to.y >= p.height) return;
      // With a cell picked, an arrow makes the move that way. Otherwise it moves the cursor.
      if (picked) return make([picked, to]);
      setCursor(to);
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (p.gesture === "one") return make([cursor]);
      if (p.gesture === "both" && same(picked, cursor)) return make([cursor]);
      setPicked(same(picked, cursor) ? null : cursor);
    } else if ((e.key === "Backspace" || e.key === "Delete") && (p.gesture === "both" || p.gesture === "one")) {
      e.preventDefault();
      make([cursor]);
    } else if (e.key === "Escape") setPicked(null);
  };

  return (
    <canvas
      ref={canvas}
      className="grid-board"
      data-testid={p.testId ?? "grid-board"}
      data-view={seenText(shown.seen)}
      data-ground={groundText(shown.ground)}
      data-busy={busy ? "1" : "0"}
      width={p.width * CELL * 3}
      height={p.height * CELL * 3}
      style={{ aspectRatio: `${p.width} / ${p.height}`, width: "100%", touchAction: "none", display: "block", borderRadius: 12 }}
      tabIndex={0}
      role="application"
      aria-label={p.label}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onKeyDown={onKey}
    />
  );
}
