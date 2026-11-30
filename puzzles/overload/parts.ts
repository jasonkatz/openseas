// Overload's rules: one part of its own, the bank, ticking a tenth of a second at a time. A tap adds a charge to a
// capacitor; one that reaches four bursts and passes a charge to each neighbour, and everything one tap sets off is
// one chain. Taps are scarce: a few are held, one comes back every so many ticks, and a long chain gives some back.
// Every number and every declared setting is in puzzle.json, and only there.
import { part, rules, type Board, type Cell, type Ctx, type View } from "@openseas/puzzle";
import document from "./puzzle.json" with { type: "json" };

export type TapMove = { readonly move: "tap"; readonly at: Cell };
/** The tick the round has reached, and the tick the tap now coming back started from: the tick itself while every tap is held. */
export interface Hand { readonly now: number; readonly regenFrom: number }

/** A capacitor bursts when its charge reaches this: one for each neighbour it passes to. */
const FULL = 4;
const numbers = (view: View): Record<string, number> => view.settings as Record<string, number>;
const index = (board: Board, p: Cell): number => p.y * board.width + p.x;
const cell = (board: Board, i: number): Cell => ({ x: i % board.width, y: Math.floor(i / board.width) });
/** The cells above, right of, below and left of a cell, in that order. */
const neighbours = (board: Board, i: number): number[] => {
  const [x, y] = [i % board.width, Math.floor(i / board.width)];
  return [y > 0 ? i - board.width : -1, x < board.width - 1 ? i + 1 : -1, y < board.height - 1 ? i + board.width : -1, x > 0 ? i - 1 : -1].filter((c) => c >= 0);
};

/** A fresh capacitor: its charge by the refill weights, and a booster by the booster chance. */
function fresh(ctx: Ctx<Hand>): { piece: string; state: number } {
  const n = numbers(ctx);
  const weights = ctx.settings.refill as readonly number[];
  const draw = ctx.draw("bank");
  let left = draw.even(weights.reduce((a, w) => a + w, 0));
  let charge = 0;
  while (left >= weights[charge]!) left -= weights[charge++]!;
  return { piece: draw.chance(n.boosterPermille!) ? "booster" : "capacitor", state: charge };
}

/**
 * A chain run to its end on charges that already hold the tap. Every live capacitor at four or more bursts together:
 * it is spent, and passes one charge (two from a booster) to each live neighbour, wave after wave. A capacitor bursts
 * once, so charge passed to a spent one is lost. `order` is every burst in the order it went, wave after wave.
 */
export function chainOf(board: Board, charges: readonly number[]): { size: number; spent: boolean[]; settled: number[]; order: number[] } {
  const settled = charges.slice();
  const spent = settled.map(() => false);
  let size = 0;
  const order: number[] = [];
  for (;;) {
    const bursts = settled.flatMap((c, i) => (!spent[i] && c >= FULL ? [i] : []));
    if (bursts.length === 0) return { size, spent, settled, order };
    order.push(...bursts);
    for (const i of bursts) (spent[i] = true), (settled[i] = 0);
    for (const i of bursts) for (const nb of neighbours(board, i)) if (!spent[nb]) settled[nb] = settled[nb]! + (board.at(cell(board, i))!.piece === "booster" ? 2 : 1);
    size += bursts.length;
  }
}
const chargesOf = (board: Board): number[] => board.places().map((p) => board.at(p)!.state as number);

/**
 * The bank. A tap adds a charge, and one that reaches four sets a chain off. When the chain ends every spent
 * capacitor is swapped for a fresh one, so the bank never drains. A chain gives a tap back for every few bursts.
 */
const bank = part<TapMove, Hand>({
  name: "bank",
  rule: "tap a capacitor to charge it; one that reaches four bursts into its neighbours, and everything one tap sets off is one chain",
  pieces: [{ id: "capacitor", states: { count: 4 } }, { id: "booster", states: { count: 4 } }],
  moves: [{ id: "tap", description: "add a charge to the capacitor at a place, for a tap", gesture: "tap", fields: { at: "place" } }],
  events: [
    { id: "fresh", description: "a fresh capacitor was swapped in", fields: { at: "place", charge: "number" }, changes: ["arrive"] },
    { id: "tap", description: "a tap charged a capacitor", fields: { at: "place", charge: "number" }, changes: ["change"] },
    { id: "chain", description: "a tap set off a chain long enough to build the streak", fields: { at: "place", size: "number", reach: "number", order: "places", points: "points" }, changes: ["leave", "change"] },
    { id: "short", description: "a tap set off a chain too short to build the streak", fields: { at: "place", size: "number", reach: "number", order: "places", points: "points" }, changes: ["leave", "change"] },
    { id: "back", description: "a tap came back, with time or from a long chain", fields: { taps: "number" } },
  ],
  draws: [{ id: "bank", description: "each fresh capacitor's charge, by the refill weights, and whether it is a booster", gives: "piece", by: "weighted", when: "refill", reads: ["refill", "boosterPermille"] }],
  gauges: [{ id: "taps", description: "taps held", most: "tapCap" }],
  stats: [{ id: "chains", description: "chains set off" }, { id: "bursts", description: "bursts in all" }, { id: "refunds", description: "taps a chain gave back" }],
  texts: ["reason.no_taps", "callout.chain", "callout.overload"],
  hooks: {
    onStart(ctx) {
      for (const at of ctx.board.places()) {
        const f = fresh(ctx);
        ctx.emit("fresh", { at, charge: f.state }, (e) => e.arrive(at, f));
      }
      ctx.emit("back", { taps: numbers(ctx).startTaps! }, (e) => e.set("taps", numbers(ctx).startTaps!));
      return { now: 0, regenFrom: 0 };
    },
    // A tap comes back every so many ticks while the hand is short. While it is full the wait starts afresh.
    onTick(ctx, tick) {
      const n = numbers(ctx);
      const taps = ctx.value("taps");
      if (taps >= n.tapCap!) return { now: tick.n, regenFrom: tick.n };
      if (tick.n - ctx.state.regenFrom < n.tapRegenTicks!) return { ...ctx.state, now: tick.n };
      ctx.emit("back", { taps: taps + 1 }, (e) => e.set("taps", taps + 1));
      return { now: tick.n, regenFrom: taps + 1 >= n.tapCap! ? tick.n : ctx.state.regenFrom + n.tapRegenTicks! };
    },
    canMove: {
      tap(view, move: TapMove) {
        return view.value("taps") < 1 ? "reason.no_taps" : null;
      },
    },
    onMove: {
      tap(ctx, _seat, move: TapMove) {
        const { board } = ctx;
        const n = numbers(ctx);
        const held = ctx.value("taps");
        // Spending a tap from a full hand starts the next one coming back now.
        const regenFrom = held >= n.tapCap! ? ctx.state.now : ctx.state.regenFrom;
        const charges = chargesOf(board);
        const i = index(board, move.at);
        charges[i] = charges[i]! + 1;
        ctx.emit("tap", { at: move.at, charge: charges[i]! }, (e) => e.change(move.at, { state: charges[i]! }).set("taps", held - 1));
        if (charges[i]! < FULL) return { ...ctx.state, regenFrom };
        const chain = chainOf(board, charges);
        const reach = chain.size * Math.min(chain.size, n.chainCap!);
        const refund = Math.min(n.refundEvery! > 0 ? Math.floor(chain.size / n.refundEvery!) : 0, n.tapCap! - (held - 1));
        ctx.emit(chain.size >= n.streakMin! ? "chain" : "short", { at: move.at, size: chain.size, reach, order: chain.order.map((k) => cell(board, k)) }, (e) => {
          chain.settled.forEach((c, k) => (chain.spent[k] ? e.leave(cell(board, k)) : e.change(cell(board, k), { state: Math.min(FULL - 1, c) })));
          e.set("chains", ctx.value("chains") + 1).set("bursts", ctx.value("bursts") + chain.size);
          if (refund > 0) e.set("refunds", ctx.value("refunds") + refund);
        });
        if (refund > 0) ctx.emit("back", { taps: held - 1 + refund }, (e) => e.set("taps", held - 1 + refund));
        chain.spent.forEach((spent, k) => {
          if (!spent) return;
          const f = fresh(ctx);
          ctx.emit("fresh", { at: cell(board, k), charge: f.state }, (e) => e.arrive(cell(board, k), f));
        });
        return { ...ctx.state, regenFrom };
      },
    },
    listMoves: (view) => (view.value("taps") < 1 ? [] : view.board.places().map((at) => ({ move: "tap", at }))),
  },
});

export default rules(document, [bank]);
