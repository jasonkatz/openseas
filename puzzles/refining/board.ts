// Refining's board: one part of its own, the tower. The tower is a honeycomb: every other column stands half a cell
// low, so the field's columns are dropped and the SDK draws the fractions, the marks and the touches by that. It
// drains sideways, as the original's does: the outlet is the rightmost column, and the strip under the tower holds the
// tank and the lamp. A column keeps its height as it moves right, so which columns stand low turns over with every
// draw, and the board counts the draws it plays. A line joins every pair that may swap, and the outlet's frame and
// the lamp say how its column would go and what it would pay: all three are the rules' to say, so the board asks
// them. A drag carries its piece: each time it comes over a piece it may trade with, the two swap and the drag goes
// on from there, so one drag takes a piece several steps, and the places a picked piece may go are lit while it is
// held. A tap on one piece and then the other swaps them too. A tap on the lamp draws the outlet now. By the keys
// Enter trades a piece with the one up and to its right, and Shift with Enter the one down and to its right; the
// right arrow past the tower's edge draws the outlet.
// Every drawing and every length is in skin.json, and every word is in words.json.
import { board, part, type Cell, type Ctx, type Frame, type Moves, type Pen } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

const GRADES = ["clear", "smooth", "plain", "foul", "dump", "spill"] as const;
type Grade = (typeof GRADES)[number];
const LAMP = "lamp";
/** How tall the strip under the tower is, in cells. */
const STRIP = 1.1;
/** The tone a grade is shown in. Each is told apart by its sign as well: see `sign`. */
const TONE: Record<Grade, string> = { clear: "amber", smooth: "cream", plain: "dim", foul: "danger", dump: "dim", spill: "danger" };
interface Tower {
  /** The columns drawn this round: which columns stand low turns on it. */
  draws: number;
  /** The clear columns in a run. */
  run: number;
  /** The columns in the tank, each by its grade, and the clear ones drawn since the tank was filled clear. */
  tank: Grade[];
  extra: number;
  /** The round's tank is closed: the clock under the outlet has stopped. */
  full: boolean;
  /** The piece held for a swap. */
  held: Cell | null;
  /** The drag under way, if any. */
  drag: Drag | null;
  /** Every pair that may swap, how the outlet would go if drawn now and what it would pay, and whether all must be asked for again. */
  links: [Cell, Cell][];
  outlet: { grade: Grade; points: number } | null;
  stale: boolean;
  /** When the count to the next draw began, in the frame's time. Null until a frame has seen it. */
  since: number | null;
  /** The beat: one amber pulse of the board, stronger the longer the run. Its start is null until a frame has seen it. */
  beat: { since: number | null; strength: number } | null;
  /** When the tank's last row went in, for the swell of its place. */
  filled: number | null;
  /** A piece that could not go where it was taken: it leans that way and comes back. */
  bump: { id: number; dx: number; dy: number; since: number } | null;
  /** The piece drawn lifted, by its id. */
  lifted: number | null;
  /** The frame's time, as the board last saw it at rest. */
  time: number;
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
/** How far the clock has come round to the next draw, from 0 to 1, by the frame's time. A closed tank has no clock. */
function through(s: Tower, ctx: Ctx<Tower>, time: number): number {
  s.since ??= time;
  const pulse = Number(ctx.settings.pulseTicks ?? 0) * ctx.length("tick");
  return s.full || pulse <= 0 ? 0 : Math.min(1, (time - s.since) / pulse);
}
/** The piece a player has in hand: the one a drag carries, or the one a tap picked. */
const inHand = (s: Tower): Cell | null => (s.drag && !s.drag.done && !s.drag.dead ? s.drag.carried : s.held);

const tower = part<Tower>({
  name: "tower",
  state: () => ({ draws: 0, run: 0, tank: [], extra: 0, full: false, held: null, drag: null, links: [], outlet: null, stale: true, since: null, beat: null, filled: null, bump: null, lifted: null, time: 0 }),
  arrange(sheet, ctx) {
    const drop = (column: number): number => (((column + ctx.state.draws) & 1) === 1 ? 0.5 : 0);
    const field = sheet.field({ y: 0, terrain: false, drop });
    const [wide, rows] = [field.width, field.height];
    // Half a cell taller than the tower, for the columns that stand low.
    const tall = rows + 0.5;
    sheet.size(wide, tall + STRIP);
    // The lamp stands under the outlet's column.
    sheet.zone(LAMP, { x: wide - 1, y: tall + (STRIP - 1) / 2, spots: 1 });
    // What the outlet would pay if drawn now, beside the lamp, and the clear run, beside the tank.
    sheet.readout("worth", { x: wide - 1.6, y: tall + STRIP / 2, size: 0.32, face: "mono" });
    sheet.readout("run", { x: wide - 2.5, y: tall + STRIP / 2, size: 0.32, tone: "amber", face: "mono" });

    // The strip under the tower: a place for each column the tank holds, signed by how it went, and the outlet's lamp.
    sheet.canvas("strip", {
      x: 0,
      y: tall,
      width: wide,
      height: STRIP,
      paint(pen, frame) {
        const s = ctx.state;
        const most = Number(ctx.settings.tankHolds ?? 0);
        const step = Math.min(0.5, (wide - 3.4) / Math.max(1, most));
        const mid = STRIP / 2;
        pen.lineJoin = pen.lineCap = "round";
        for (let i = 0; i < most; i++) {
          const grade = s.tank[i];
          const x = 0.36 + i * step;
          // The last column in swells as it lands.
          const fresh = grade && i === s.tank.length - 1 && s.filled !== null ? Math.max(0, 1 - (frame.time - s.filled) / ctx.length("pulse")) : 0;
          sign(pen, frame, grade ?? null, x, mid, step * 0.36 * (1 + 0.5 * fresh));
        }

        // The lamp: a ring that fills as the clock comes round to the next draw, round a sign of how the outlet would go.
        const round = through(s, ctx, frame.time);
        const [x, y] = [wide - 0.5, mid];
        const grade = s.outlet?.grade ?? null;
        const rises = grade !== "dump" && grade !== "spill";
        const tone = grade ? TONE[grade] : "cream";
        pen.strokeStyle = frame.tone("line");
        pen.lineWidth = 0.07;
        pen.beginPath();
        pen.arc(x, y, 0.36, 0, Math.PI * 2);
        pen.stroke();
        pen.strokeStyle = frame.tone(tone);
        pen.beginPath();
        pen.arc(x, y, 0.36, -Math.PI / 2, -Math.PI / 2 + round * Math.PI * 2);
        pen.stroke();
        // A column that rises is an arrow up, one that sinks an arrow down. A clear one is filled, a foul one struck.
        const tip = rises ? -1 : 1;
        pen.fillStyle = frame.tone(tone);
        pen.beginPath();
        pen.moveTo(x, y + tip * 0.18);
        pen.lineTo(x + 0.17, y - tip * 0.1);
        pen.lineTo(x - 0.17, y - tip * 0.1);
        pen.closePath();
        if (grade === "clear") pen.fill();
        else pen.stroke();
        if (grade === "foul" || grade === "spill") {
          pen.beginPath();
          pen.moveTo(x - 0.2, y + 0.2);
          pen.lineTo(x + 0.2, y - 0.2);
          pen.stroke();
        }
      },
    });

    // Under the fractions: the beat, the outlet's column, a line for each pair that may swap, and the places a piece in hand may go.
    sheet.canvas("links", {
      under: true,
      x: 0,
      y: 0,
      width: wide,
      height: tall,
      paint(pen, frame) {
        const s = ctx.state;
        const at = (c: Cell): [number, number] => [c.x + 0.5, c.y + 0.5 + drop(c.x)];
        // The beat: one amber pulse of the whole board, and nothing else moves for it.
        if (s.beat) {
          s.beat.since ??= frame.time;
          const t = (frame.time - s.beat.since) / ctx.length("pulse");
          if (t >= 1) s.beat = null;
          else {
            pen.globalAlpha = 0.3 * s.beat.strength * (1 - t) ** 2;
            pen.fillStyle = frame.tone("amber");
            pen.fillRect(0, 0, wide, tall);
            pen.globalAlpha = 1;
          }
        }
        // The outlet: the rightmost column, in a frame that wears how the column would go, over a wash of the same.
        const grade = s.outlet?.grade ?? null;
        const tone = grade ? TONE[grade] : "line";
        const [ox, oy] = [wide - 1 + 0.04, drop(wide - 1) + 0.04];
        pen.beginPath();
        pen.roundRect(ox, oy, 0.92, rows - 0.08, 0.2);
        if (grade === "clear" || grade === "smooth" || grade === "foul") {
          pen.globalAlpha = grade === "clear" ? 0.16 : 0.08;
          pen.fillStyle = frame.tone(tone);
          pen.fill();
          pen.globalAlpha = 1;
        }
        pen.strokeStyle = frame.tone(grade === "clear" || grade === "smooth" || grade === "foul" ? tone : "line");
        pen.lineWidth = grade === "clear" ? 0.06 : 0.04;
        pen.stroke();
        // The clock, up the frame's outer side: it fills as the draw comes, and throbs over its last fifth.
        const round = through(s, ctx, frame.time);
        if (round > 0) {
          pen.strokeStyle = frame.tone(grade ? TONE[grade] : "cream");
          pen.globalAlpha = round > 0.8 ? 0.65 + 0.35 * Math.sin(frame.time * 0.02) : 0.8;
          pen.lineWidth = 0.07;
          pen.lineCap = "round";
          pen.beginPath();
          pen.moveTo(ox + 0.92, oy + rows - 0.28);
          pen.lineTo(ox + 0.92, oy + rows - 0.28 - (rows - 0.48) * round);
          pen.stroke();
          pen.globalAlpha = 1;
        }
        // The links: a line for each pair that may swap.
        pen.strokeStyle = frame.tone("line");
        pen.lineWidth = 0.09;
        pen.lineCap = "round";
        pen.beginPath();
        for (const [a, b] of s.links) {
          pen.moveTo(...at(a));
          pen.lineTo(...at(b));
        }
        pen.stroke();
        // A piece in hand: its links in amber, and a disc under each piece it may trade with.
        const hand = inHand(s);
        if (!hand) return;
        const reach = s.links.flatMap(([a, b]) => (same(hand, a) ? [b] : same(hand, b) ? [a] : []));
        pen.strokeStyle = pen.fillStyle = frame.tone("amber");
        pen.lineWidth = 0.11;
        pen.beginPath();
        for (const to of reach) {
          pen.moveTo(...at(hand));
          pen.lineTo(...at(to));
        }
        pen.stroke();
        pen.globalAlpha = 0.24 + 0.08 * Math.sin(frame.time * 0.008);
        for (const to of reach) {
          pen.beginPath();
          pen.arc(...at(to), 0.47, 0, Math.PI * 2);
          pen.fill();
        }
        pen.globalAlpha = 1;
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    const field = ctx.scene.field;
    s.stale = true;
    if (event.event === "deal") {
      s.draws = s.run = s.extra = 0;
      s.tank = [];
      s.full = false;
      s.held = s.drag = s.beat = s.bump = null;
      s.since = s.filled = s.lifted = null;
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
      if (!field) return;
      // The two slide past each other, quick and eased, each to wherever it stands when the frame comes: a swap made
      // on top of this one takes its pieces on from where they are.
      const pair = [event.fields.at as Cell, event.fields.other as Cell].flatMap((c) => {
        const p = ctx.at(c);
        return p ? [{ p, x: p.x, y: p.y }] : [];
      });
      playback.changes({ travel: 0 });
      playback.tween(ctx.length("swap"), (t) => {
        for (const { p, x, y } of pair) {
          if (!p.at || p.leaving) continue;
          const to = centreOn(field, p.at);
          p.x = x + (to.x - x) * t;
          p.y = y + (to.y - y) * t;
        }
      });
      return true;
    }
    if (event.event === "smoke") {
      playback.changes();
      playback.mark({ shape: "ring", places: [event.fields.at as Cell], tone: "danger" });
      playback.callout("callout.smoke", 1);
      return true;
    }
    const grade = GRADES.find((g) => g === event.event);
    if (!grade || !field) return;
    const rises = grade !== "dump" && grade !== "spill";
    // The column that left, and every piece that moves right, each from where it is drawn now.
    const gone = ctx.scene.pieces.filter((p) => p.leaving && p.alpha >= 1).map((p) => ({ p, y: p.y }));
    const moved = ctx.scene.pieces.filter((p) => !p.leaving && p.at).map((p) => ({ p, x: p.x, y: p.y }));
    // The columns turn over before the changes are asked for, so every piece keeps its height as it moves right.
    s.draws++;
    s.since = null;
    s.held = null;
    // Every pair has moved: the links are asked for again once the tower stands, and none is drawn meanwhile.
    s.links = [];
    // A draw moves every piece, the one under the finger too: a drag under way lets go rather than swap a piece it did not pick up.
    if (s.drag) s.drag.dead = true;
    ctx.mark("carried", null);
    ctx.mark("held", null);
    const most = Number(ctx.settings.tankHolds ?? 0);
    const over = event.fields.over === true;
    const was = s.tank.length;
    if (grade === "clear") s.run = event.fields.run as number;
    else if (rises) s.run = 0;
    if (rises && s.tank.length < most) {
      s.tank.push(grade);
      s.filled = null;
    } else if (rises && over && grade === "clear") s.extra++;
    // The tank closes on its last column, or, once it was filled clear, on the first draw that is not a clear one.
    s.full = over ? was >= most && grade !== "clear" : s.tank.length >= most;
    // The column leaves and the tower moves right in one length of the skin's, eased: the pieces are moved by hand, each
    // to wherever its piece stands when the frame comes, so a swap made meanwhile is never undone by it.
    const ms = ctx.length("draw");
    playback.changes({ travel: 0, arrive: ms, leave: ms });
    playback.tween(ms, (t) => {
      for (const { p, x, y } of moved) {
        if (!p.at || p.leaving) continue;
        const to = centreOn(field, p.at);
        p.x = x + (to.x - x) * t;
        p.y = y + (to.y - y) * t;
      }
      // A column that rises lifts as it fades, and one that sinks drops.
      for (const { p, y } of gone) {
        p.y = y + (rises ? -0.7 : 0.7) * t;
        p.scale = rises ? 1 + 0.12 * t : 1 - 0.2 * t;
      }
    });
    const outlet = Array.from({ length: field.height }, (_, y) => ({ x: field.width - 1, y }));
    if (grade !== "plain") playback.mark({ shape: "wash", places: outlet, tone: TONE[grade], alpha: grade === "clear" ? 0.3 : 0.2 });
    // The beat is kept for a clear run of three or more.
    if (grade === "clear" && s.run >= 3) s.beat = { since: null, strength: Math.min(1, s.run / Math.max(3, Number(ctx.settings.runCap ?? 3))) };
    if (over && was < most) playback.callout("callout.over", 20);
    else if (s.full) playback.callout("callout.full", 20);
    else if (grade === "clear") playback.callout("callout.clear", 1 + s.run);
    else if (grade !== "plain") playback.callout(`callout.${grade}`, 1);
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
    /** Swaps two pieces that touch across two columns. A pair that may not trade leans together and comes back. */
    const swap = (a: Cell, b: Cell): boolean => {
      const move = swapOf(field, a, b);
      if (!move) return false;
      if (!moves.preview(move)) {
        lean(s, ctx, field, a, b);
        return false;
      }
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
        // By the keys a piece trades with the one up and to its right, and with Shift the one down and to its right.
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
        // A press is followed by its crosses, so it may go up or down a diagonal. The right arrow past the tower's edge draws the outlet now.
        if (g.by !== "keys") return false;
        if (g.direction === "right") moves.make({ move: "draw" });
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
    s.time = time;
    if (s.stale && field) {
      // Which pairs may swap, and how the outlet would go and what it would pay, are the rules' to say: each is asked.
      s.stale = false;
      s.links = linked(moves, field.width, field.height);
      const drawn = moves.preview({ move: "draw" })?.find((e) => GRADES.some((g) => g === e.event));
      s.outlet = drawn ? { grade: drawn.event as Grade, points: drawn.points ?? 0 } : null;
    }
    carry(s, field, moves, time, ctx);
    s.filled ??= time;
    // What the outlet would pay, and the run, written in the strip.
    const { worth, run } = ctx.scene.readouts;
    if (worth) {
      const points = s.full || !s.outlet ? null : s.outlet.points;
      worth.text = points === null || (points === 0 && !rising(s.outlet!.grade)) ? "" : `${points > 0 ? "+" : points < 0 ? "\u2212" : ""}${Math.abs(points)}`;
      worth.tone = points !== null && points < 0 ? "danger" : s.outlet?.grade === "clear" ? "amber" : "cream";
    }
    if (run) run.text = s.extra > 0 ? `+${s.extra}` : s.run >= 2 ? `\u00d7${s.run}` : "";
    if (!field) return;
    // The piece in hand is drawn lifted, and one that could not go leans and comes back.
    const hand = inHand(s);
    const up = hand ? ctx.at(hand) : null;
    if (s.lifted !== null && s.lifted !== up?.id) {
      const was = ctx.scene.pieces.find((p) => p.id === s.lifted);
      if (was && !was.leaving) was.scale = 1;
    }
    s.lifted = up?.id ?? null;
    if (up) up.scale = 1.16;
    if (s.bump) {
      const p = ctx.scene.pieces.find((q) => q.id === s.bump!.id);
      const t = (time - s.bump.since) / Math.max(1, ctx.length("bump"));
      if (!p || !p.at || p.leaving || t >= 1) {
        if (p?.at && !p.leaving) Object.assign(p, centreOn(field, p.at));
        s.bump = null;
      } else {
        const c = centreOn(field, p.at);
        const lean = Math.sin(Math.PI * t) * 0.16;
        p.x = c.x + s.bump.dx * lean;
        p.y = c.y + s.bump.dy * lean;
      }
    }
    if (ctx.hinted) ctx.mark("hint", { shape: "ring", places: ctx.hinted, tone: "cream", alpha: 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

const rising = (grade: Grade): boolean => grade !== "dump" && grade !== "spill";

/**
 * The sign of a column in the tank, each told from the others by its shape: a clear one a filled triangle,
 * a smooth one a ring, a plain one a bar, a foul one a cross. A place still empty is a dot.
 */
function sign(pen: Pen, frame: Frame, grade: Grade | null, x: number, y: number, r: number): void {
  pen.lineWidth = r * 0.42;
  pen.fillStyle = pen.strokeStyle = frame.tone(grade ? TONE[grade] : "line");
  pen.beginPath();
  if (grade === null) {
    pen.arc(x, y, r * 0.3, 0, Math.PI * 2);
    pen.fill();
  } else if (grade === "clear") {
    pen.moveTo(x, y - r * 1.15);
    pen.lineTo(x + r, y + r * 0.85);
    pen.lineTo(x - r, y + r * 0.85);
    pen.closePath();
    pen.fill();
  } else if (grade === "smooth") {
    pen.arc(x, y, r * 0.8, 0, Math.PI * 2);
    pen.stroke();
  } else if (grade === "plain") {
    pen.moveTo(x - r * 0.8, y);
    pen.lineTo(x + r * 0.8, y);
    pen.stroke();
  } else {
    pen.moveTo(x - r * 0.75, y - r * 0.75);
    pen.lineTo(x + r * 0.75, y + r * 0.75);
    pen.moveTo(x + r * 0.75, y - r * 0.75);
    pen.lineTo(x - r * 0.75, y + r * 0.75);
    pen.stroke();
  }
}

type Field = NonNullable<Ctx<Tower>["scene"]["field"]>;
/** Where a piece on a cell is drawn: the middle of the cell, on the sheet. */
const centreOn = (field: Field, c: Cell): { x: number; y: number } => ({ x: field.x + c.x + 0.5 + (field.shift?.(c.y) ?? 0), y: field.y + c.y + 0.5 + (field.drop?.(c.x) ?? 0) });
/** A piece that could not trade with another leans toward it and comes back. */
function lean(s: Tower, ctx: Ctx<Tower>, field: Field, from: Cell, to: Cell): void {
  const p = ctx.at(from);
  if (!p || s.bump) return;
  const [a, b] = [centreOn(field, from), centreOn(field, to)];
  const far = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  s.bump = { id: p.id, dx: (b.x - a.x) / far, dy: (b.y - a.y) / far, since: s.time };
}
/** Where a cell's centre stands on the sheet, its rows shifted and its columns dropped as the field has them. */
const centreOf = (field: Field, c: Cell): { x: number; y: number } => ({ x: c.x + (field.shift?.(c.y) ?? 0), y: c.y + (field.drop?.(c.x) ?? 0) });
/** The swap of two pieces that touch across two columns, or null when they do not. The move is the left one's, up or down. */
function swapOf(field: Field, a: Cell, b: Cell): SwapMove | null {
  const [left, right] = a.x < b.x ? [a, b] : [b, a];
  const [l, r] = [centreOf(field, left), centreOf(field, right)];
  if (right.x - left.x !== 1 || Math.abs(r.y - l.y) !== 0.5) return null;
  return { move: "swap", at: left, dir: r.y > l.y ? 1 : 0 };
}
/** The piece touching `from` in the column to its left or right, and above or below, toward `to`: the next step on the way there. */
function toward(field: Field, from: Cell, to: Cell): Cell | null {
  const x = from.x + Math.sign(to.x - from.x);
  if (x === from.x || x < 0 || x >= field.width) return null;
  const [f, t] = [centreOf(field, from), centreOf(field, to)];
  const y = f.y + (t.y >= f.y ? 0.5 : -0.5) - (field.drop?.(x) ?? 0);
  return Number.isInteger(y) && y >= 0 && y < field.height ? { x, y } : null;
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
    } else {
      // The piece cannot go that way: it leans toward where it was taken, and stays.
      if (next) lean(s, ctx, field, d.carried, next);
      d.path = [];
    }
  }
  if (d.done && (d.dead || d.path.length === 0) && !d.waiting) s.drag = null;
  if (d.done || d.dead) ctx.mark("carried", null);
}

/** Every pair the rules would swap: each cell with the one up and to its right and the one down and to its right. */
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
