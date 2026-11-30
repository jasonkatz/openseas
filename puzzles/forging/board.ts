// Forging's board: the stock grid, the stock tap, and one part of its own. The press stands on the spot last
// struck, ringed in amber, and every spot it may land on next is ringed in cream: the rules say which with each
// strike. A spot is drawn from skin.json with its mark cut out and a notch for each blow it still takes, and every
// word is in words.json.
import { board, grid, part, tap, type Cell } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

/**
 * The press. A strike moves it and shows where it reaches. A set, a spark earned and a plate all set are called
 * out, and a stall rings the press in red: it has nowhere to land.
 */
const press = part<{ at: Cell | null }>({
  name: "press",
  state: () => ({ at: null }),
  play(event, playback, ctx) {
    switch (event.event) {
      case "deal":
        // A new plate: the first strike lands anywhere, so nothing is ringed.
        ctx.state.at = null;
        ctx.mark("press", null);
        ctx.mark("reach", null);
        return;
      case "strike": {
        const reach = event.fields.reach as readonly Cell[];
        ctx.state.at = event.fields.at as Cell;
        ctx.mark("press", { shape: "ring", places: [ctx.state.at], tone: "amber" });
        ctx.mark("reach", reach.length > 0 ? { shape: "ring", places: reach, tone: "cream", alpha: 0.7 } : null);
        playback.changes();
        if (event.fields.sparked === true) playback.callout("callout.spark", 1);
        return true;
      }
      case "count":
      case "span":
        playback.callout(`callout.${event.event}`, 1 + (event.fields.weave as number));
        return true;
      case "plate":
        ctx.mark("press", null);
        playback.callout("callout.plate", 9);
        return true;
      case "stall":
        if (ctx.state.at) ctx.mark("press", { shape: "ring", places: [ctx.state.at], tone: "danger" });
        playback.callout("callout.stall", 9);
        return true;
      default:
        return;
    }
  },
});

export default board(document, [grid(), press, tap()]);
