// Refining's board: one part of its own, the tower. The tower is a honeycomb on its side: its rows are flat and every
// other one stands half a cell to the right, so the field's rows are shifted and the SDK draws the fractions, the
// marks and the touches by that. It drains downward, so it stands tall on a phone: the outlet is the bottom row, and
// the strip under it holds the run and the lamp. A row keeps where it stands as it moves down, so which rows stand to
// the right turns over with every draw, and the board counts the draws it plays. A line joins every pair that may
// swap and the lamp says how the outlet's row would go: both are the rules' to say, so the board asks them. A drag
// carries its piece: each time it comes over a piece it may trade with, the two swap and the drag goes on from there,
// so one drag takes a piece several steps. A tap on one piece and then the other swaps them too. A tap on the lamp
// draws the outlet now. By the keys Enter trades a piece with the one down and to its left, and Shift with Enter the
// one down and to its right; the down arrow past the bottom draws the outlet.
// Every drawing and every length is in skin.json, and every word is in words.json.
import { board, part, type Cell, type Ctx, type Moves } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

const GRADES = ["clear", "smooth", "plain", "foul", "dump", "spill"] as const;
type Grade = (typeof GRADES)[number];
const LAMP = "lamp";
interface Tower {
  /** The rows drawn this round: which rows stand to the right turns on it. */
  draws: number;
  /** The clear rows in a run. */
  run: number;
  /** The piece held for a swap. */
  held: Cell | null;
  /** The drag under way, if any. */
  drag: Drag | null;
  /** Every pair that may swap, how the outlet would go if drawn now, and whether both must be asked for again. */
  links: [Cell, Cell][];
  outlet: Grade | null;
  stale: boolean;
  /** When the count to the next draw began, in the frame's time. Null until a frame has seen it. */
  since: number | null;
}
/**
 * A drag that carries its piece: where the press began, where the piece is now, the places the press has come onto
 * that the piece has still to follow it through, and whether it has been let go. A swap waits on the one before it to come back, `since` it was made; a draw while the
 * press is down moves the piece away from the finger, and the drag is then `dead` until it is let go.
 */
interface Drag {
  from: Cell;
  carried: Cell;
  path: Cell[];
  waiting: boolean;
  since: number | null;
  done: boolean;
  dead: boolean;
}
/** How long a swap is waited on before the drag stops asking: one the rules refused never comes back. */
const WAIT_MS = 2000;
type SwapMove = { move: "swap"; at: Cell; dir: number };
const same = (a: Cell | null, b: Cell): boolean => a !== null && a.x === b.x && a.y === b.y;

const tower = part<Tower>({
  name: "tower",
  state: () => ({ draws: 0, run: 0, held: null, drag: null, links: [], outlet: null, stale: true, since: null }),
  arrange(sheet, ctx) {
    const shift = (row: number): number => (((row + ctx.state.draws) & 1) === 1 ? 0.5 : 0);
    const field = sheet.field({ y: 0, terrain: false, shift });
    const [width, rows] = [field.width, field.height];
    // Half a cell wider than the tower, for the rows that stand to the right.
    const wide = width + 0.5;
    sheet.size(wide, rows + 1);
    sheet.zone(LAMP, { x: wide - 1, y: rows, spots: 1 });

    // The strip under the tower: a pip for each clear row the run pays for, filled for each in the run, and the outlet's lamp.
    sheet.canvas("strip", {
      x: 0,
      y: rows,
      width: wide,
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
        const [x, y] = [wide - 0.5, 0.5];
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
        // A row that rises is an arrow up, one that sinks an arrow down. A clear one is filled, a foul one struck.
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

    // Under the fractions: the outlet's row, and a line for each pair that may swap.
    sheet.canvas("links", {
      under: true,
      x: 0,
      y: 0,
      width: wide,
      height: rows,
      paint(pen, frame) {
        // The outlet: the bottom row, in a frame.
        pen.strokeStyle = frame.tone("line");
        pen.lineWidth = 0.04;
        pen.beginPath();
        pen.roundRect(shift(rows - 1) + 0.04, rows - 1 + 0.04, width - 0.08, 0.92, 0.2);
        pen.stroke();
        pen.strokeStyle = frame.tone("line");
        pen.lineWidth = 0.08;
        pen.lineCap = "round";
        pen.beginPath();
        for (const [a, b] of ctx.state.links) {
          pen.moveTo(a.x + 0.5 + shift(a.y), a.y + 0.5);
          pen.lineTo(b.x + 0.5 + shift(b.y), b.y + 0.5);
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
      s.held = s.drag = null;
      s.since = null;
      ctx.mark("held", null);
      ctx.mark("carried", null);
      playback.changes();
      return true;
    }
    if (event.event === "swap") {
      // The swap a drag waits on has come back: the drag may take its next step.
      // The piece it carries wears the amber ring where it now stands.
      if (s.drag) {
        s.drag.waiting = false;
        if (!s.drag.done && !s.drag.dead) ctx.mark("carried", { shape: "ring", places: [s.drag.carried], tone: "amber" });
      }
      return;
    }
    if (event.event === "smoke") {
      playback.changes();
      playback.mark({ shape: "ring", places: [event.fields.at as Cell], tone: "danger" });
      return true;
    }
    const grade = GRADES.find((g) => g === event.event);
    if (!grade || !field) return;
    // The rows turn over before the changes are asked for, so every piece keeps where it stands as it moves down.
    s.draws++;
    s.since = null;
    s.held = null;
    // A draw moves every piece, the one under the finger too: a drag under way lets go rather than swap a piece it did not pick up.
    if (s.drag) s.drag.dead = true;
    ctx.mark("carried", null);
    ctx.mark("held", null);
    if (grade === "clear") s.run = event.fields.run as number;
    else if (grade !== "dump") s.run = 0;
    playback.changes();
    const outlet = Array.from({ length: field.width }, (_, x) => ({ x, y: field.height - 1 }));
    if (grade !== "plain") playback.mark({ shape: "wash", places: outlet, tone: grade === "clear" || grade === "smooth" ? "amber" : grade === "foul" ? "danger" : "dim", alpha: 0.2 });
    if (grade === "clear") playback.callout("callout.clear", 1 + s.run);
    else if (grade === "foul" || grade === "spill" || grade === "dump") playback.callout(`callout.${grade}`, 1);
    return true;
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const field = ctx.scene.field;
    if (!field) return false;
    const hold = (at: Cell | null): void => {
      s.held = at;
      ctx.mark("held", at ? { shape: "ring", places: [at], tone: "amber" } : null);
    };
    /** Swaps two pieces that touch across two rows. */
    const swap = (a: Cell, b: Cell): boolean => {
      const move = swapOf(field, a, b);
      if (!move) return false;
      hold(null);
      moves.make(move);
      return true;
    };
    /** A press that has begun carrying its piece, or a fresh drag from where this press began. */
    const dragging = (from: Cell): Drag => {
      if (!s.drag || !same(s.drag.from, from) || s.drag.done) {
        hold(null);
        s.drag = { from, carried: from, path: [], waiting: false, since: null, done: false, dead: false };
        ctx.mark("carried", { shape: "ring", places: [from], tone: "amber" });
      }
      return s.drag;
    };
    switch (g.gesture) {
      case "point":
        if (g.by === "keys") ctx.mark("cursor", { shape: "ring", places: [g.at], tone: "cream" });
        return true;
      case "cross": {
        // The press has come onto another piece: the carried piece goes to it, a swap at a time, as the rules allow.
        const d = dragging(g.from);
        if (!d.dead) d.path.push(g.at);
        return true;
      }
      case "drag": {
        // Let go: the carried piece goes on to where the press ended, and the drag is done once it is there.
        const d = dragging(g.from);
        if (!d.dead && !same(d.path.at(-1) ?? d.carried, g.to)) d.path.push(g.to);
        d.done = true;
        if (d.dead) s.drag = null;
        ctx.mark("carried", null);
        return true;
      }
      case "tap":
        // A press that went out and came back to where it began is a drag let go, not a tap.
        if (g.by !== "keys" && s.drag && same(s.drag.from, g.at) && !s.drag.done) {
          if (!s.drag.dead && !same(s.drag.path.at(-1) ?? s.drag.carried, g.at)) s.drag.path.push(g.at);
          s.drag.done = true;
          if (s.drag.dead) s.drag = null;
          ctx.mark("carried", null);
          return true;
        }
        // By the keys a piece trades with the one down and to its left, and with Shift the one down and to its right.
        if (g.by === "keys") moves.make({ move: "swap", at: g.at, dir: 0 });
        else if (!(s.held && !same(s.held, g.at) && swap(s.held, g.at))) hold(same(s.held, g.at) ? null : g.at);
        return true;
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
        // A press is followed by its crosses, so it may go up or down a diagonal. The down arrow past the tower's bottom draws the outlet now.
        if (g.by !== "keys") return false;
        if (g.direction === "down") moves.make({ move: "draw" });
        return true;
      case "cancel":
        hold(null);
        s.drag = null;
        ctx.mark("carried", null);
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
    carry(s, field, moves, time, ctx);
    if (ctx.hinted) ctx.mark("hint", { shape: "ring", places: ctx.hinted, tone: "cream", alpha: 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

type Field = NonNullable<Ctx<Tower>["scene"]["field"]>;
/** Where a cell's centre stands on the sheet, its rows shifted and its columns dropped as the field has them. */
const centreOf = (field: Field, c: Cell): { x: number; y: number } => ({ x: c.x + (field.shift?.(c.y) ?? 0), y: c.y + (field.drop?.(c.x) ?? 0) });
/** The swap of two pieces that touch across two rows, or null when they do not. The move is the upper one's, to the left or the right. */
function swapOf(field: Field, a: Cell, b: Cell): SwapMove | null {
  const [upper, lower] = a.y < b.y ? [a, b] : [b, a];
  const [u, l] = [centreOf(field, upper), centreOf(field, lower)];
  if (lower.y - upper.y !== 1 || Math.abs(l.x - u.x) !== 0.5) return null;
  return { move: "swap", at: upper, dir: l.x > u.x ? 1 : 0 };
}
/** The piece touching `from` in the row above or below, and on the side, toward `to`: the next step on the way there. */
function toward(field: Field, from: Cell, to: Cell): Cell | null {
  const y = from.y + Math.sign(to.y - from.y);
  if (y === from.y || y < 0 || y >= field.height) return null;
  const [f, t] = [centreOf(field, from), centreOf(field, to)];
  const x = f.x + (t.x >= f.x ? 0.5 : -0.5) - (field.shift?.(y) ?? 0);
  return Number.isInteger(x) && x >= 0 && x < field.width ? { x, y } : null;
}

/**
 * Takes a drag's piece one step on toward where the press is, once the swap before has come back. A step the rules
 * would refuse stops the piece where it stands until the press moves to another piece.
 */
function carry(s: Tower, field: Field | null, moves: Moves, time: number, ctx: Ctx<Tower>): void {
  const d = s.drag;
  if (!d || !field) return;
  if (d.waiting && d.since !== null && time - d.since > WAIT_MS) d.waiting = false;
  while (d.path.length > 0 && same(d.path[0]!, d.carried)) d.path.shift();
  const want = d.path[0];
  if (!d.dead && !d.waiting && want) {
    const next = swapOf(field, d.carried, want) ? want : toward(field, d.carried, want);
    const move = next ? swapOf(field, d.carried, next) : null;
    if (next && move && moves.preview(move)) {
      moves.make(move);
      d.carried = next;
      d.waiting = true;
      d.since = time;
    } else d.path = [];
  }
  if (d.done && (d.dead || d.path.length === 0) && !d.waiting) s.drag = null;
  if (d.done || d.dead) ctx.mark("carried", null);
}

/** Every pair the rules would swap: each cell with the one down and to its left and the one down and to its right. */
function linked(moves: Moves, width: number, height: number): [Cell, Cell][] {
  const out: [Cell, Cell][] = [];
  for (let y = 0; y < height - 1; y++)
    for (let x = 0; x < width; x++)
      for (const dir of [0, 1]) {
        const other = moves.preview({ move: "swap", at: { x, y }, dir })?.find((e) => e.event === "swap")?.fields.other as Cell | undefined;
        if (other) out.push([{ x, y }, other]);
      }
  return out;
}

export default board(document, [tower]);
