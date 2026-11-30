// Cutting's board: the stock grid and one part of its own, the table. The ore is drawn by the SDK from skin.json, each
// ore a square with a cut-out of its own. Which pieces lie on the table is the rules' to say, so the board keeps the
// pieces the events name and draws a line round each. A cut is made between two cells that touch: a swipe from one
// onto the other, or a tap on one and then the other, and the line it would run is shown across the whole piece. A
// strip over the slab holds a pip for each cut left and the tray that takes the slab as it stands. Every word is in
// words.json.
import { board, grid, part, type Cell, type Direction } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

const TRAY = "tray";
const GRADES = ["flawless", "clean", "rough"];
/** A piece on the table: the number a cut names it by, and its corners. */
interface Piece { readonly id: number; readonly from: Cell; readonly to: Cell }
/** A cut: the piece, and the grid line it runs along. */
interface Cut { readonly piece: Piece; readonly vertical: boolean; readonly at: number }
interface Table {
  pieces: Piece[];
  /** The cuts the slab was given, and those left. */
  cuts: number;
  left: number;
  /** The cell held for a cut, and the cut lined up. */
  held: Cell | null;
  lined: Cut | null;
}
const same = (a: Cell | null, b: Cell): boolean => a !== null && a.x === b.x && a.y === b.y;
const STEP: Record<Direction, Cell> = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } };

const table = part<Table>({
  name: "table",
  state: () => ({ pieces: [], cuts: 0, left: 0, held: null, lined: null }),
  arrange(sheet, ctx) {
    const field = sheet.field({ y: 1 });
    const width = field.width;
    sheet.size(width, field.height + 1);
    sheet.zone(TRAY, { x: width - 1, y: 0, spots: 1 });
    ctx.mark("cursor", { shape: "ring", places: [{ x: 0, y: 0 }], tone: "cream" });

    // The strip: a pip for each cut the slab was given, filled while it is left, and the tray.
    sheet.canvas("strip", {
      x: 0,
      y: 0,
      width,
      height: 1,
      paint(pen, frame) {
        const s = ctx.state;
        pen.lineWidth = 0.05;
        pen.lineJoin = pen.lineCap = "round";
        for (let i = 0; i < s.cuts; i++) {
          // A cut is a short stroke on a slant, as a torch draws one.
          pen.strokeStyle = frame.tone(i < s.left ? "amber" : "dim");
          pen.lineWidth = i < s.left ? 0.1 : 0.05;
          pen.beginPath();
          pen.moveTo(0.3 + i * 0.3, 0.68);
          pen.lineTo(0.48 + i * 0.3, 0.32);
          pen.stroke();
        }
        // The tray: an arrow down into an open box.
        const x = width - 0.5;
        pen.strokeStyle = frame.tone("cream");
        pen.lineWidth = 0.06;
        pen.beginPath();
        pen.moveTo(x - 0.24, 0.5);
        pen.lineTo(x - 0.24, 0.74);
        pen.lineTo(x + 0.24, 0.74);
        pen.lineTo(x + 0.24, 0.5);
        pen.moveTo(x, 0.24);
        pen.lineTo(x, 0.56);
        pen.moveTo(x - 0.12, 0.44);
        pen.lineTo(x, 0.56);
        pen.lineTo(x + 0.12, 0.44);
        pen.stroke();
      },
    });

    // Over the ore: a line round each piece on the table, and the cut lined up, across its whole piece.
    sheet.canvas("pieces", {
      paint(pen, frame) {
        const s = ctx.state;
        pen.lineJoin = pen.lineCap = "round";
        pen.strokeStyle = frame.tone("cream");
        pen.lineWidth = 0.05;
        for (const p of s.pieces) pen.strokeRect(p.from.x + 0.02, p.from.y + 0.02, p.to.x - p.from.x + 0.96, p.to.y - p.from.y + 0.96);
        const c = s.lined;
        if (!c) return;
        pen.strokeStyle = frame.tone("amber");
        pen.lineWidth = 0.12;
        pen.beginPath();
        if (c.vertical) {
          pen.moveTo(c.at, c.piece.from.y);
          pen.lineTo(c.at, c.piece.to.y + 1);
        } else {
          pen.moveTo(c.piece.from.x, c.at);
          pen.lineTo(c.piece.to.x + 1, c.at);
        }
        pen.stroke();
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    const letGo = (): void => {
      s.held = s.lined = null;
      ctx.mark("held", null);
    };
    if (GRADES.includes(event.event)) {
      // What is left on the table is scrap.
      s.pieces = [];
      letGo();
      playback.changes();
      playback.callout(`callout.${event.event}`, event.event === "flawless" ? 6 : event.event === "clean" ? 4 : 2);
      return true;
    }
    switch (event.event) {
      case "slab":
        s.pieces = [];
        s.cuts = s.left = event.fields.cuts as number;
        letGo();
        playback.changes();
        return true;
      case "piece":
        s.pieces.push({ id: event.fields.id as number, from: event.fields.from as Cell, to: event.fields.to as Cell });
        return true;
      case "cut":
        s.pieces = s.pieces.filter((p) => p.id !== event.fields.piece);
        s.left = Math.max(0, s.left - 1);
        letGo();
        return true;
      case "bank": {
        const places = event.changes.flatMap((c) => (c.change === "leave" ? [c.at] : []));
        playback.changes();
        playback.mark({ shape: "span", places, tone: "amber" });
        return true;
      }
      default:
        return;
    }
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const within = (p: Piece, c: Cell): boolean => c.x >= p.from.x && c.x <= p.to.x && c.y >= p.from.y && c.y <= p.to.y;
    /** The cut between two cells that touch in one piece, or null. */
    const between = (a: Cell, b: Cell): Cut | null => {
      const piece = s.pieces.find((p) => within(p, a) && within(p, b));
      if (!piece || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) return null;
      return a.y === b.y ? { piece, vertical: true, at: Math.max(a.x, b.x) } : { piece, vertical: false, at: Math.max(a.y, b.y) };
    };
    const hold = (at: Cell | null): void => {
      s.held = at;
      s.lined = null;
      ctx.mark("held", at ? { shape: "ring", places: [at], tone: "amber" } : null);
    };
    const cut = (c: Cut | null): boolean => {
      if (!c) return false;
      hold(null);
      moves.make({ move: "cut", piece: c.piece.id, vertical: c.vertical, at: c.at });
      return true;
    };
    const done = (): void => {
      hold(null);
      moves.make({ move: "done" });
    };
    switch (g.gesture) {
      case "point":
        if (g.by === "keys") ctx.mark("cursor", { shape: "ring", places: [g.at], tone: "cream" });
        // With a cell held, the cut between it and the cell pointed at is lined up.
        s.lined = s.held ? between(s.held, g.at) : null;
        return true;
      case "tap":
        if (s.held && cut(between(s.held, g.at))) return true;
        hold(same(s.held, g.at) ? null : g.at);
        return true;
      case "swipe":
        // By pointer a swipe from a cell onto its neighbour cuts between the two. By the keys an arrow past the slab's edge does nothing.
        if (g.by !== "keys") cut(between(g.from, { x: g.from.x + STEP[g.direction].x, y: g.from.y + STEP[g.direction].y }));
        return true;
      case "drag":
        cut(between(g.from, g.to));
        return true;
      case "pick":
        if (g.zone !== TRAY) return false;
        done();
        return true;
      case "hold":
        // By the keys, Shift with Enter gives the slab up as it stands. A press that rests on a cell is still a tap.
        if (g.by !== "keys") return false;
        done();
        return true;
      case "cancel":
        hold(null);
        return true;
      case "leave":
        s.lined = null;
        return true;
      default:
        return true;
    }
  },

  rest(time, ctx) {
    if (ctx.hinted) ctx.mark("hint", { shape: "ring", places: ctx.hinted, tone: "cream", alpha: 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

export default board(document, [grid(), table]);
