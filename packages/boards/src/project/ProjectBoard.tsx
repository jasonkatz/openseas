import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { UNIT, mount, paintScene, seenOf, settle, type BoardDef, type Host, type Mounted, type Scene, type Skin } from "@openseas/board";
import type { AnyMove, Cell, Event, Piece, Settings } from "@openseas/puzzle";
import { lookOf } from "./look.js";
import { sharpCanvas } from "./sharp.js";

export interface ProjectBoardProps {
  /** The board to mount: a project's own, or the stock board. */
  readonly board: BoardDef;
  /** The round's settings. */
  readonly settings: Settings;
  readonly skin: Skin;
  /** The skin's texts, by key. */
  readonly words: Readonly<Record<string, string>>;
  /** Names the round the events are of. A new name starts the board empty again. */
  readonly round: string;
  /** Every event of the round so far, in order. What is new since the last render is one entry's. */
  readonly events: readonly Event[];
  /**
   * Counts the times a host moved where the round stands other than on by an entry: back, or a long way on,
   * as a timeline's playhead does. Each change draws the board again at once from the events, with nothing
   * played out.
   */
  readonly seek?: number;
  /** The stage of the ladder the round is played at: the board shows the zones and the controls that stage has. Left out, the last. */
  readonly stage?: string | undefined;
  /** Whether the board takes touches and keys. */
  readonly interactive: boolean;
  /** A move the player made on the board. Never called while an entry is still playing out. */
  onMove(move: AnyMove): void;
  /** What a move would do, tried on a copy of the round. */
  readonly preview?: ((move: AnyMove) => readonly Event[] | null) | undefined;
  /** A cue falls due, in step with what is seen. */
  readonly onCue?: Host["cue"];
  /** Places a hint points at. */
  readonly hinted?: readonly Cell[] | null | undefined;
  /** What a screen reader says the board is. */
  readonly label: string;
  readonly testId?: string;
}

/** What a screen holds, as a line of text: each piece's kind or state, row by row. The smoke reads it. */
export const seenText = (board: readonly (readonly (Piece | null)[])[]): string => board.map((row) => row.map((p) => (p ? String(p.kind ?? p.state ?? p.piece) : "0")).join("")).join("/");
/** What a screen holds of the cells themselves, as a line of text: each terrain's id, `.` for plain, a cell to a column. */
export const groundText = (ground: Scene["ground"]): string => ground.map((row) => row.map((g) => (g ? g.terrain : ".")).join(" ")).join("/");

/**
 * The React wrapper a host mounts a project's board with (ADR 0109 decision 7). The board SDK does everything a
 * board does. This gives it what only a page has: a canvas, the time on every frame, pointers and keys turned to
 * points of the sheet, and the player's wish for reduced motion. It never reads a round's state.
 */
export function ProjectBoard(p: ProjectBoardProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<Mounted | null>(null);
  const fed = useRef(0);
  const sought = useRef(p.seek ?? 0);
  const latest = useRef(p);
  latest.current = p;

  // A new round, board or skin: a board mounted fresh, and the round's events played in from the first.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const made = mount(p.board, {
      settings: p.settings,
      skin: p.skin,
      words: p.words,
      ...(p.stage === undefined ? {} : { stage: p.stage }),
      host: {
        move: (move) => latest.current.onMove(move),
        preview: (move) => latest.current.preview?.(move) ?? null,
        cue: (name, detail) => latest.current.onCue?.(name, detail),
        fault: (what) => console.warn(what),
      },
    });
    made.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    made.interactive = latest.current.interactive;
    made.hint(latest.current.hinted ?? null);
    made.push(latest.current.events);
    fed.current = latest.current.events.length;
    // A board drawn again where the round was sought shows it standing there, with nothing played out.
    if ((p.seek ?? 0) !== sought.current) {
      sought.current = p.seek ?? 0;
      settle(made);
    }
    player.current = made;
    const look = lookOf(p.skin);
    // Until the canvas is on the page and measured, it holds three pixels to a unit. After that, one for each
    // pixel of the screen it covers: the pieces are drawings, and a canvas stretched to its box blurs them.
    el.width = made.scene.sheet.width * UNIT * 3;
    el.height = made.scene.sheet.height * UNIT * 3;
    el.style.aspectRatio = `${made.scene.sheet.width} / ${made.scene.sheet.height}`;
    const sharp = sharpCanvas(el, () => made.scene.sheet);
    let frame = 0;
    const tick = (now: number): void => {
      made.frame(now);
      sharp.fit();
      const ctx = el.getContext("2d");
      if (ctx) paintScene(ctx, made.scene, look, now);
      // What the board holds, for the smokes: they hold it to the round, and wait on `busy`.
      const view = seenText(seenOf(made.scene));
      if (el.dataset.view !== view) el.dataset.view = view;
      const ground = groundText(made.scene.ground);
      if (el.dataset.ground !== ground) el.dataset.ground = ground;
      // The controls the board shows, with the switches that are on, and its zones with the spots of each, for the smokes.
      const controls = made.scene.controls.map((c) => (c.on ? `${c.id}*` : c.id)).join(" ");
      if (el.dataset.controls !== controls) el.dataset.controls = controls;
      const zones = made.scene.zones.map((z) => `${z.id}:${z.spots}`).join(" ");
      if (el.dataset.zones !== zones) el.dataset.zones = zones;
      const busy = made.busy ? "1" : "0";
      if (el.dataset.busy !== busy) el.dataset.busy = busy;
      frame = requestAnimationFrame(tick);
    };
    el.dataset.busy = "1";
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      sharp.stop();
      player.current = null;
    };
    // The round's name stands for its settings: a round of other settings is another round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.board, p.round, p.skin, p.words, p.seek, p.stage]);

  // What is new since the last render is one entry's events.
  const ticking = p.board.document.round.tempo.kind === "ticking";
  useEffect(() => {
    const made = player.current;
    if (!made || p.events.length <= fed.current) return;
    // A round on a ticking tempo runs on its own clock: what it brings never holds the board, and a move is never
    // kept waiting for the board to catch up (ADR 0111).
    made.push(p.events.slice(fed.current), ticking ? "tick" : "entry");
    fed.current = p.events.length;
    if (canvas.current && !ticking) canvas.current.dataset.busy = "1";
  }, [p.events, ticking]);
  useEffect(() => {
    if (player.current) player.current.interactive = p.interactive;
  }, [p.interactive]);
  useEffect(() => {
    player.current?.hint(p.hinted ?? null);
  }, [p.hinted]);

  const point = (kind: "down" | "move" | "up", e: PointerEvent<HTMLCanvasElement>): void => {
    const made = player.current;
    if (!made) return;
    const box = e.currentTarget.getBoundingClientRect();
    made.pointer(kind, ((e.clientX - box.left) / box.width) * made.scene.sheet.width, ((e.clientY - box.top) / box.height) * made.scene.sheet.height, e.pointerType === "mouse" ? "mouse" : "touch");
  };
  const onKey = (e: KeyboardEvent<HTMLCanvasElement>): void => {
    if (player.current?.key(e.key, e.shiftKey)) e.preventDefault();
  };

  return (
    <canvas
      ref={canvas}
      className="grid-board"
      data-testid={p.testId ?? "grid-board"}
      style={{ width: "100%", touchAction: "none", display: "block", borderRadius: 12 }}
      tabIndex={0}
      role="application"
      aria-label={p.label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        point("down", e);
      }}
      onPointerMove={(e) => point("move", e)}
      onPointerUp={(e) => point("up", e)}
      onPointerLeave={() => player.current?.pointer("leave", 0, 0)}
      onPointerCancel={() => player.current?.pointer("leave", 0, 0)}
      onKeyDown={onKey}
    />
  );
}
