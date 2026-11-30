// Overload's board: the stock grid, the taps held as a row of pips above it, the stock tap, and one part of its
// own for how a chain plays. A capacitor is drawn from skin.json with a hole for each charge it holds, and every
// word is in words.json. The round runs on its own clock, so nothing here holds the board.
import { board, gauge, grid, part, tap } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

/** A chain of this many bursts is called out as an overload. */
const BIG = 10;

/**
 * A chain: every capacitor it spent bursts at once, ringed in amber, and the fresh ones swell in behind them. A
 * chain long enough to build the streak is called out, and a big one by its own name.
 */
const chains = part({
  name: "chains",
  play(event, playback, ctx) {
    if (event.event === "chain" || event.event === "short") {
      const spent = event.changes.flatMap((c) => (c.change === "leave" ? [c.at] : []));
      playback.changes({ leave: ctx.length("burst") });
      playback.mark({ shape: "ring", places: spent, tone: "amber", alpha: 0.8 });
      const size = event.fields.size as number;
      if (event.event === "chain") playback.callout(size >= BIG ? "callout.overload" : "callout.chain", size);
      return true;
    }
    // A fresh capacitor after a chain swells in once the burst has gone. One dealt as the round opens is just there.
    if (event.event === "fresh" && playback.together.some((e) => e.event === "chain" || e.event === "short")) {
      playback.changes({ arrive: ctx.length("fresh"), ease: "in" });
      return true;
    }
    return;
  },
});

export default board(document, [grid(), gauge("taps"), chains, tap()]);
