import type { Drawing } from "@openseas/protocol";
import type { Cell, Event, Piece, Seen } from "@openseas/puzzle";
import { paintDrawing } from "../kit/drawing.js";
import { stockPiece } from "../look/stock.js";
import { css, type Token } from "../look/tokens.js";

/** A cell's size in the board's own units: a piece's drawing is made on a 24-unit square. */
export const CELL = 24;

/** The drawings a skin gives, by key: `<piece>-<kind>`, `<piece>-<state>`, or the piece's own id. */
export type SkinPieces = Readonly<Record<string, Drawing>>;

/** The drawing a piece wears: its kind's or its state's where the skin has one, else its own, else the stock outline of its kind. */
export function wornBy(pieces: SkinPieces, p: Pick<Piece, "piece" | "kind" | "state">): { drawing: Drawing; color: Token } {
  const keys = [...(p.kind === undefined ? [] : [`${p.piece}-${p.kind}`]), ...(typeof p.state === "string" ? [`${p.piece}-${p.state}`] : []), p.piece];
  for (const k of keys) {
    const drawing = pieces[k];
    if (drawing) return { drawing, color: (drawing.tint ?? "cream") as Token };
  }
  return stockPiece(p.kind ?? 1);
}

/** What is being played out on the board: one event, and how far through it is, from 0 to 1. */
export interface Playing {
  readonly event: Event;
  readonly t: number;
}

/** The marks on the board besides its pieces: where the keys are, what is picked, what a hint points at. */
export interface Marks {
  readonly cursor?: Cell | null;
  readonly picked?: Cell | null;
  readonly hinted?: readonly Cell[] | null;
}

/**
 * Paints a grid from what a screen holds and nothing else: the board as the events so far made it, and the
 * event being played, part way. Whatever leaves shrinks away, whatever travels slides, whatever arrives
 * comes in from where it came from, and whatever changes is drawn changed.
 */
export function paintGrid(canvas: HTMLCanvasElement, board: Seen, pieces: SkinPieces, playing: Playing | null, marks: Marks = {}): void {
  const height = board.length;
  const width = board[0]?.length ?? 0;
  if (width === 0) return;
  const scale = canvas.width / (width * CELL);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width * CELL, height * CELL);
  ctx.fillStyle = css("raised");
  ctx.fillRect(0, 0, width * CELL, height * CELL);

  const draw = (p: Pick<Piece, "piece" | "kind" | "state">, x: number, y: number, size = 1, alpha = 1): void => {
    const { drawing, color } = wornBy(pieces, p);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x * CELL + CELL / 2, y * CELL + CELL / 2);
    ctx.scale(size * 0.82, size * 0.82);
    ctx.translate(-12, -12);
    ctx.fillStyle = ctx.strokeStyle = css(color);
    paintDrawing(ctx, drawing);
    ctx.restore();
  };

  const moving = new Set<string>();
  const changes = playing?.event.changes ?? [];
  for (const c of changes) moving.add(c.change === "travel" ? `${c.from.x},${c.from.y}` : `${c.at.x},${c.at.y}`);
  board.forEach((row, y) => row.forEach((p, x) => p && !moving.has(`${x},${y}`) && draw(p, x, y)));
  if (playing) {
    const at = playing.t;
    for (const c of changes) {
      if (c.change === "leave") {
        const p = board[c.at.y]?.[c.at.x];
        if (p) draw(p, c.at.x, c.at.y, 1 - at, 1 - at);
      } else if (c.change === "travel") {
        const p = board[c.from.y]?.[c.from.x];
        if (p) draw(p, c.from.x + (c.to.x - c.from.x) * at, c.from.y + (c.to.y - c.from.y) * at);
      } else if (c.change === "arrive") {
        const off = c.from === "above" ? -1 : c.from === "below" ? 1 : 0;
        draw(c.piece, c.at.x, c.at.y + off * (1 - at), off === 0 ? at : 1, at);
      } else if ("piece" in c) draw(c.piece, c.at.x, c.at.y);
    }
  }

  const ring = (p: Cell, token: Token, dash: readonly number[] = []): void => {
    ctx.save();
    ctx.strokeStyle = css(token);
    ctx.lineWidth = 1.4;
    ctx.setLineDash([...dash]);
    ctx.beginPath();
    ctx.roundRect(p.x * CELL + 1.2, p.y * CELL + 1.2, CELL - 2.4, CELL - 2.4, 4);
    ctx.stroke();
    ctx.restore();
  };
  for (const h of marks.hinted ?? []) ring(h, "dim", [3, 2]);
  if (marks.cursor) ring(marks.cursor, "cream");
  if (marks.picked) ring(marks.picked, "amber");
}
