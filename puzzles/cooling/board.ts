// Cooling's board: the stock grid and three parts of its own, for what no stock part gives. The heat is drawn as
// a line that eases to where it stands, a swap under it goes slowly, pieces rise as a column gathering speed, lines
// that clear together are called out, and a swap is made a pair at a time, with what it would clear shown first.
// Every length is in skin.json, and every word in words.json.
import { board, grid, part, type Cell } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

/**
 * The heat: a flat tint under a line, in the terrain's own colours, in place of a wash on each hot cell. The line
 * eases to its new row and never holds the board. The tint deepens once the heat is half way up.
 */
const heat = part<{ shown: number; seen: boolean }>({
  name: "heat",
  state: () => ({ shown: 0, seen: false }),
  arrange(sheet, ctx) {
    sheet.field({ terrain: false });
    const look = ctx.skin.terrain?.hot ?? { tint: "danger", edge: "danger" };
    sheet.canvas("heat", {
      under: true,
      paint(pen, frame) {
        // Bare ground, with nothing round it but the board's own edge.
        pen.fillStyle = frame.tone("ground");
        pen.fillRect(0, 0, frame.width, frame.height);
        const rows = ctx.state.shown;
        if (rows <= 0) return;
        pen.globalAlpha = rows >= frame.height / 2 ? 0.34 : 0.2;
        pen.fillStyle = frame.tone(look.tint);
        pen.fillRect(0, frame.height - rows, frame.width, rows);
      },
    });
    sheet.canvas("line", {
      paint(pen, frame) {
        const rows = ctx.state.shown;
        if (rows <= 0) return;
        const thick = 1 / 12;
        pen.fillStyle = frame.tone(look.edge ?? look.tint);
        pen.fillRect(0, frame.height - rows - thick / 2, frame.width, thick);
      },
    });
  },
  play(event, playback, ctx) {
    // The heat reaches the board as terrain: the rows under the line are hot. Whatever event lays it moves the line.
    if (!event.changes.some((c) => c.change === "change" && "terrain" in c)) return;
    const from = ctx.state.shown;
    const to = ctx.scene.ground.filter((row) => row[0]?.terrain === "hot").length;
    playback.changes();
    // A round opens with the heat where it stands. After that the line eases to each new row.
    if (ctx.state.seen) playback.drift(ctx.length("heat"), (t) => (ctx.state.shown = from + (to - from) * t), "out");
    else ctx.state.shown = to;
    ctx.state.seen = true;
    return true;
  },
});

/** How Cooling's own events play: a swap in the heat, the rise, and lines that clear together. */
const motion = part({
  name: "motion",
  play(event, playback, ctx) {
    if (event.event === "swap") {
      const a = event.fields.a as Cell;
      const b = event.fields.b as Cell;
      if (ctx.terrain(a) !== "hot") return;
      // Under the heat line a swap goes slowly, and the board is held until it lands: a cost the puzzle means.
      const slow = ctx.length("slow");
      playback.changes({ travel: slow, ease: "in-out" });
      playback.wait(slow);
      playback.mark({ shape: "span", places: [a, b], tone: "danger", alpha: 0.7 });
      return true;
    }
    if (event.event === "rise") {
      // Pieces rise gathering speed, so one that goes further takes longer, though less than twice as long for twice as far.
      const one = ctx.length("rise");
      playback.changes({ travel: (cells) => one * Math.sqrt(cells), ease: "in" });
      return true;
    }
    if (event.event === "clear") {
      const lines = playback.together.filter((e) => e.event === "clear").length;
      if (lines < 2) return;
      playback.changes();
      playback.callout(lines >= 4 ? "callout.quad" : lines === 3 ? "callout.triple" : "callout.double", lines);
      return true;
    }
    return;
  },
});

/**
 * A swap is made a pair at a time. A mouse over a piece shows the pair it would swap and what that would clear,
 * and a click swaps it. A finger taps a piece and then the one beside it, or drags one sideways. The keys move a
 * cursor, and Enter swaps the piece under it with the one to its right.
 */
const pairs = part<{ picked: Cell | null }>({
  name: "pairs",
  state: () => ({ picked: null }),
  touch(g, moves, ctx) {
    const width = ctx.scene.field?.width ?? 0;
    const state = ctx.state;
    const beside = (a: Cell): Cell => ({ x: a.x + 1, y: a.y });
    /** The pair a place stands for: itself and the piece to its right, or the last two of its row. */
    const pairAt = (at: Cell): Cell => ({ x: Math.min(at.x, width - 2), y: at.y });
    const next = (a: Cell, b: Cell): boolean => a.y === b.y && Math.abs(a.x - b.x) === 1;
    /** Shows a pair, and every piece swapping it would clear. */
    const show = (left: Cell | null, alpha: number): void => {
      ctx.mark("pair", left && alpha > 0 ? { shape: "span", places: [left, beside(left)], tone: "amber", alpha } : null);
      const would = left ? (moves.preview({ move: "swap", a: left, b: beside(left) }) ?? []) : [];
      const cleared = would.flatMap((e) => e.changes.flatMap((c) => (c.change === "leave" ? [c.at] : [])));
      ctx.mark("preview", cleared.length > 0 ? { shape: "ring", places: cleared, tone: "cream", alpha: 0.7 } : null);
    };
    const pick = (at: Cell | null): void => {
      state.picked = at;
      ctx.mark("picked", at ? { shape: "ring", places: [at], tone: "amber" } : null);
    };
    const swap = (left: Cell, keep = false): void => {
      pick(null);
      if (!keep) show(null, 0);
      else ctx.mark("preview", null);
      moves.make({ move: "swap", a: left, b: beside(left) });
    };

    switch (g.gesture) {
      case "point":
        if (g.by === "keys") {
          pick(null);
          show(pairAt(g.at), 1);
        } else if (!state.picked) show(pairAt(g.at), 0.55);
        else if (next(state.picked, g.at)) show({ x: Math.min(state.picked.x, g.at.x), y: g.at.y }, 0.55);
        return true;
      case "leave":
        if (!state.picked) show(null, 0);
        return true;
      case "swipe": {
        // Only a sideways drag swaps. One that starts up or down may still turn sideways.
        if (g.direction !== "left" && g.direction !== "right") return false;
        const left = { x: g.direction === "right" ? g.from.x : g.from.x - 1, y: g.from.y };
        if (left.x >= 0 && left.x <= width - 2) swap(left);
        return true;
      }
      case "tap":
        if (g.by !== "touch") swap(pairAt(g.at), g.by === "keys");
        else if (state.picked && next(state.picked, g.at)) swap({ x: Math.min(state.picked.x, g.at.x), y: g.at.y });
        else {
          const same = state.picked !== null && state.picked.x === g.at.x && state.picked.y === g.at.y;
          pick(same ? null : g.at);
          show(same ? null : pairAt(g.at), 0);
        }
        return true;
      case "cancel":
        pick(null);
        show(null, 0);
        return true;
      case "hold":
        // A press that rests is still a tap when it is let go.
        return false;
      default:
        // A drag that never went sideways is no swap.
        return true;
    }
  },
  rest(time, ctx) {
    // The host's hint is a pair, breathing.
    if (ctx.hinted) ctx.mark("hint", { shape: "span", places: ctx.hinted, tone: "cream", alpha: 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

export default board(document, [grid(), heat, motion, pairs]);
