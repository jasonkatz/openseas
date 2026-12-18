// Refining's rules: one part of its own, the tower. A refinery's tower of fractions, packed as a honeycomb, every
// other column half a piece low. Vapour, oil and tar each rise past one partner and sink past another, so a
// diagonal swap goes only one way. The tower drains sideways, as the original's does: on a clock the outlet, its
// rightmost column, leaves, every column moves a place to the right, keeping its height, and a fresh column of feed
// enters on the left; it may be drawn early. A column leaves by weight. One that sinks goes to the sump and pays
// nothing. One that rises goes into the tank and is paid a piece at a time, and a clear one, all vapour, extends the
// clear run. The round is the tank: it ends when the tank holds its columns, and a tank filled with nothing but clear
// columns stays open for as long as every draw is a clear one. Vapour sunk to the sump comes back as smoke. Every
// number and every declared setting is in puzzle.json, and only there.
import { part, rules, type Board, type Cell, type Changes, type Ctx, type View } from "@openseas/puzzle";
import document from "./puzzle.json" with { type: "json" };

/** Swap the piece at a place with one of the two touching it in the column to its right: 0 the one above, 1 the one below. */
export type SwapMove = { readonly move: "swap"; readonly at: Cell; readonly dir: number };
export type DrawMove = { readonly move: "draw" };
type Move = SwapMove | DrawMove;
/**
 * The tick the round has reached, the draws so far (which columns stand low turns on them), the tick of the next
 * draw, the vapour spilled all round, the columns in the tank, and whether the tank was filled clear and the round plays on.
 */
export interface Tower { readonly now: number; readonly draws: number; readonly nextDraw: number; readonly spilled: number; readonly risen: number; readonly over: boolean }

const FRACTIONS = ["vapour", "oil", "tar", "smoke", "catalyst"] as const;
type Fraction = (typeof FRACTIONS)[number];
/** The stat each grade counts in, besides every draw. */
const STAT_OF: Record<string, string | undefined> = { clear: "clears", smooth: "smooths", foul: "fouls", dump: "dumps", spill: "spills" };
/** The task the tank is: its next column. A stock ending counts the columns finished. */
const FILL = "fill";
const numbers = (view: View): Record<string, number> => view.settings as Record<string, number>;
const fractionAt = (board: Board, p: Cell): Fraction => board.at(p)!.piece as Fraction;
/** Where a fraction stands in the cycle vapour, oil, tar; smoke stands as vapour, and a catalyst never swaps. */
const cyclePos = (f: Fraction): number | null => (f === "catalyst" ? null : f === "smoke" ? 0 : FRACTIONS.indexOf(f));
/** A pair may swap when its upper piece is vapour over tar, tar over oil, or oil over vapour. */
const linked = (upper: Fraction, lower: Fraction): boolean => {
  const [a, b] = [cyclePos(upper), cyclePos(lower)];
  return a !== null && b !== null && b === (a + 2) % 3;
};
/** True when a column stands half a piece low. A column keeps its height as it moves right, so this turns over with every draw. */
export const lowered = (tower: Tower, column: number): boolean => ((column + tower.draws) & 1) === 1;
/** The place a swap from `at` going `dir` pairs it with, in the column to its right, or null off the tower. */
export function partner(board: Board, tower: Tower, at: Cell, dir: number): Cell | null {
  if (at.x >= board.width - 1) return null;
  const low = lowered(tower, at.x);
  const y = dir === 0 ? (low ? at.y : at.y - 1) : low ? at.y + 1 : at.y;
  return y >= 0 && y < board.height ? { x: at.x + 1, y } : null;
}
function canSwap(view: View<Tower>, at: Cell, dir: number): boolean {
  const other = partner(view.board, view.state, at, dir);
  if (!other) return false;
  const [a, b] = [fractionAt(view.board, at), fractionAt(view.board, other)];
  // Up and to the right, the partner is the upper piece; down and to the right, the one moved is.
  return dir === 0 ? linked(b, a) : linked(a, b);
}

/** One piece of feed: a catalyst by its own stream, else a fraction by the feed's weights. Both streams move every time. */
function feed(ctx: Ctx<Tower>, stream: "deal" | "feed"): Fraction {
  const n = numbers(ctx);
  const catalyst = ctx.draw(stream === "deal" ? "dealCatalyst" : "catalyst").chance(n.catalystPermille!);
  const roll = ctx.draw(stream).even(1000);
  if (catalyst) return "catalyst";
  return roll < n.vapourPermille! ? "vapour" : roll < n.vapourPermille! + n.oilPermille! ? "oil" : "tar";
}

/**
 * How well sorted the tower stands: each column counted as the better of what it is nearer to, all vapour or none of
 * it, squared, and the columns nearer the outlet counted for more. A column with no vapour wants a tar to sink it,
 * and smoke spoils a column of vapour.
 */
function sorted(board: Board): number {
  let total = 0;
  for (let x = 0; x < board.width; x++) {
    const row = Array.from({ length: board.height }, (_, y) => fractionAt(board, { x, y }));
    const count = (f: Fraction): number => row.filter((k) => k === f).length;
    const light = count("vapour") + count("catalyst");
    const clear = light * light - 6 * count("smoke");
    const dump = (row.length - light) ** 2 + (count("tar") > 0 ? 4 : 0) - (count("vapour") > 0 ? 3 : 0);
    total += (1 + x / board.width) * Math.max(clear, dump);
  }
  return total;
}
/** A board as it would stand with two places traded. */
const traded = (board: Board, a: Cell, b: Cell): Board => {
  const same = (p: Cell, q: Cell): boolean => p.x === q.x && p.y === q.y;
  return { ...board, places: () => board.places(), has: (p) => board.has(p), terrain: (p) => board.terrain(p), terrainState: (p) => board.terrainState(p), touching: (p) => board.touching(p), at: (p) => board.at(same(p, a) ? b : same(p, b) ? a : p) };
};

/**
 * Draw the outlet, the rightmost column: grade it, move every column a place to the right, feed a fresh one in on the
 * left, and turn every so many vapour spilled into smoke, in place of the top vapour in the column nearest the outlet
 * that holds any. A column that rises is the tank's next and finishes its task, so the tank's last column ends the
 * round. The one column that does not is the last of a tank filled clear: the round then plays on, each clear column
 * paid, until a draw that is not one.
 */
function draw(ctx: Ctx<Tower>, tick: number, early: boolean): Tower {
  const { board, state } = ctx;
  const n = numbers(ctx);
  const [W, H] = [board.width, board.height];
  const out = Array.from({ length: H }, (_, y) => fractionAt(board, { x: W - 1, y }));
  const count = (f: Fraction): number => out.filter((k) => k === f).length;
  const [vapours, oils, tars, smokes, catalysts] = FRACTIONS.map(count) as [number, number, number, number, number];
  const up = tars <= vapours + smokes;
  const clean = tars === 0 && smokes === 0;
  const grade = !up ? (vapours === 0 ? "dump" : "spill") : clean && oils === 0 && vapours > 0 ? "clear" : clean && vapours > oils ? "smooth" : clean ? "plain" : "foul";
  const run = grade === "clear" ? ctx.streak + 1 : 0;
  const risen = state.risen + (up ? 1 : 0);
  // The tank's last column, and every one before it clear: the round plays on.
  const opens = !state.over && up && risen >= n.tankHolds! && run >= n.tankHolds!;
  const over = state.over || opens;
  // A column closes the tank when it is its last, or, once the round plays on, when it is anything but clear.
  const closes = over ? !opens && grade !== "clear" : up;
  const fresh = Array.from({ length: H }, () => feed(ctx, "feed"));
  // The grade is one event and the fresh feed another, so a board asking what a draw would do now is told the grade
  // and what it pays: what is fed in is luck, and the preview stops where luck comes in. `held` is what the score
  // holds, the most a column can take from it.
  ctx.emit(grade, { early, vapours, oils, tars, smokes, catalysts, run, tank: risen, over, held: Math.max(0, ctx.score + ctx.pending) }, (e: Changes) => {
    for (let y = 0; y < H; y++) {
      e.leave({ x: W - 1, y });
      for (let x = W - 2; x >= 0; x--) e.travel({ x, y }, { x: x + 1, y });
    }
    e.set("draws", ctx.value("draws") + 1);
    if (up) e.set("risen", risen);
    const stat = STAT_OF[grade];
    if (stat) e.set(stat, ctx.value(stat) + 1);
    if (closes) e.done(FILL);
  });
  ctx.emit("refill", { count: H }, (e: Changes) => {
    for (let y = 0; y < H; y++) e.arrive({ x: 0, y }, { piece: fresh[y]! }, "left");
    // The tank's next column, while it has room for one.
    if (closes && !over && risen < n.tankHolds!) e.open(FILL);
  });
  const spilled = state.spilled + (up ? 0 : vapours);
  if (n.smokeEvery! > 0) {
    const made = Math.floor(spilled / n.smokeEvery!) - Math.floor(state.spilled / n.smokeEvery!);
    for (let k = 0; k < made; k++) {
      const near = Array.from({ length: W }, (_, i) => W - 1 - i).map((x) => Array.from({ length: H }, (_, y) => ({ x, y })).find((p) => fractionAt(ctx.board, p) === "vapour")).find((p) => p);
      if (near) ctx.emit("smoke", { at: near }, (e) => e.change(near, { piece: "smoke" }));
    }
  }
  return { now: tick, draws: state.draws + 1, nextDraw: tick + n.pulseTicks!, spilled, risen, over };
}

/**
 * The tower. A swap is diagonal, with one of the two pieces touching a piece in the column to its right, and only one
 * way round. The clock draws the outlet every so many ticks; a draw by hand starts the count again.
 */
const tower = part<Move, Tower>({
  name: "tower",
  rule: "swap a fraction past its partner on a diagonal; the outlet column is drawn on a clock and graded by what it holds",
  pieces: FRACTIONS.map((id) => ({ id })),
  moves: [
    { id: "swap", description: "swap the piece at a place with the one up and to the right (0) or down and to the right (1) of it in the column to its right", gesture: "drag", fields: { at: "place", dir: "number" } },
    { id: "draw", description: "draw the outlet now, before the clock does", gesture: "tap", fields: {} },
  ],
  events: [
    { id: "deal", description: "the tower was dealt", fields: { count: "number" }, changes: ["arrive"] },
    { id: "swap", description: "two fractions on a diagonal swapped", fields: { at: "place", other: "place" }, changes: ["travel"] },
    { id: "clear", description: "a column of vapour rose to the tank, and extended the clear run", fields: { early: "flag", vapours: "number", oils: "number", tars: "number", smokes: "number", catalysts: "number", run: "number", tank: "number", over: "flag", held: "number", points: "points" }, changes: ["leave", "travel"] },
    { id: "smooth", description: "a column rose with no tar or smoke and more vapour than oil", fields: { early: "flag", vapours: "number", oils: "number", tars: "number", smokes: "number", catalysts: "number", run: "number", tank: "number", over: "flag", held: "number", points: "points" }, changes: ["leave", "travel"] },
    { id: "plain", description: "a column rose with no tar or smoke, but no more vapour than oil", fields: { early: "flag", vapours: "number", oils: "number", tars: "number", smokes: "number", catalysts: "number", run: "number", tank: "number", over: "flag", held: "number", points: "points" }, changes: ["leave", "travel"] },
    { id: "foul", description: "a column rose with tar or smoke in it", fields: { early: "flag", vapours: "number", oils: "number", tars: "number", smokes: "number", catalysts: "number", run: "number", tank: "number", over: "flag", held: "number", points: "points" }, changes: ["leave", "travel"], mistake: true },
    { id: "dump", description: "a column with no vapour sank to the sump", fields: { early: "flag", vapours: "number", oils: "number", tars: "number", smokes: "number", catalysts: "number", run: "number", tank: "number", over: "flag", held: "number", points: "points" }, changes: ["leave", "travel"] },
    { id: "spill", description: "a column sank and spilled its vapour", fields: { early: "flag", vapours: "number", oils: "number", tars: "number", smokes: "number", catalysts: "number", run: "number", tank: "number", over: "flag", held: "number", points: "points" }, changes: ["leave", "travel"] },
    { id: "refill", description: "fresh feed came in on the left", fields: { count: "number" }, changes: ["arrive"] },
    { id: "smoke", description: "spilled vapour came back as smoke", fields: { at: "place" }, changes: ["change"] },
  ],
  draws: [
    { id: "deal", description: "each fraction of the opening tower", gives: "piece", by: "weighted", when: "start", reads: ["vapourPermille", "oilPermille"] },
    { id: "dealCatalyst", description: "which pieces of the opening tower are catalysts", gives: "piece", by: "even", when: "start", reads: ["catalystPermille"] },
    { id: "feed", description: "each fraction of the fresh feed", gives: "piece", by: "weighted", when: "refill", reads: ["vapourPermille", "oilPermille"] },
    { id: "catalyst", description: "which pieces of the fresh feed are catalysts", gives: "piece", by: "even", when: "refill", reads: ["catalystPermille"] },
  ],
  tasks: [{ id: FILL, description: "the tank's next column: a column that rises fills it", open: 1, ends: ["done"], graded: "none", grades: [] }],
  stats: [{ id: "draws", description: "columns drawn" }, { id: "risen", description: "columns in the tank" }, { id: "clears", description: "clear columns" }, { id: "smooths", description: "smooth columns" }, { id: "fouls", description: "foul columns" }, { id: "dumps", description: "dumps" }, { id: "spills", description: "spills" }],
  texts: ["reason.not_linked", "callout.clear", "callout.smooth", "callout.foul", "callout.spill", "callout.dump", "callout.smoke", "callout.over", "callout.full"],
  hooks: {
    onStart(ctx) {
      const places = ctx.board.places();
      // The outlet opens on a column of tar: the first draw is a dump, and the first column to be graded has a whole count to be sorted in.
      const kinds = places.map((p) => {
        const dealt = feed(ctx, "deal");
        return p.x === ctx.board.width - 1 ? "tar" : dealt;
      });
      ctx.emit("deal", { count: places.length }, (e) => {
        places.forEach((p, i) => e.arrive(p, { piece: kinds[i]! }));
        e.open(FILL);
      });
      return { now: 0, draws: 0, nextDraw: numbers(ctx).pulseTicks!, spilled: 0, risen: 0, over: false };
    },
    onTick: (ctx, tick) => (tick.n === ctx.state.nextDraw ? draw(ctx, tick.n, false) : { ...ctx.state, now: tick.n }),
    canMove: { swap: (view, move: SwapMove) => ([0, 1].includes(move.dir) && canSwap(view, move.at, move.dir) ? null : "reason.not_linked") },
    onMove: {
      swap(ctx, _seat, move: SwapMove) {
        const other = partner(ctx.board, ctx.state, move.at, move.dir)!;
        ctx.emit("swap", { at: move.at, other }, (e) => e.travel(move.at, other).travel(other, move.at));
      },
      draw: (ctx) => draw(ctx, ctx.state.now, true),
    },
    // The swap that sorts the tower most, if any sorts it at all.
    hint(view) {
      const now = sorted(view.board);
      let best: SwapMove | null = null;
      let most = now;
      for (const at of view.board.places())
        for (const dir of [0, 1]) {
          if (!canSwap(view, at, dir)) continue;
          const after = sorted(traded(view.board, at, partner(view.board, view.state, at, dir)!));
          if (after > most) [best, most] = [{ move: "swap", at, dir }, after];
        }
      return best;
    },
    listMoves: (view) => [...view.board.places().flatMap((at) => [0, 1].filter((dir) => canSwap(view, at, dir)).map((dir) => ({ move: "swap", at, dir }))), { move: "draw" }],
    // The score never goes below zero: a column takes no more than the score holds.
    pointsFor: (event, paid) => Math.max(paid, -((event.fields.held as number | undefined) ?? 0)),
  },
});

export default rules(document, [tower]);
