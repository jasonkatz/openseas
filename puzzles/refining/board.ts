// Refining's board: one part of its own, the tower. The tower is a honeycomb, every other column half a cell low, so
// the field's columns are dropped and the SDK draws the fractions, the marks and the touches by that. Which columns
// sit low turns over with every draw, and the board counts the draws it plays. A line joins every pair that may swap
// and the lamp over the outlet says how its column would go: both are the rules' to say, so the board asks them. A
// swap is a drag onto a touching piece, or a tap on one and then the other. A tap on the lamp draws the outlet now.
// By the keys Enter trades a piece with the one up and to its right, and Shift with Enter the one down and to its right.
// Every drawing and every length is in skin.json, and every word is in words.json.
import { board, part, type Cell, type Moves } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

const GRADES = ["clear", "smooth", "plain", "foul", "dump", "spill"] as const;
type Grade = (typeof GRADES)[number];
const LAMP = "lamp";
interface Tower {
  /** The columns drawn this round: which columns sit low turns on it. */
  draws: number;
  /** The clear columns in a row. */
  run: number;
  /** The piece held for a swap. */
  held: Cell | null;
  /** Every pair that may swap, how the outlet would go if drawn now, and whether both must be asked for again. */
  links: [Cell, Cell][];
  outlet: Grade | null;
  stale: boolean;
  /** When the count to the next draw began, in the frame's time. Null until a frame has seen it. */
  since: number | null;
}
const same = (a: Cell | null, b: Cell): boolean => a !== null && a.x === b.x && a.y === b.y;

const tower = part<Tower>({
  name: "tower",
  state: () => ({ draws: 0, run: 0, held: null, links: [], outlet: null, stale: true, since: null }),
  arrange(sheet, ctx) {
    const drop = (column: number): number => (((column + ctx.state.draws) & 1) === 1 ? 0.5 : 0);
    const field = sheet.field({ y: 1, terrain: false, drop });
    const [width, rows] = [field.width, field.height];
    sheet.size(width, rows + 1.5);
    sheet.zone(LAMP, { x: width - 1, y: 0, spots: 1 });
    ctx.mark("cursor", { shape: "ring", places: [{ x: 0, y: 0 }], tone: "cream" });

    // The strip: a pip for each clear column the run pays for, filled for each in the run, and the outlet's lamp.
    sheet.canvas("strip", {
      x: 0,
      y: 0,
      width,
      height: 1,
      paint(pen, frame) {
        const s = ctx.state;
        const cap = Number(ctx.settings.runCap ?? 0);
        pen.lineWidth = 0.05;
        for (let i = 0; i < cap; i++) {
          pen.beginPath();
          pen.moveTo(0.4 + i * 0.34, 0.34);
          pen.lineTo(0.56 + i * 0.34, 0.62);
          pen.lineTo(0.24 + i * 0.34, 0.62);
          pen.closePath();
          if (i < s.run) {
            pen.fillStyle = frame.tone("amber");
            pen.fill();
          } else {
            pen.strokeStyle = frame.tone("dim");
            pen.stroke();
          }
        }

        // The lamp: a ring that fills as the clock comes round to the next draw, round a sign of how the outlet would go.
        s.since ??= frame.time;
        const pulse = Number(ctx.settings.pulseTicks ?? 0) * ctx.length("tick");
        const through = pulse > 0 ? Math.min(1, (frame.time - s.since) / pulse) : 0;
        const [x, y] = [width - 0.5, 0.5];
        const rises = s.outlet !== "dump" && s.outlet !== "spill";
        const tone = s.outlet === "clear" || s.outlet === "smooth" ? "amber" : s.outlet === "foul" ? "danger" : "cream";
        pen.strokeStyle = frame.tone("line");
        pen.lineWidth = 0.07;
        pen.beginPath();
        pen.arc(x, y, 0.36, 0, Math.PI * 2);
        pen.stroke();
        pen.strokeStyle = frame.tone(tone);
        pen.beginPath();
        pen.arc(x, y, 0.36, -Math.PI / 2, -Math.PI / 2 + through * Math.PI * 2);
        pen.stroke();
        // A column that rises is an arrow up, one that sinks an arrow down. A clear one is filled, a foul one struck.
        const tip = rises ? -1 : 1;
        pen.lineJoin = pen.lineCap = "round";
        pen.fillStyle = frame.tone(tone);
        pen.beginPath();
        pen.moveTo(x, y + tip * 0.18);
        pen.lineTo(x + 0.17, y - tip * 0.1);
        pen.lineTo(x - 0.17, y - tip * 0.1);
        pen.closePath();
        if (s.outlet === "clear") pen.fill();
        else pen.stroke();
        if (s.outlet === "foul") {
          pen.beginPath();
          pen.moveTo(x - 0.2, y + 0.2);
          pen.lineTo(x + 0.2, y - 0.2);
          pen.stroke();
        }
      },
    });

    // Under the fractions: the outlet's column, and a line for each pair that may swap.
    sheet.canvas("links", {
      under: true,
      height: rows + 0.5,
      paint(pen, frame) {
        pen.strokeStyle = frame.tone("line");
        pen.lineWidth = 0.04;
        pen.beginPath();
        pen.roundRect(width - 0.96, drop(width - 1) + 0.04, 0.92, rows - 0.08, 0.2);
        pen.stroke();
        pen.strokeStyle = frame.tone("line");
        pen.lineWidth = 0.08;
        pen.lineCap = "round";
        pen.beginPath();
        for (const [a, b] of ctx.state.links) {
          pen.moveTo(a.x + 0.5, a.y + 0.5 + drop(a.x));
          pen.lineTo(b.x + 0.5, b.y + 0.5 + drop(b.x));
        }
        pen.stroke();
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    const field = ctx.scene.field;
    s.stale = true;
    if (event.event === "deal") {
      s.draws = s.run = 0;
      s.held = null;
      s.since = null;
      ctx.mark("held", null);
      playback.changes();
      return true;
    }
    if (event.event === "smoke") {
      playback.changes();
      playback.mark({ shape: "ring", places: [event.fields.at as Cell], tone: "danger" });
      return true;
    }
    const grade = GRADES.find((g) => g === event.event);
    if (!grade || !field) return;
    // The columns turn over before the changes are asked for, so every piece keeps its height as it moves.
    s.draws++;
    s.since = null;
    s.held = null;
    ctx.mark("held", null);
    if (grade === "clear") s.run = event.fields.run as number;
    else if (grade !== "dump") s.run = 0;
    playback.changes();
    const outlet = Array.from({ length: field.height }, (_, y) => ({ x: field.width - 1, y }));
    if (grade !== "plain") playback.mark({ shape: "wash", places: outlet, tone: grade === "clear" || grade === "smooth" ? "amber" : grade === "foul" ? "danger" : "dim", alpha: 0.2 });
    if (grade === "clear") playback.callout("callout.clear", 1 + s.run);
    else if (grade === "foul" || grade === "spill" || grade === "dump") playback.callout(`callout.${grade}`, 1);
    return true;
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const field = ctx.scene.field;
    if (!field) return false;
    /** How high a cell's centre stands on the sheet. */
    const height = (c: Cell): number => c.y + (field.drop?.(c.x) ?? 0);
    const hold = (at: Cell | null): void => {
      s.held = at;
      ctx.mark("held", at ? { shape: "ring", places: [at], tone: "amber" } : null);
    };
    /** Swaps two pieces that touch across two columns. The move is the left one's, up or down. */
    const swap = (a: Cell, b: Cell): boolean => {
      const [left, right] = a.x < b.x ? [a, b] : [b, a];
      if (right.x - left.x !== 1 || Math.abs(height(right) - height(left)) !== 0.5) return false;
      hold(null);
      moves.make({ move: "swap", at: left, dir: height(right) > height(left) ? 1 : 0 });
      return true;
    };
    /** The piece touching a cell on the side, and the half, a drag went toward. */
    const toward = (from: Cell, to: Cell): Cell | null => {
      const x = from.x + Math.sign(to.x - from.x);
      if (x === from.x || x < 0 || x >= field.width) return null;
      const y = height(from) + (height(to) > height(from) ? 0.5 : -0.5) - (field.drop?.(x) ?? 0);
      return y >= 0 && y < field.height ? { x, y } : null;
    };
    switch (g.gesture) {
      case "point":
        if (g.by === "keys") ctx.mark("cursor", { shape: "ring", places: [g.at], tone: "cream" });
        return true;
      case "tap":
        // By the keys a piece trades with the one up and to its right, and with Shift the one down and to its right.
        if (g.by === "keys") moves.make({ move: "swap", at: g.at, dir: 0 });
        else if (!(s.held && !same(s.held, g.at) && swap(s.held, g.at))) hold(same(s.held, g.at) ? null : g.at);
        return true;
      case "drag": {
        const other = toward(g.from, g.to);
        if (other) swap(g.from, other);
        return true;
      }
      case "pick":
        if (g.zone !== LAMP) return false;
        moves.make({ move: "draw" });
        return true;
      case "hold":
        // A press that rests on a piece is still a tap.
        if (g.by !== "keys") return false;
        moves.make({ move: "swap", at: g.at, dir: 1 });
        return true;
      case "swipe":
        // A drag is read when it is let go, so it may go up or down a diagonal. The up arrow past the tower's top draws the outlet now.
        if (g.by !== "keys") return false;
        if (g.direction === "up") moves.make({ move: "draw" });
        return true;
      case "cancel":
        hold(null);
        return true;
      default:
        return true;
    }
  },

  rest(time, ctx, moves) {
    const s = ctx.state;
    const field = ctx.scene.field;
    if (s.stale && field) {
      // Which pairs may swap, and how the outlet would go, are the rules' to say: each is asked.
      s.stale = false;
      s.links = linked(moves, field.width, field.height);
      const drawn = moves.preview({ move: "draw" })?.find((e) => GRADES.some((g) => g === e.event));
      s.outlet = (drawn?.event as Grade | undefined) ?? null;
    }
    if (ctx.hinted) ctx.mark("hint", { shape: "ring", places: ctx.hinted, tone: "cream", alpha: 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

/** Every pair the rules would swap: each cell with the one up and the one down of it in the column to its right. */
function linked(moves: Moves, width: number, height: number): [Cell, Cell][] {
  const out: [Cell, Cell][] = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width - 1; x++)
      for (const dir of [0, 1]) {
        const other = moves.preview({ move: "swap", at: { x, y }, dir })?.find((e) => e.event === "swap")?.fields.other as Cell | undefined;
        if (other) out.push([{ x, y }, other]);
      }
  return out;
}

export default board(document, [tower]);
