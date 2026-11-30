// Salvage's board: the stock grid and one part of its own, the tether. The debris, the crates and the rubble are drawn
// by the SDK from skin.json, each kind a shape of its own, and a volatile under a pip for each haul it has left. A
// line is drawn by a press that crosses from piece to piece and hauled when it is let go, or tapped a piece at a time
// and hauled by a tap on its last. Back over the piece before, the line gives its last piece up. Onto its first piece
// it closes, where the rules would have it: that is theirs to say, so the board asks them. A strip over the field
// holds a pip for each step of the streak and the kind the order names. Every word is in words.json.
import { board, grid, part, type Cell, type Moves } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

interface Tether {
  /** The line as it is drawn, whether it has closed, and whether a press is drawing it. */
  path: Cell[];
  closed: boolean;
  drawn: boolean;
  /** Long lines in a row, and the kind the order names: nothing while no order is posted. */
  streak: number;
  posted: number;
}
const same = (a: Cell | undefined, b: Cell): boolean => a !== undefined && a.x === b.x && a.y === b.y;
const touches = (a: Cell, b: Cell): boolean => !same(a, b) && Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1;

const tether = part<Tether>({
  name: "tether",
  state: () => ({ path: [], closed: false, drawn: false, streak: 0, posted: 0 }),
  arrange(sheet, ctx) {
    const field = sheet.field({ y: 1 });
    const width = field.width;
    sheet.size(width, field.height + 1);
    ctx.mark("cursor", { shape: "ring", places: [{ x: 0, y: 0 }], tone: "cream" });

    // The strip: a pip for each step the streak can climb, filled for each it has, and the order's kind by the length it asks.
    sheet.canvas("strip", {
      x: 0,
      y: 0,
      width,
      height: 1,
      paint(pen, frame) {
        const s = ctx.state;
        const table = ctx.settings.streakPercent;
        const steps = Array.isArray(table) ? table.length - 1 : 0;
        pen.lineWidth = 0.05;
        for (let i = 0; i < steps; i++) {
          pen.beginPath();
          pen.arc(0.4 + i * 0.36, 0.5, 0.12, 0, Math.PI * 2);
          if (i < s.streak) {
            pen.fillStyle = frame.tone("amber");
            pen.fill();
          } else {
            pen.strokeStyle = frame.tone("dim");
            pen.stroke();
          }
        }
        if (s.posted === 0) return;
        frame.draw(pen, `kind-${s.posted}`, { x: width - 1.3, y: 0.5, size: 0.66 });
        pen.save();
        pen.scale(0.01, 0.01);
        pen.font = `700 34px ${frame.face("mono")}`;
        pen.textAlign = "center";
        pen.textBaseline = "middle";
        pen.fillStyle = frame.tone("cream");
        pen.fillText(String(ctx.settings.bountyLength ?? ""), (width - 0.5) * 100, 52);
        pen.restore();
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    for (const set of event.sets ?? []) if (set.id === "streak") s.streak = set.value;
    const drop = (): void => {
      s.path = [];
      s.closed = s.drawn = false;
      ctx.mark("path", null);
    };
    switch (event.event) {
      case "fill":
        // A fresh field, with nothing on it before, opens a round.
        if (!event.changes.some((c) => c.change === "leave")) s.streak = s.posted = 0;
        drop();
        return;
      case "clear":
        drop();
        playback.changes();
        if (s.streak >= 2) playback.callout("callout.streak", s.streak);
        return true;
      case "loop":
        drop();
        playback.changes();
        playback.mark({ shape: "line", places: [...(event.fields.path as readonly Cell[]), (event.fields.path as readonly Cell[])[0]!], tone: "amber" });
        playback.callout("callout.loop", 2 + (event.fields.prizes as readonly Cell[]).length * 3);
        return true;
      case "posted":
        s.posted = event.fields.kind as number;
        return true;
      case "bounty":
        playback.callout("callout.bounty", 6);
        return true;
      case "blowup":
        playback.changes();
        playback.mark({ shape: "ring", places: event.fields.ruined as readonly Cell[], tone: "danger" });
        playback.callout("callout.blowup", 6);
        return true;
      default:
        return;
    }
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const show = (): void => {
      ctx.mark("path", s.path.length > 0 ? { shape: "line", places: s.closed ? [...s.path, s.path[0]!] : s.path, tone: "amber" } : null);
      ctx.mark("ends", s.path.length > 0 ? { shape: "ring", places: [s.path.at(-1)!], tone: "amber" } : null);
    };
    const drop = (): void => {
      s.path = [];
      s.closed = s.drawn = false;
      show();
    };
    /** Whether a piece can be on a line: debris, plain or volatile. */
    const debris = (c: Cell): number | null => {
      const p = ctx.at(c);
      return p && (p.piece === "kind" || p.piece === "timed") ? (p.kind ?? null) : null;
    };
    /** Takes the line onto a cell: back a piece, closed onto its first, or on to a touching piece of its kind. Says whether the line changed. */
    const onto = (at: Cell): boolean => {
      const last = s.path.at(-1);
      if (!last) {
        if (debris(at) === null) return false;
        s.path = [at];
      } else if (s.closed) {
        // Off the first piece and back onto the last, a closed line opens again.
        if (!same(last, at)) return false;
        s.closed = false;
      } else if (same(s.path.at(-2), at)) s.path = s.path.slice(0, -1);
      else if (same(s.path[0], at) && s.path.length > 2 && closes(moves, s.path)) s.closed = true;
      else if (!s.path.some((c) => same(c, at)) && touches(last, at) && debris(at) !== null && debris(at) === debris(last)) s.path = [...s.path, at];
      else return false;
      show();
      return true;
    };
    const haul = (): void => {
      const move = { move: "trace", path: s.path, closed: s.closed };
      drop();
      moves.make(move);
    };
    switch (g.gesture) {
      case "point":
        if (g.by === "keys") ctx.mark("cursor", { shape: "ring", places: [g.at], tone: "cream" });
        return true;
      case "cross":
        // A press that crosses onto a piece draws the line, from the piece it began on.
        if (!s.drawn) {
          drop();
          s.drawn = onto(g.from);
        }
        if (s.drawn) onto(g.at);
        return true;
      case "drag":
        if (s.drawn && s.path.length > 1) haul();
        else drop();
        return true;
      case "tap":
        // A line drawn back to where it began is let go there. By taps, a tap on the last piece hauls the line, and a tap elsewhere begins another.
        if (s.drawn) {
          if (s.path.length > 1) haul();
          else drop();
        } else if (s.path.length > 1 && same(s.path.at(-1), g.at) && !s.closed) haul();
        else if (s.closed && same(s.path[0], g.at)) haul();
        else if (!onto(g.at)) {
          drop();
          onto(g.at);
        }
        return true;
      case "hold":
        // By the keys, Shift with Enter adds the piece under the cursor and hauls the line if the rules would take it. A press that rests is still a tap.
        if (g.by !== "keys") return false;
        onto(g.at);
        if (moves.preview({ move: "trace", path: s.path, closed: s.closed })) haul();
        return true;
      case "swipe":
        // A line is read a piece at a time, so a press may go any way. By the keys an arrow past the field's edge does nothing.
        return g.by === "keys";
      case "cancel":
        drop();
        return true;
      default:
        return true;
    }
  },

  rest(time, ctx) {
    if (ctx.hinted) ctx.mark("hint", { shape: "ring", places: ctx.hinted, tone: "cream", alpha: 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

/** Whether the rules would close a line onto its first piece. */
function closes(moves: Moves, path: readonly Cell[]): boolean {
  return moves.preview({ move: "trace", path, closed: true }) !== null;
}

export default board(document, [grid(), tether]);
