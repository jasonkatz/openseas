// Tractor's board: the stock grid and two parts of its own. The hatch is a bar along the top edge the loot is
// pulled to. A swap is made a pair at a time, a piece and the one under it, with what it would beam aboard shown
// first. A beacon's lines are washed as it fires, loot rises gathering speed, and a wave, a sweep and a haul are
// called out. Every piece is drawn from skin.json, every length is there, and every word is in words.json.
import { board, grid, part, type Cell } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

/** How the hold's events play, and the hatch over the field. */
const hold = part({
  name: "hold",
  arrange(sheet) {
    sheet.field();
    sheet.canvas("hatch", {
      paint(pen, frame) {
        // The hatch: a bar along the top edge, where a cache is hauled aboard.
        pen.fillStyle = frame.tone("amber");
        pen.globalAlpha = 0.8;
        pen.fillRect(0, 0, frame.width, 1 / 14);
      },
    });
  },
  play(event, playback, ctx) {
    const field = ctx.scene.field;
    switch (event.event) {
      case "fire": {
        // A beacon's lines, washed as it fires: its row and column for a cross, both diagonals for a saltire.
        const at = event.fields.at as Cell;
        const cross = ctx.at(at)?.state === "cross";
        const lines: Cell[] = [];
        for (let y = 0; y < (field?.height ?? 0); y++)
          for (let x = 0; x < (field?.width ?? 0); x++) if (cross ? x === at.x || y === at.y : Math.abs(x - at.x) === Math.abs(y - at.y)) lines.push({ x, y });
        playback.mark({ shape: "wash", places: lines, tone: "amber", alpha: 0.3 });
        return true;
      }
      case "run":
        // A run of a later wave came from what rose: it is called out, bigger the later the wave.
        if ((event.step ?? 1) < 2) return;
        playback.callout("callout.wave", event.step);
        return true;
      case "sweep":
        playback.callout("callout.sweep", 4);
        return true;
      case "beam":
        playback.changes();
        playback.mark({ shape: "ring", places: event.fields.cells as readonly Cell[], tone: "amber", alpha: 0.8 });
        return true;
      case "rise": {
        // Loot rises gathering speed, so a piece that goes further takes longer, though less than twice as long for twice as far.
        const one = ctx.length("rise");
        playback.changes({ travel: (cells) => one * Math.sqrt(cells), ease: "in" });
        return true;
      }
      case "top":
        playback.changes();
        playback.mark({ shape: "ring", places: event.changes.flatMap((c) => (c.change === "leave" ? [c.at] : [])), tone: "cream" });
        return true;
      case "haul":
        playback.callout("callout.haul", 5 + (event.fields.caches as number));
        return true;
      case "field":
        // The field dealt again in place, with no swap left on it. The opening deal takes nothing away.
        if (!event.changes.some((c) => c.change === "leave")) return;
        playback.changes();
        playback.callout("callout.scrambled", 9);
        return true;
      default:
        return;
    }
  },
});

/**
 * A swap is made a pair at a time. A mouse over a piece shows the pair it would swap, that piece and the one under
 * it, and what that would beam aboard, and a click swaps it. A finger taps a piece and then the one over or under
 * it, or drags one up or down. The keys move a cursor, and Enter swaps the piece under it with the one below.
 */
const pairs = part<{ picked: Cell | null }>({
  name: "pairs",
  state: () => ({ picked: null }),
  touch(g, moves, ctx) {
    const height = ctx.scene.field?.height ?? 0;
    const state = ctx.state;
    const under = (a: Cell): Cell => ({ x: a.x, y: a.y + 1 });
    /** The pair a place stands for: itself and the piece under it, or the last two of its column. */
    const pairAt = (at: Cell): Cell => ({ x: at.x, y: Math.min(at.y, height - 2) });
    const next = (a: Cell, b: Cell): boolean => a.x === b.x && Math.abs(a.y - b.y) === 1;
    const upper = (a: Cell, b: Cell): Cell => ({ x: a.x, y: Math.min(a.y, b.y) });
    /** Shows a pair, and every piece swapping it would beam aboard. */
    const show = (top: Cell | null, alpha: number): void => {
      ctx.mark("pair", top && alpha > 0 ? { shape: "span", places: [top, under(top)], tone: "amber", alpha } : null);
      const would = top ? (moves.preview({ move: "swap", at: top }) ?? []) : [];
      const taken = would.flatMap((e) => e.changes.flatMap((c) => (c.change === "leave" ? [c.at] : [])));
      ctx.mark("preview", taken.length > 0 ? { shape: "ring", places: taken, tone: "cream", alpha: 0.7 } : null);
    };
    const pick = (at: Cell | null): void => {
      state.picked = at;
      ctx.mark("picked", at ? { shape: "ring", places: [at], tone: "amber" } : null);
    };
    const swap = (top: Cell, keep = false): void => {
      pick(null);
      if (!keep) show(null, 0);
      else ctx.mark("preview", null);
      moves.make({ move: "swap", at: top });
    };

    switch (g.gesture) {
      case "point":
        if (g.by === "keys") {
          pick(null);
          show(pairAt(g.at), 1);
        } else if (!state.picked) show(pairAt(g.at), 0.55);
        else if (next(state.picked, g.at)) show(upper(state.picked, g.at), 0.55);
        return true;
      case "leave":
        if (!state.picked) show(null, 0);
        return true;
      case "swipe": {
        // Only a drag up or down swaps. One that starts sideways may still turn.
        if (g.direction !== "up" && g.direction !== "down") return false;
        const top = { x: g.from.x, y: g.direction === "down" ? g.from.y : g.from.y - 1 };
        if (top.y >= 0 && top.y <= height - 2) swap(top);
        return true;
      }
      case "tap":
        if (g.by !== "touch") swap(pairAt(g.at), g.by === "keys");
        else if (state.picked && next(state.picked, g.at)) swap(upper(state.picked, g.at));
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
        // A drag that never went up or down is no swap.
        return true;
    }
  },
  rest(time, ctx) {
    // The host's hint is a pair, breathing.
    const at = ctx.hinted?.[0];
    if (at) ctx.mark("hint", { shape: "span", places: [at, { x: at.x, y: at.y + 1 }], tone: "cream", alpha: 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

export default board(document, [grid(), hold, pairs]);
