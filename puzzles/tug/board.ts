// Tug's board: the stock grid and one part of its own, the bay. The pods, the blocks and the lit clamp are drawn by
// the SDK from skin.json: each pod a container of its own outline, and the clamp a socket for the pod it asks for. A
// swipe on a pod flicks it. A tap picks a pod and rings where each of its four flicks would carry it, which is the
// rules' to say, so the board asks them; a tap on one of those cells flicks it there. A strip over the bay holds a
// pip for each flick of the clamp's par, filled as they are spent, and the arrow that skips the clamp. Every word is
// in words.json.
import { board, grid, part, type Cell, type Direction, type Moves } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

const SKIP = "skip";
/** A flick's direction as the rules number it: up, right, down, left. */
const WAYS: readonly Direction[] = ["up", "right", "down", "left"];
interface Bay {
  /** The lit clamp's par, and the flicks made since it lit. */
  par: number;
  flicks: number;
  /** The cell of the pod in hand, and where each of its flicks would carry it. */
  picked: Cell | null;
  ends: (Cell | null)[];
  /** Clean deliveries in a row. */
  streak: number;
}
const same = (a: Cell | null, b: Cell): boolean => a !== null && a.x === b.x && a.y === b.y;

const bay = part<Bay>({
  name: "bay",
  state: () => ({ par: 0, flicks: 0, picked: null, ends: [], streak: 0 }),
  arrange(sheet, ctx) {
    const field = sheet.field({ y: 1 });
    const width = field.width;
    sheet.size(width, field.height + 1);
    sheet.zone(SKIP, { x: width - 1, y: 0, spots: 1 });
    ctx.mark("cursor", { shape: "ring", places: [{ x: 0, y: 0 }], tone: "cream" });

    // The strip: a pip for each flick of the par, filled as it is spent, a struck one for each over it, and the skip.
    sheet.canvas("strip", {
      x: 0,
      y: 0,
      width,
      height: 1,
      paint(pen, frame) {
        const s = ctx.state;
        pen.lineWidth = 0.05;
        pen.lineJoin = pen.lineCap = "round";
        for (let i = 0; i < Math.max(s.par, s.flicks); i++) {
          const x = 0.4 + i * 0.36;
          if (x > width - 1.4) break;
          pen.beginPath();
          pen.arc(x, 0.5, 0.12, 0, Math.PI * 2);
          if (i >= s.par) {
            pen.strokeStyle = frame.tone("danger");
            pen.stroke();
            pen.beginPath();
            pen.moveTo(x - 0.12, 0.62);
            pen.lineTo(x + 0.12, 0.38);
            pen.stroke();
          } else if (i < s.flicks) {
            pen.fillStyle = frame.tone("cream");
            pen.fill();
          } else {
            pen.strokeStyle = frame.tone("cream");
            pen.stroke();
          }
        }
        // The skip: two chevrons, on to the next clamp.
        const x = width - 0.5;
        pen.strokeStyle = frame.tone("cream");
        pen.lineWidth = 0.06;
        pen.beginPath();
        for (const dx of [-0.16, 0.06]) {
          pen.moveTo(x + dx, 0.32);
          pen.lineTo(x + dx + 0.16, 0.5);
          pen.lineTo(x + dx, 0.68);
        }
        pen.stroke();
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    const letGo = (): void => {
      s.picked = null;
      s.ends = [];
      ctx.mark("picked", null);
      ctx.mark("ends", null);
    };
    switch (event.event) {
      case "bay":
        s.par = s.flicks = s.streak = 0;
        letGo();
        playback.changes();
        return true;
      case "clamp":
        s.par = event.fields.par as number;
        s.flicks = 0;
        playback.changes();
        playback.mark({ shape: "ring", places: [event.fields.at as Cell], tone: "cream" });
        return true;
      case "slide":
        s.flicks++;
        letGo();
        // A pod slides at one speed, however far it goes.
        playback.changes({ travel: (cells) => cells * ctx.length("cell"), ease: "in-out" });
        return true;
      case "clean":
        s.streak++;
        playback.mark({ shape: "ring", places: [event.fields.at as Cell], tone: "amber" });
        playback.callout("callout.clean", 1 + s.streak);
        return true;
      case "late":
        s.streak = 0;
        playback.mark({ shape: "ring", places: [event.fields.at as Cell], tone: "cream" });
        if (event.fields.slow === true) playback.callout("callout.slow", 1);
        return true;
      case "skip":
        s.streak = 0;
        letGo();
        return true;
      default:
        return;
    }
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const podAt = (at: Cell): number | null => {
      const p = ctx.at(at);
      return p?.piece === "pod" && p.kind !== undefined ? p.kind - 1 : null;
    };
    const pick = (at: Cell | null): void => {
      s.picked = at;
      // Where a flick carries a pod is the rules' to say: each way is asked.
      s.ends = at ? ends(moves, podAt(at)!) : [];
      ctx.mark("picked", at ? { shape: "ring", places: [at], tone: "amber" } : null);
      const shown = s.ends.flatMap((c) => (c ? [c] : []));
      ctx.mark("ends", shown.length > 0 ? { shape: "ring", places: shown, tone: "amber", alpha: 0.6, dash: true } : null);
    };
    const flick = (from: Cell, way: Direction): void => {
      const pod = podAt(from);
      if (pod === null) return;
      pick(null);
      moves.make({ move: "flick", pod, dir: WAYS.indexOf(way) });
    };
    const toward = (a: Cell, b: Cell): Direction | null => (a.y === b.y && a.x !== b.x ? (b.x > a.x ? "right" : "left") : a.x === b.x && a.y !== b.y ? (b.y > a.y ? "down" : "up") : null);
    switch (g.gesture) {
      case "point":
        if (g.by !== "keys") return true;
        // By the keys, with a pod in hand an arrow flicks it. With none, it moves the cursor.
        if (s.picked && !same(s.picked, g.at)) {
          const way = toward(s.picked, g.at);
          if (way) flick(s.picked, way);
          return true;
        }
        ctx.mark("cursor", { shape: "ring", places: [g.at], tone: "cream" });
        return true;
      case "tap": {
        // A tap on a cell in the picked pod's row or column flicks it that way. A tap on a pod picks it.
        const way = s.picked && !same(s.picked, g.at) && podAt(g.at) === null ? toward(s.picked, g.at) : null;
        if (s.picked && way) flick(s.picked, way);
        else pick(podAt(g.at) === null || same(s.picked, g.at) ? null : g.at);
        return true;
      }
      case "swipe":
        // By pointer a swipe on a pod flicks it as soon as it has a way. By the keys the cursor is at an edge, and a pod in hand is flicked at it.
        if (g.by === "keys") {
          if (s.picked) flick(s.picked, g.direction);
          return true;
        }
        if (podAt(g.from) === null) return false;
        flick(g.from, g.direction);
        return true;
      case "drag": {
        const way = toward(g.from, g.to);
        if (way) flick(g.from, way);
        return true;
      }
      case "pick":
        if (g.zone !== SKIP) return false;
        pick(null);
        moves.make({ move: "skip" });
        return true;
      case "hold":
        // By the keys, Shift with Enter skips the clamp. A press that rests on a pod is still a tap.
        if (g.by !== "keys") return false;
        pick(null);
        moves.make({ move: "skip" });
        return true;
      case "cancel":
        pick(null);
        return true;
      default:
        return true;
    }
  },

  rest(time, ctx) {
    if (ctx.hinted) ctx.mark("hint", { shape: "ring", places: ctx.hinted, tone: "cream", alpha: 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

/** Where each of a pod's four flicks would carry it, by the rules: null where it cannot go. */
function ends(moves: Moves, pod: number): (Cell | null)[] {
  return WAYS.map((_, dir) => (moves.preview({ move: "flick", pod, dir })?.find((e) => e.event === "slide")?.fields.to as Cell | undefined) ?? null);
}

export default board(document, [grid(), bay]);
