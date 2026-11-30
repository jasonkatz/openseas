// Gunnery's board: the stock grid and two parts of its own. One lays and lifts arrows, since no stock gesture
// makes a move of a place and a direction. One shows what a turret did with the piece it took, and calls out a
// broadside. The deck, the arrows and each turret's load are terrain, drawn from skin.json, and every word is in
// words.json. The round runs on its own clock, so nothing here holds the board.
import { board, grid, part, type Cell, type Direction } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

const same = (a: Cell | null, b: Cell): boolean => a !== null && a.x === b.x && a.y === b.y;
/** The way from one tile to another: along whichever of the two it is further. */
const toward = (a: Cell, b: Cell): Direction => (Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? (b.x > a.x ? "right" : "left") : b.y > a.y ? "down" : "up");

/**
 * An arrow is laid by a drag from a tile toward its neighbour, or a tap on the tile and then on the neighbour. A
 * second tap on a tile that is picked lifts its arrow. The keys move a cursor: Enter picks the tile under it, an
 * arrow key then lays the arrow that way, and Enter again lifts it.
 */
const arrows = part<{ picked: Cell | null }>({
  name: "arrows",
  state: () => ({ picked: null }),
  arrange(_sheet, ctx) {
    ctx.mark("cursor", { shape: "ring", places: [{ x: 0, y: 0 }], tone: "cream" });
  },
  touch(g, moves, ctx) {
    const state = ctx.state;
    const lay = (at: Cell, heading: Direction): void => {
      state.picked = null;
      moves.make({ move: "arrow", at, heading });
    };
    switch (g.gesture) {
      case "swipe":
        lay(g.from, g.direction);
        break;
      case "drag":
        lay(g.from, toward(g.from, g.to));
        break;
      case "tap":
        if (state.picked && !same(state.picked, g.at)) lay(state.picked, toward(state.picked, g.at));
        else if (state.picked && ctx.terrain(g.at) === "arrow") {
          state.picked = null;
          moves.make({ move: "remove", at: g.at });
        } else state.picked = state.picked ? null : g.at;
        break;
      case "point":
        if (g.by !== "keys") return false;
        if (state.picked && !same(state.picked, g.at)) lay(state.picked, toward(state.picked, g.at));
        break;
      case "cancel":
        state.picked = null;
        break;
      default:
        return false;
    }
    ctx.mark("cursor", { shape: "ring", places: [moves.cursor], tone: "cream" });
    ctx.mark("picked", state.picked ? { shape: "ring", places: [state.picked], tone: "amber" } : null);
    return true;
  },
  rest(_time, ctx) {
    if (ctx.hinted) ctx.mark("hint", { shape: "ring", places: ctx.hinted, tone: "dim", dash: true });
  },
});

/** What a turret did with the piece it took: a ring in amber for a load, in red for a jam, and a broadside called out. */
const turrets = part({
  name: "turrets",
  play(event, playback) {
    const at = event.fields.at as Cell | undefined;
    if (event.event === "broadside") {
      playback.changes();
      playback.callout("callout.broadside", 1);
      return true;
    }
    if (!at) return;
    const tone = event.event === "jam" ? "danger" : event.event === "load" || event.event === "loaded" || event.event === "clean" ? "amber" : null;
    if (!tone) return;
    playback.changes();
    playback.mark({ shape: "ring", places: [at], tone });
    return true;
  },
});

export default board(document, [grid(), arrows, turrets]);
