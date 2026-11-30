// Deflectors' board: one part of its own, the range, which paints the pieces itself: a mirror's setting and a lens's
// kind are states, and each wears a drawing of its own. The grid stands in a ring a cell wide: the
// emitters down its left side, each under a sign of its own, and the targets on the other three, each over the
// lenses its recipe asks for. Where they stand is said by the rules' events. The way every beam would go if the
// emitters fired now is drawn over the grid, amber where it would light a target: that is the rules' to say, so the
// board asks them for the shot and draws the rays it is told. Under the ring are the bin and the queue. A tap on a
// cell puts the next piece there, a tap on it in the queue turns it, a tap on the bin bins it, and a tap on the
// emitters fires. Every drawing and every length is in skin.json, and every word is in words.json.
import { board, part, type Cell, type Direction } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

const QUEUE = "queue";
const BIN = "bin";
const FIRE = "fire";
/** The drawing a piece in the queue wears, by the number the `piece` event gives it. */
const WORN = ["", "mirror-0", "mirror-1", "lens-0", "lens-1", "lens-2", "splitter"];
const LENSES = 3;
const STEP: Record<Direction, Cell> = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } };
const past = (at: Cell, way: Direction, by = 1): Cell => ({ x: at.x + STEP[way].x * by, y: at.y + STEP[way].y * by });

/** One branch of a beam: the cells it goes through, the way it heads at the end, and how it began and ended. */
interface Ray { readonly cells: readonly Cell[]; readonly heading: Direction; readonly lit: boolean; readonly split: boolean; readonly stopped: boolean }
interface Range {
  emitters: { id: number; at: Cell; heading: Direction }[];
  /** Each target by its id: the cell it stands outside, its side, and its recipe as a mask of lens kinds. */
  targets: Map<number, { at: Cell; side: Direction; recipe: number }>;
  /** The pieces waiting, the next first, and how many the round has used. */
  queue: number[];
  used: number;
  /** The shot as it would go now, whether it must be asked for again, and how bright the last shot still is. */
  rays: Ray[];
  stale: boolean;
  flash: number;
}

const range = part<Range>({
  name: "range",
  state: () => ({ emitters: [], targets: new Map(), queue: [], used: 0, rays: [], stale: true, flash: 0 }),
  arrange(sheet, ctx) {
    // A ring a cell wide round the grid, and under it the bin and the queue.
    const field = sheet.field({ x: 1, y: 1, pieces: false });
    const [width, rows] = [field.width, field.height];
    const shown = Number(ctx.settings.queueSize ?? 3);
    sheet.size(width + 2, rows + 3.2);
    sheet.zone(FIRE, { x: 0, y: 1, spots: rows, across: false });
    sheet.zone(BIN, { x: 1, y: rows + 2.1, spots: 1 });
    sheet.zone(QUEUE, { x: 2.5, y: rows + 2.1, spots: shown });
    ctx.mark("cursor", { shape: "ring", places: [{ x: 0, y: 0 }], tone: "cream" });
    /** The middle of a cell on the sheet, the ring's cells too. */
    const mid = (c: Cell): [number, number] => [c.x + 1.5, c.y + 1.5];

    // Under the pieces: a dot in every cell.
    sheet.canvas("dots", {
      under: true,
      paint(pen, frame) {
        pen.fillStyle = frame.tone("dim");
        for (let y = 0; y < rows; y++)
          for (let x = 0; x < width; x++) {
            if (ctx.at({ x, y })) continue;
            pen.beginPath();
            pen.arc(x + 0.5, y + 0.5, 0.04, 0, Math.PI * 2);
            pen.fill();
          }
      },
    });

    sheet.canvas("range", {
      x: 0,
      y: 0,
      width: width + 2,
      height: rows + 3.2,
      paint(pen, frame) {
        const s = ctx.state;
        // The pieces: a mirror by the way it is set, and a lens by its kind, each a drawing of its own.
        for (const p of ctx.scene.pieces) frame.draw(pen, p.piece === "splitter" ? "splitter" : `${p.piece}-${String(p.state ?? 0)}`, { x: p.x, y: p.y, size: 0.86 * p.scale, alpha: p.alpha });
        // The rays: every branch from where it begins, through its cells, and off the grid unless it stopped on it.
        pen.lineJoin = pen.lineCap = "round";
        for (const lit of [false, true])
          for (const r of s.rays) {
            if (r.lit !== lit || r.cells.length === 0) continue;
            const from = r.split ? [] : [mid(past(r.cells[0]!, s.emitters.find((e) => e.at.x === r.cells[0]!.x && e.at.y === r.cells[0]!.y)?.heading ?? "right", -1))];
            const points = [...from, ...r.cells.map(mid), ...(r.stopped ? [] : [mid(past(r.cells.at(-1)!, r.heading))])];
            pen.globalAlpha = (lit ? 0.6 : 0.28) + (1 - (lit ? 0.6 : 0.28)) * s.flash;
            pen.strokeStyle = frame.tone(lit ? "amber" : "cream");
            pen.lineWidth = lit ? 0.09 : 0.05;
            pen.beginPath();
            points.forEach(([x, y], i) => (i === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y)));
            pen.stroke();
          }
        pen.globalAlpha = 1;

        // The emitters, each under its sign.
        for (const e of s.emitters) {
          const [x, y] = mid(past(e.at, e.heading, -1));
          frame.draw(pen, `sign-${e.id % 3}`, { x, y, size: 0.6 });
        }

        // The targets: a bullseye, ringed where the shot would light it, over a small glass for each lens of its recipe.
        const ends = s.rays.flatMap((r) => (r.lit && r.cells.length > 0 ? [past(r.cells.at(-1)!, r.heading)] : []));
        for (const t of s.targets.values()) {
          const out = past(t.at, t.side);
          const [x, y] = mid(out);
          const lenses = Array.from({ length: LENSES }, (_, k) => k).filter((k) => (t.recipe >> k) & 1);
          frame.draw(pen, "target", { x, y: y - (lenses.length > 0 ? 0.12 : 0), size: 0.62 });
          lenses.forEach((k, i) => frame.draw(pen, `lens-${k}`, { x: x + (i - (lenses.length - 1) / 2) * 0.3, y: y + 0.34, size: 0.28 }));
          if (!ends.some((c) => c.x === out.x && c.y === out.y)) continue;
          pen.strokeStyle = frame.tone("amber");
          pen.lineWidth = 0.05;
          pen.beginPath();
          pen.roundRect(x - 0.46, y - 0.46, 0.92, 0.92, 0.14);
          pen.stroke();
        }

        // The bin, the queue with the next piece framed, and the pieces the round has left.
        const y = rows + 2.6;
        pen.strokeStyle = frame.tone("cream");
        pen.lineWidth = 0.05;
        pen.beginPath();
        pen.moveTo(1.24, y - 0.14);
        pen.lineTo(1.76, y - 0.14);
        pen.moveTo(1.3, y - 0.14);
        pen.lineTo(1.36, y + 0.26);
        pen.lineTo(1.64, y + 0.26);
        pen.lineTo(1.7, y - 0.14);
        pen.moveTo(1.42, y - 0.24);
        pen.lineTo(1.58, y - 0.24);
        pen.stroke();
        s.queue.slice(0, shown).forEach((kind, i) => frame.draw(pen, WORN[kind] ?? "mirror", { x: 3 + i, y, size: i === 0 ? 0.8 : 0.62, alpha: i === 0 ? 1 : 0.6 }));
        if (s.queue.length > 0) {
          pen.strokeStyle = frame.tone("amber");
          pen.lineWidth = 0.06;
          pen.beginPath();
          pen.roundRect(2.54, y - 0.46, 0.92, 0.92, 0.14);
          pen.stroke();
        }
        pen.save();
        pen.scale(0.01, 0.01);
        pen.font = `700 30px ${frame.face("mono")}`;
        pen.textAlign = "right";
        pen.textBaseline = "middle";
        pen.fillStyle = frame.tone("dim");
        pen.fillText(String(Math.max(0, Number(ctx.settings.pieces ?? 0) - s.used)), (width + 1.8) * 100, y * 100);
        pen.restore();
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    const f = event.fields;
    switch (event.event) {
      case "deal":
        s.emitters = [];
        s.targets = new Map();
        s.queue = [];
        s.rays = [];
        s.used = 0;
        s.stale = true;
        playback.changes();
        return true;
      case "emitter":
        s.emitters.push({ id: f.id as number, at: f.at as Cell, heading: f.heading as Direction });
        return true;
      case "target":
        s.targets.set(f.id as number, { at: f.at as Cell, side: f.side as Direction, recipe: f.recipe as number });
        s.stale = true;
        return true;
      case "piece":
        s.queue.push(f.kind as number);
        return true;
      case "place":
      case "bin":
        s.queue.shift();
        s.used++;
        s.stale = true;
        playback.changes();
        return true;
      case "turn":
        // A mirror set one way is turned the other.
        if (s.queue[0] === 1 || s.queue[0] === 2) s.queue[0] = 3 - s.queue[0];
        return true;
      case "fire":
        // The shot's own rays follow, and stay bright a moment.
        s.rays = [];
        playback.drift(ctx.length("shot"), (t) => (s.flash = 1 - t), "in");
        if ((f.lit as number) >= 2) playback.callout("callout.volley", f.lit as number);
        return true;
      case "ray":
        s.rays.push({ cells: f.cells as readonly Cell[], heading: f.heading as Direction, lit: f.lit === true, split: f.split === true, stopped: f.stopped === true });
        return true;
      case "spend":
        s.stale = true;
        playback.changes();
        return true;
      default:
        return;
    }
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    switch (g.gesture) {
      case "point":
        if (g.by === "keys") ctx.mark("cursor", { shape: "ring", places: [g.at], tone: "cream" });
        return true;
      case "tap":
        moves.make({ move: "place", at: g.at });
        return true;
      case "pick":
        // A tap on the next piece turns it, on the bin bins it, and on the emitters fires them.
        if (g.zone === QUEUE && g.spot === 0 && s.queue.length > 0) moves.make({ move: "turn" });
        else if (g.zone === BIN) moves.make({ move: "bin" });
        else if (g.zone === FIRE) moves.make({ move: "fire" });
        return true;
      case "carry":
        if (g.zone === QUEUE && g.spot === 0) moves.make({ move: "place", at: g.to });
        return true;
      case "swipe":
        // By the keys, the down arrow past the grid's foot turns the next piece, and the left arrow past its left side fires.
        if (g.by !== "keys") return false;
        if (g.direction === "down") moves.make({ move: "turn" });
        else if (g.direction === "left") moves.make({ move: "fire" });
        return true;
      case "hold":
        // By the keys, Shift with Enter bins the next piece. A press that rests on a cell is still a tap.
        if (g.by !== "keys") return false;
        moves.make({ move: "bin" });
        return true;
      default:
        return true;
    }
  },

  rest(time, ctx, moves) {
    const s = ctx.state;
    if (s.stale) {
      // The way every beam would go is the rules' to say: the shot is asked for. Just after a shot the emitters are not ready, and it is asked for again.
      const shot = moves.preview({ move: "fire" });
      if (shot) {
        s.stale = false;
        s.rays = shot.flatMap((e) => (e.event === "ray" ? [{ cells: e.fields.cells as readonly Cell[], heading: e.fields.heading as Direction, lit: e.fields.lit === true, split: e.fields.split === true, stopped: e.fields.stopped === true }] : []));
      }
    }
    if (ctx.hinted) ctx.mark("hint", { shape: "ring", places: ctx.hinted, tone: "cream", alpha: 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

export default board(document, [range]);
