import type { Drawing } from "@openseas/protocol";
import type { Cell, Event, Ground, Piece, Seen, SeenGround } from "@openseas/puzzle";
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

/** A terrain's look: its wash, and the edge or the drawing that tells it from other ground without colour. */
export interface TerrainLook {
  readonly tint: string;
  readonly edge?: string | undefined;
  readonly drawing?: Drawing | undefined;
}
/** The looks a skin gives its terrain, by `<terrain>-<state>` or the terrain's id. */
export type SkinTerrain = Readonly<Record<string, TerrainLook>>;

/** The look a cell's terrain wears: its state's where the skin has one, else its own. */
const lookOf = (terrain: SkinTerrain, g: Ground): TerrainLook | null =>
  (g.state === undefined ? undefined : terrain[`${g.terrain}-${g.state}`]) ?? terrain[g.terrain] ?? null;
/** The key two cells compare by: the same terrain in the same state is one ground, and no edge runs between them. */
const groundKey = (g: Ground | null | undefined): string => (g ? `${g.terrain}:${g.state ?? ""}` : "");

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
export function paintGrid(canvas: HTMLCanvasElement, board: Seen, pieces: SkinPieces, playing: Playing | null, marks: Marks = {}, ground: SeenGround | null = null, terrain: SkinTerrain = {}): void {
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

  // Terrain under the pieces: a flat wash on each of its cells, and a hairline where it meets other ground
  // (docs/BRAND.md section 6: flat, no glow). The wash is colour; the edge reads without it.
  if (ground) {
    ground.forEach((row, y) =>
      row.forEach((g, x) => {
        const look = g && lookOf(terrain, g);
        if (!look) return;
        ctx.save();
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = css(look.tint as Token);
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        ctx.restore();
      }),
    );
    ctx.save();
    ctx.lineWidth = 1;
    ground.forEach((row, y) =>
      row.forEach((g, x) => {
        const look = g && lookOf(terrain, g);
        if (!look?.edge) return;
        ctx.strokeStyle = css(look.edge as Token);
        const key = groundKey(g);
        const sides: [number, number, number, number, number, number][] = [
          [0, -1, 0, 0, CELL, 0],
          [0, 1, 0, CELL, CELL, CELL],
          [-1, 0, 0, 0, 0, CELL],
          [1, 0, CELL, 0, CELL, CELL],
        ];
        for (const [dx, dy, x0, y0, x1, y1] of sides) {
          const nx = x + dx;
          const ny = y + dy;
          // The board's own rim is no edge: the line runs only where this ground meets other ground on the board.
          if (nx < 0 || ny < 0 || nx >= width || ny >= height || groundKey(ground[ny]?.[nx]) === key) continue;
          ctx.beginPath();
          ctx.moveTo(x * CELL + x0, y * CELL + y0);
          ctx.lineTo(x * CELL + x1, y * CELL + y1);
          ctx.stroke();
        }
      }),
    );
    ctx.restore();
    // A terrain's drawing fills its cell, under any piece (ADR 0109): an arrow, a turret's load, a crate.
    ground.forEach((row, y) =>
      row.forEach((g, x) => {
        const look = g && lookOf(terrain, g);
        if (!look?.drawing) return;
        ctx.save();
        ctx.translate(x * CELL, y * CELL);
        ctx.fillStyle = ctx.strokeStyle = css((look.drawing.tint ?? look.tint) as Token);
        paintDrawing(ctx, look.drawing);
        ctx.restore();
      }),
    );
  }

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
