// Overload's board: the stock grid, the taps held as a row of pips above it, the stock tap, and one part of its
// own for how a chain plays, one burst at a time. A capacitor is drawn from skin.json with a hole for each charge it holds, and every
// word is in words.json. The round runs on its own clock, so nothing here holds the board.
import { board, gauge, grid, part, tap, type Cell } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

/** A chain of this many bursts is called out as an overload. */
const BIG = 10;
const key = (c: Cell): string => `${c.x},${c.y}`;

/**
 * A chain goes off one burst at a time, in the order the rules say its capacitors burst: each is ringed in amber
 * as it goes, and the whole chain is never longer than the skin's `chain` length, so a long one runs quicker. The
 * fresh capacitors swell in together once it is done. A chain long enough to build the streak is called out, and a
 * big one by its own name.
 */
const chains = part<{ dealt: boolean }>({
  name: "chains",
  state: () => ({ dealt: false }),
  play(event, playback, ctx) {
    if (event.event === "chain" || event.event === "short") {
      const order = event.fields.order as readonly Cell[];
      // One burst after another, a spark apart, or closer when the chain is long.
      const apart = Math.min(ctx.length("spark"), ctx.length("chain") / Math.max(1, order.length));
      const turn = new Map(order.map((c, i) => [key(c), i]));
      const burst = ctx.length("burst");
      playback.changes({ leave: burst, after: (place) => (turn.get(key(place)) ?? 0) * apart });
      order.forEach((c, i) => {
        // Each burst's ring is lit while it goes.
        const [from, to] = [i * apart, i * apart + burst];
        const total = (order.length - 1) * apart + burst;
        playback.tween(total, (t) => ctx.mark(`burst-${i}`, t * total >= from && t * total < to ? { shape: "ring", places: [c], tone: "amber", alpha: 0.8 } : null), "linear");
      });
      const size = event.fields.size as number;
      if (event.event === "chain") playback.callout(size >= BIG ? "callout.overload" : "callout.chain", size);
      return true;
    }
    if (event.event === "back") ctx.state.dealt = true;
    // A fresh capacitor after a chain swells in once the burst has gone. One dealt as the round opens comes in with the rest, as the skin has it.
    if (event.event === "fresh" && ctx.state.dealt) {
      playback.changes({ arrive: ctx.length("fresh"), ease: "in" });
      return true;
    }
    return;
  },
});

export default board(document, [grid(), gauge("taps"), chains, tap()]);
