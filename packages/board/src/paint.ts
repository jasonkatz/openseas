// Painting a scene on the plain 2D canvas (ADR 0109 decision 7). A board file never paints a piece: it describes
// a scene, and this draws it, every piece from the skin's drawing in its one colour (docs/BRAND.md section 3).
import type { Cell, Ground, Piece } from "@openseas/puzzle";
import type { Drawing, Frame, Layer, Mark, Pen, Scene, TerrainLook } from "./types.js";

/** A cell's size in a drawing's own units: a piece is drawn on a 24-unit square. */
export const UNIT = 24;
/** What a piece the seat may not see is called (the loop's `UNSEEN`). The SDK takes no code from the engine, so it is said again here. */
const UNSEEN = "unseen";

const RAD = Math.PI / 180;

function trace(ctx: Pen, layer: Layer): void {
  ctx.beginPath();
  switch (layer.kind) {
    case "rect":
      ctx.roundRect(layer.x, layer.y, layer.w, layer.h, Math.min(layer.r, layer.w / 2, layer.h / 2));
      ctx.fill();
      return;
    case "disc":
      ctx.arc(layer.x, layer.y, layer.r, 0, Math.PI * 2);
      ctx.fill();
      return;
    case "poly": {
      const p = layer.points;
      for (let i = 0; i + 1 < p.length; i += 2) {
        if (i === 0) ctx.moveTo(p[i]!, p[i + 1]!);
        else ctx.lineTo(p[i]!, p[i + 1]!);
      }
      ctx.closePath();
      ctx.fill();
      // Its corners are rounded by a stroke of its own colour: it grows by half of `round`.
      if (layer.round > 0) {
        ctx.lineJoin = "round";
        ctx.lineWidth = layer.round;
        ctx.stroke();
      }
      return;
    }
    case "bar":
      ctx.moveTo(layer.x0, layer.y0);
      ctx.lineTo(layer.x1, layer.y1);
      ctx.lineCap = "round";
      ctx.lineWidth = layer.width;
      ctx.stroke();
      return;
    case "arc":
      ctx.arc(layer.x, layer.y, layer.r, layer.from * RAD, layer.to * RAD, layer.to < layer.from);
      ctx.lineCap = layer.cap ? "round" : "butt";
      ctx.lineWidth = layer.width;
      ctx.stroke();
      return;
    case "path": {
      layer.steps.forEach((s, i) => {
        if ("r" in s) ctx.arc(s.x, s.y, s.r, s.from * RAD, s.to * RAD, s.ccw ?? false);
        else if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      if (layer.fill) {
        ctx.closePath();
        ctx.fill();
      }
      if (layer.width > 0) {
        ctx.lineJoin = "round";
        ctx.lineCap = layer.cap ? "round" : "butt";
        ctx.lineWidth = layer.width;
        ctx.stroke();
      }
      return;
    }
  }
}

/** Paints one layer, every copy of it, as `paintDrawing` does. */
export function paintLayer(ctx: Pen, layer: Layer): void {
  const copies = layer.copies ?? 1;
  for (let k = 0; k < copies; k++) {
    const deg = (layer.turn ?? 0) + k * (layer.spread ?? 0);
    ctx.save();
    if (layer.cut) ctx.globalCompositeOperation = "destination-out";
    if (deg !== 0) {
      ctx.translate(12, 12);
      ctx.rotate(deg * RAD);
      ctx.translate(-12, -12);
    }
    trace(ctx, layer);
    ctx.restore();
  }
}

/**
 * The one painter of a piece drawn from data (ADR 0065, docs/BRAND.md section 3). A drawing is a list of layers
 * on the 24-unit square, painted in order in the fill and stroke colour already set: a layer marked `cut` takes
 * its shape out of what is drawn so far, so the ground shows through. Every board's pieces and the studio's
 * sprite editor paint through here, so what the editor shows is what the board draws.
 */
export function paintDrawing(ctx: Pen, drawing: Drawing, count = 0): void {
  for (const layer of drawing.layers) paintLayer(ctx, layer);
  // A piece that shows a count: its mark once for each one counted, spread evenly about where the mark is drawn.
  const mark = drawing.count;
  if (!mark) return;
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.translate((i - (count - 1) / 2) * mark.step, 0);
    paintLayer(ctx, mark.layer);
    ctx.restore();
  }
}

/** The keys a piece's drawing is looked up by: its kind's in its state, its kind's or its state's, else its own. */
export const drawingKeys = (p: Pick<Piece, "piece" | "kind" | "state">): string[] => [
  ...(p.kind !== undefined && typeof p.state === "string" ? [`${p.piece}-${p.kind}-${p.state}`] : []),
  ...(p.kind === undefined ? [] : [`${p.piece}-${p.kind}`]),
  ...(typeof p.state === "string" ? [`${p.piece}-${p.state}`] : []),
  p.piece,
];

/** What the painter is told by its host: the theme's colours and type, and what each piece and terrain wears. */
export interface Look {
  /** One of the theme's colours, by its name, as a CSS colour. */
  tone(token: string): string;
  /** The drawing a piece wears, and the colour it is painted in. */
  worn(piece: Pick<Piece, "piece" | "kind" | "state">): { readonly drawing: Drawing; readonly tone: string };
  /** The look a cell's terrain wears, or null. */
  terrain(ground: Ground): TerrainLook | null;
  readonly font: { readonly body: string; readonly mono: string };
}

const groundKey = (g: Ground | null | undefined): string => (g ? `${g.terrain}:${g.state ?? ""}` : "");

/**
 * Paints one frame of a scene. The canvas is taken whole: the sheet is scaled to fill it. Order: the ground,
 * canvases under the pieces, terrain, pieces, canvases over them, marks, readouts.
 */
export function paintScene(ctx: Pen, scene: Scene, look: Look, time = 0): void {
  const { width, height } = scene.sheet;
  if (width <= 0 || height <= 0) return;
  const scale = ctx.canvas.width / (width * UNIT);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width * UNIT, height * UNIT);
  ctx.fillStyle = look.tone("raised");
  ctx.fillRect(0, 0, width * UNIT, height * UNIT);

  // One of the skin's drawings on a canvas, where the board file puts it: a canvas's pen counts in cells.
  const draw: Frame["draw"] = (pen, name, at) => {
    const worn = look.worn({ piece: name });
    pen.save();
    pen.globalAlpha = Math.max(0, Math.min(1, at.alpha ?? 1));
    pen.translate(at.x, at.y);
    pen.rotate(((at.turn ?? 0) * Math.PI) / 2);
    const size = (at.size ?? 1) / 24;
    pen.scale(at.flip ? -size : size, size);
    pen.translate(-12, -12);
    pen.fillStyle = pen.strokeStyle = look.tone(at.tone ?? worn.tone);
    paintDrawing(pen, worn.drawing, at.count ?? 0);
    pen.restore();
  };
  const byHand = (under: boolean): void => {
    for (const c of scene.canvases) {
      if (c.under !== under) continue;
      ctx.save();
      ctx.translate(c.x * UNIT, c.y * UNIT);
      ctx.scale(UNIT, UNIT);
      ctx.beginPath();
      ctx.rect(0, 0, c.width, c.height);
      ctx.clip();
      try {
        c.paint(ctx, { time, width: c.width, height: c.height, tone: look.tone, face: (face) => look.font[face], draw });
      } catch {
        // A canvas that fails paints nothing this frame. The scene under it is whole.
      }
      ctx.restore();
    }
  };
  byHand(true);

  const f = scene.field;
  const ox = (f?.x ?? 0) * UNIT;
  const oy = (f?.y ?? 0) * UNIT;
  // Terrain under the pieces: a flat wash on each of its cells, and a hairline where it meets other ground
  // (docs/BRAND.md section 6: flat, no glow). The wash is colour; the edge reads without it.
  if (f?.terrain) {
    scene.ground.forEach((row, y) =>
      row.forEach((g, x) => {
        const l = g && look.terrain(g);
        if (!l) return;
        ctx.save();
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = look.tone(l.tint);
        ctx.fillRect(ox + x * UNIT, oy + y * UNIT, UNIT, UNIT);
        ctx.restore();
      }),
    );
    ctx.save();
    ctx.lineWidth = 1;
    const sides: [number, number, number, number, number, number][] = [
      [0, -1, 0, 0, UNIT, 0],
      [0, 1, 0, UNIT, UNIT, UNIT],
      [-1, 0, 0, 0, 0, UNIT],
      [1, 0, UNIT, 0, UNIT, UNIT],
    ];
    scene.ground.forEach((row, y) =>
      row.forEach((g, x) => {
        const l = g && look.terrain(g);
        if (!l?.edge) return;
        ctx.strokeStyle = look.tone(l.edge);
        const key = groundKey(g);
        for (const [dx, dy, x0, y0, x1, y1] of sides) {
          const nx = x + dx;
          const ny = y + dy;
          // The board's own rim is no edge: the line runs only where this ground meets other ground on the board.
          if (nx < 0 || ny < 0 || nx >= f.width || ny >= f.height || groundKey(scene.ground[ny]?.[nx]) === key) continue;
          ctx.beginPath();
          ctx.moveTo(ox + x * UNIT + x0, oy + y * UNIT + y0);
          ctx.lineTo(ox + x * UNIT + x1, oy + y * UNIT + y1);
          ctx.stroke();
        }
      }),
    );
    ctx.restore();
    // A terrain's drawing fills its cell, under any piece: an arrow, a turret's load, a crate.
    scene.ground.forEach((row, y) =>
      row.forEach((g, x) => {
        const l = g && look.terrain(g);
        if (!l?.drawing) return;
        ctx.save();
        ctx.translate(ox + x * UNIT, oy + y * UNIT);
        ctx.fillStyle = ctx.strokeStyle = look.tone(l.drawing.tint ?? l.tint);
        paintDrawing(ctx, l.drawing);
        ctx.restore();
      }),
    );
  }

  // A zone is a strip of spots, each a hairline cell.
  for (const z of scene.zones) {
    ctx.save();
    ctx.strokeStyle = look.tone("line");
    ctx.lineWidth = 1;
    for (let i = 0; i < z.spots; i++) {
      ctx.beginPath();
      ctx.roundRect((z.x + (z.across ? i : 0)) * UNIT + 1.2, (z.y + (z.across ? 0 : i)) * UNIT + 1.2, UNIT - 2.4, UNIT - 2.4, 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // A control is a button: a hairline plate with its label, and its letter small beside it. A switch that is on is
  // filled, with its label cut out of it, so on is told from off without colour.
  for (const c of scene.controls) {
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = look.tone(c.on ? "cream" : "line");
    ctx.fillStyle = look.tone("cream");
    ctx.beginPath();
    ctx.roundRect(c.x * UNIT + 1.2, c.y * UNIT + 2.4, c.width * UNIT - 2.4, UNIT - 4.8, 4);
    if (c.on) ctx.fill();
    ctx.stroke();
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.font = `700 ${UNIT * 0.4}px ${look.font.body}`;
    ctx.fillStyle = look.tone(c.on ? "ground" : "cream");
    ctx.fillText(c.label, (c.x + c.width / 2 - 0.2) * UNIT, (c.y + 0.5) * UNIT);
    ctx.textAlign = "right";
    ctx.font = `700 ${UNIT * 0.3}px ${look.font.mono}`;
    ctx.fillStyle = look.tone(c.on ? "ground" : "dim");
    ctx.fillText(c.key, (c.x + c.width - 0.25) * UNIT, (c.y + 0.5) * UNIT);
    ctx.restore();
  }

  // Pieces: whatever is leaving or in flight is painted over what stands.
  const still = scene.pieces.filter((p) => !p.leaving);
  for (const p of f?.pieces === false ? [] : [...still, ...scene.pieces.filter((q) => q.leaving)]) {
    if (p.alpha <= 0 || p.scale <= 0) continue;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.alpha);
    ctx.translate(p.x * UNIT, p.y * UNIT);
    ctx.scale(p.scale * 0.82, p.scale * 0.82);
    ctx.translate(-12, -12);
    // A piece the seat may not see is its back: a plate with a frame on it, the same for every piece.
    if (p.piece === UNSEEN) {
      ctx.fillStyle = ctx.strokeStyle = look.tone("dim");
      ctx.beginPath();
      ctx.roundRect(3, 1, 18, 22, 3);
      ctx.fill();
      ctx.strokeStyle = look.tone("ground");
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(6.5, 4.5, 11, 15, 1.5);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    const { drawing, tone } = look.worn(p);
    ctx.fillStyle = ctx.strokeStyle = look.tone(tone);
    paintDrawing(ctx, drawing, typeof p.state === "number" ? p.state : 0);
    ctx.restore();
  }

  byHand(false);

  const corner = (p: Cell): [number, number] => [ox + (p.x + (f?.shift?.(p.y) ?? 0)) * UNIT, oy + (p.y + (f?.drop?.(p.x) ?? 0)) * UNIT];
  const mark = (m: Mark): void => {
    if (m.places.length === 0) return;
    ctx.save();
    ctx.globalAlpha = m.alpha ?? 1;
    ctx.strokeStyle = ctx.fillStyle = look.tone(m.tone);
    ctx.lineWidth = 1.4;
    ctx.setLineDash(m.dash ? [3, 2] : []);
    if (m.shape === "wash") {
      for (const p of m.places) ctx.fillRect(...corner(p), UNIT, UNIT);
    } else if (m.shape === "line") {
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.beginPath();
      m.places.forEach((p, i) => {
        const [x, y] = corner(p);
        if (i === 0) ctx.moveTo(x + UNIT / 2, y + UNIT / 2);
        else ctx.lineTo(x + UNIT / 2, y + UNIT / 2);
      });
      ctx.stroke();
    } else if (m.shape === "span") {
      const xs = m.places.map((p) => p.x);
      const ys = m.places.map((p) => p.y);
      const [x, y] = corner({ x: Math.min(...xs), y: Math.min(...ys) });
      ctx.beginPath();
      ctx.roundRect(x + 1.2, y + 1.2, (Math.max(...xs) - Math.min(...xs) + 1) * UNIT - 2.4, (Math.max(...ys) - Math.min(...ys) + 1) * UNIT - 2.4, 4);
      ctx.stroke();
    } else {
      for (const p of m.places) {
        const [x, y] = corner(p);
        ctx.beginPath();
        ctx.roundRect(x + 1.2, y + 1.2, UNIT - 2.4, UNIT - 2.4, 4);
        ctx.stroke();
      }
    }
    ctx.restore();
  };
  for (const m of Object.values(scene.marks)) mark(m);

  for (const r of Object.values(scene.readouts)) {
    if (r.alpha <= 0 || r.text === "") continue;
    ctx.save();
    ctx.globalAlpha = Math.min(1, r.alpha);
    ctx.translate(r.x * UNIT, r.y * UNIT);
    ctx.scale(r.scale, r.scale);
    ctx.font = `700 ${r.size * UNIT}px ${r.face === "mono" ? look.font.mono : look.font.body}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // A ground edge keeps the words readable over any piece.
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(1.5, r.size * UNIT * 0.2);
    ctx.strokeStyle = look.tone("ground");
    ctx.strokeText(r.text, 0, 0);
    ctx.fillStyle = look.tone(r.tone);
    ctx.fillText(r.text, 0, 0);
    ctx.restore();
  }
}
