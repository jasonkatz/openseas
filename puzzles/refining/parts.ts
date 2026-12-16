// Refining's rules: one part of its own, the tower. A refinery's tower of fractions, packed as a honeycomb, every
// other row half a piece to the right. Vapour, oil and tar each move left past one partner and right past another, so a
// diagonal swap goes only one way. The tower drains downward: on a clock the outlet, its bottom row, leaves, every row moves
// down a place, keeping where it stands, and a fresh row of feed enters at the top; it may be drawn early. A row leaves by
// weight. One that sinks goes to the sump and pays nothing. One that rises goes into the tank and is paid a piece at a
// time, and a clear one, all vapour, extends the clear run. The round is the tank: it ends when the tank holds its
// rows, and a tank filled with nothing but clear rows stays open for as long as every draw is a clear one. Vapour sunk
// to the sump comes back as smoke. Every number and every declared setting is in puzzle.json, and only there.
import { part, rules, type Board, type Cell, type Changes, type Ctx, type View } from "@openseas/puzzle";
import document from "./puzzle.json" with { type: "json" };

/** Swap the piece at a place with one of the two touching it in the row below: 0 the one to the left, 1 the one to the right. */
export type SwapMove = { readonly move: "swap"; readonly at: Cell; readonly dir: number };
export type DrawMove = { readonly move: "draw" };
type Move = SwapMove | DrawMove;
/**
 * The tick the round has reached, the draws so far (which rows stand to the right turns on them), the tick of the next
 * draw, the vapour spilled all round, the rows in the tank, and whether the tank was filled clear and the round plays on.
 */
export interface Tower { readonly now: number; readonly draws: number; readonly nextDraw: number; readonly spilled: number; readonly risen: number; readonly over: boolean }

const FRACTIONS = ["vapour", "oil", "tar", "smoke", "catalyst"] as const;
type Fraction = (typeof FRACTIONS)[number];
/** The stat each grade counts in, besides every draw. */
const STAT_OF: Record<string, string | undefined> = { clear: "clears", smooth: "smooths", foul: "fouls", dump: "dumps", spill: "spills" };
/** The task the tank is: its next row. A stock ending counts the rows finished. */
const ROW = "row";
const numbers = (view: View): Record<string, number> => view.settings as Record<string, number>;
const fractionAt = (board: Board, p: Cell): Fraction => board.at(p)!.piece as Fraction;
/** Where a fraction stands in the cycle vapour, oil, tar; smoke stands as vapour, and a catalyst never swaps. */
const cyclePos = (f: Fraction): number | null => (f === "catalyst" ? null : f === "smoke" ? 0 : FRACTIONS.indexOf(f));
/**
 * A pair may swap when its left piece is vapour beside tar, tar beside oil, or oil beside vapour. The tower is the
 * example's turned a quarter, so what the example asks of the upper piece is asked here of the left one.
 */
const linked = (left: Fraction, right: Fraction): boolean => {
  const [a, b] = [cyclePos(left), cyclePos(right)];
  return a !== null && b !== null && b === (a + 2) % 3;
};
/** True when a row stands half a piece to the right. A row keeps where it stands as it moves down, so this turns over with every draw. */
export const shifted = (tower: Tower, row: number): boolean => ((row + tower.draws) & 1) === 1;
/** The place a swap from `at` going `dir` pairs it with, below it, or null off the tower. */
export function partner(board: Board, tower: Tower, at: Cell, dir: number): Cell | null {
  if (at.y >= board.height - 1) return null;
  const right = shifted(tower, at.y);
  const x = dir === 0 ? (right ? at.x : at.x - 1) : right ? at.x + 1 : at.x;
  return x >= 0 && x < board.width ? { x, y: at.y + 1 } : null;
}
function canSwap(view: View<Tower>, at: Cell, dir: number): boolean {
  const other = partner(view.board, view.state, at, dir);
  if (!other) return false;
  const [a, b] = [fractionAt(view.board, at), fractionAt(view.board, other)];
  // Down and to the left, the partner is the left piece; down and to the right, the one moved is.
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
 * How well sorted the tower stands: each row counted as the better of what it is nearer to, all vapour or none of it,
 * squared, and the rows nearer the outlet counted for more. A row with no vapour wants a tar to sink it, and smoke
 * spoils a row of vapour.
 */
function sorted(board: Board): number {
  let total = 0;
  for (let y = 0; y < board.height; y++) {
    const row = Array.from({ length: board.width }, (_, x) => fractionAt(board, { x, y }));
    const count = (f: Fraction): number => row.filter((k) => k === f).length;
    const light = count("vapour") + count("catalyst");
    const clear = light * light - 6 * count("smoke");
    const dump = (row.length - light) ** 2 + (count("tar") > 0 ? 4 : 0) - (count("vapour") > 0 ? 3 : 0);
    total += (1 + y / board.height) * Math.max(clear, dump);
  }
  return total;
}
/** A board as it would stand with two places traded. */
const traded = (board: Board, a: Cell, b: Cell): Board => {
  const same = (p: Cell, q: Cell): boolean => p.x === q.x && p.y === q.y;
  return { ...board, places: () => board.places(), has: (p) => board.has(p), terrain: (p) => board.terrain(p), terrainState: (p) => board.terrainState(p), touching: (p) => board.touching(p), at: (p) => board.at(same(p, a) ? b : same(p, b) ? a : p) };
};

/**
 * Draw the outlet, the bottom row: grade it, move every row down a place, feed a fresh one in at the top, and turn
 * every so many vapour spilled into smoke, in place of the first vapour in the row nearest the outlet that holds any.
 * A row that rises is the tank's next and finishes its task, so the tank's last row ends the round. The one row
 * that does not is the last of a tank filled clear: the round then plays on, each clear row paid, until a draw
 * that is not one.
 */
function draw(ctx: Ctx<Tower>, tick: number, early: boolean): Tower {
  const { board, state } = ctx;
  const n = numbers(ctx);
  const [W, H] = [board.width, board.height];
  const out = Array.from({ length: W }, (_, x) => fractionAt(board, { x, y: H - 1 }));
  const count = (f: Fraction): number => out.filter((k) => k === f).length;
  const [vapours, oils, tars, smokes, catalysts] = FRACTIONS.map(count) as [number, number, number, number, number];
  const up = tars <= vapours + smokes;
  const clean = tars === 0 && smokes === 0;
  const grade = !up ? (vapours === 0 ? "dump" : "spill") : clean && oils === 0 && vapours > 0 ? "clear" : clean && vapours > oils ? "smooth" : clean ? "plain" : "foul";
  const run = grade === "clear" ? ctx.streak + 1 : 0;
  const risen = state.risen + (up ? 1 : 0);
  // The tank's last row, and every row before it clear: the round plays on.
  const opens = !state.over && up && risen >= n.tankRows! && run >= n.tankRows!;
  const over = state.over || opens;
  // A row closes the tank when it is its last, or, once the round plays on, when it is anything but clear.
  const closes = over ? !opens && grade !== "clear" : up;
  const fresh = Array.from({ length: W }, () => feed(ctx, "feed"));
  // The grade is one event and the fresh feed another, so a board asking what a draw would do now is told the grade
  // and what it pays: what is fed in is luck, and the preview stops where luck comes in. `held` is what the score
  // holds, the most a row can take from it.
  ctx.emit(grade, { early, vapours, oils, tars, smokes, catalysts, run, tank: risen, over, held: Math.max(0, ctx.score + ctx.pending) }, (e: Changes) => {
    for (let x = 0; x < W; x++) {
      e.leave({ x, y: H - 1 });
      for (let y = H - 2; y >= 0; y--) e.travel({ x, y }, { x, y: y + 1 });
    }
    e.set("draws", ctx.value("draws") + 1);
    if (up) e.set("risen", risen);
    const stat = STAT_OF[grade];
    if (stat) e.set(stat, ctx.value(stat) + 1);
    if (closes) e.done(ROW);
  });
  ctx.emit("refill", { count: W }, (e: Changes) => {
    for (let x = 0; x < W; x++) e.arrive({ x, y: 0 }, { piece: fresh[x]! }, "above");
    // The tank's next row, while it has room for one.
    if (closes && !over && risen < n.tankRows!) e.open(ROW);
  });
  const spilled = state.spilled + (up ? 0 : vapours);
  if (n.smokeEvery! > 0) {
    const made = Math.floor(spilled / n.smokeEvery!) - Math.floor(state.spilled / n.smokeEvery!);
    for (let k = 0; k < made; k++) {
      const near = Array.from({ length: H }, (_, i) => H - 1 - i).map((y) => Array.from({ length: W }, (_, x) => ({ x, y })).find((p) => fractionAt(ctx.board, p) === "vapour")).find((p) => p);
      if (near) ctx.emit("smoke", { at: near }, (e) => e.change(near, { piece: "smoke" }));
    }
  }
  return { now: tick, draws: state.draws + 1, nextDraw: tick + n.pulseTicks!, spilled, risen, over };
}

/**
 * The tower. A swap is diagonal, with one of the two pieces touching a piece in the row below, and only one
 * way round. The clock draws the outlet every so many ticks; a draw by hand starts the count again.
 */
const tower = part<Move, Tower>({
  name: "tower",
  rule: "swap a fraction past its partner on a diagonal; the outlet row is drawn on a clock and graded by what it holds",
  pieces: FRACTIONS.map((id) => ({ id })),
  moves: [
    { id: "swap", description: "swap the piece at a place with the one down and to the left (0) or down and to the right (1) of it in the row below", gesture: "drag", fields: { at: "place", dir: "number" } },
    { id: "draw", description: "draw the outlet now, before the clock does", gesture: "tap", fields: {} },
  ],
  events: [
    { id: "deal", description: "the tower was dealt", fields: { count: "number" }, changes: ["arrive"] },
    { id: "swap", description: "two fractions on a diagonal swapped", fields: { at: "place", other: "place" }, changes: ["travel"] },
    { id: "clear", description: "a row of vapour rose to the tank, and extended the clear run", fields: { early: "flag", vapours: "number", oils: "number", tars: "number", smokes: "number", catalysts: "number", run: "number", tank: "number", over: "flag", held: "number", points: "points" }, changes: ["leave", "travel"] },
    { id: "smooth", description: "a row rose with no tar or smoke and more vapour than oil", fields: { early: "flag", vapours: "number", oils: "number", tars: "number", smokes: "number", catalysts: "number", run: "number", tank: "number", over: "flag", held: "number", points: "points" }, changes: ["leave", "travel"] },
    { id: "plain", description: "a row rose with no tar or smoke, but no more vapour than oil", fields: { early: "flag", vapours: "number", oils: "number", tars: "number", smokes: "number", catalysts: "number", run: "number", tank: "number", over: "flag", held: "number", points: "points" }, changes: ["leave", "travel"] },
    { id: "foul", description: "a row rose with tar or smoke in it", fields: { early: "flag", vapours: "number", oils: "number", tars: "number", smokes: "number", catalysts: "number", run: "number", tank: "number", over: "flag", held: "number", points: "points" }, changes: ["leave", "travel"], mistake: true },
    { id: "dump", description: "a row with no vapour sank to the sump", fields: { early: "flag", vapours: "number", oils: "number", tars: "number", smokes: "number", catalysts: "number", run: "number", tank: "number", over: "flag", held: "number", points: "points" }, changes: ["leave", "travel"] },
    { id: "spill", description: "a row sank and spilled its vapour", fields: { early: "flag", vapours: "number", oils: "number", tars: "number", smokes: "number", catalysts: "number", run: "number", tank: "number", over: "flag", held: "number", points: "points" }, changes: ["leave", "travel"] },
    { id: "refill", description: "fresh feed came in at the top", fields: { count: "number" }, changes: ["arrive"] },
    { id: "smoke", description: "spilled vapour came back as smoke", fields: { at: "place" }, changes: ["change"] },
  ],
  draws: [
    { id: "deal", description: "each fraction of the opening tower", gives: "piece", by: "weighted", when: "start", reads: ["vapourPermille", "oilPermille"] },
    { id: "dealCatalyst", description: "which pieces of the opening tower are catalysts", gives: "piece", by: "even", when: "start", reads: ["catalystPermille"] },
    { id: "feed", description: "each fraction of the fresh feed", gives: "piece", by: "weighted", when: "refill", reads: ["vapourPermille", "oilPermille"] },
    { id: "catalyst", description: "which pieces of the fresh feed are catalysts", gives: "piece", by: "even", when: "refill", reads: ["catalystPermille"] },
  ],
  tasks: [{ id: ROW, description: "the tank's next row: a row that rises fills it", open: 1, ends: ["done"], graded: "none", grades: [] }],
  stats: [{ id: "draws", description: "rows drawn" }, { id: "risen", description: "rows in the tank" }, { id: "clears", description: "clear rows" }, { id: "smooths", description: "smooth rows" }, { id: "fouls", description: "foul rows" }, { id: "dumps", description: "dumps" }, { id: "spills", description: "spills" }],
  texts: ["reason.not_linked", "callout.clear", "callout.smooth", "callout.foul", "callout.spill", "callout.dump", "callout.smoke", "callout.over", "callout.full"],
  hooks: {
    onStart(ctx) {
      const places = ctx.board.places();
      // The outlet opens on a row of tar: the first draw is a dump, and the first row to be graded has a whole count to be sorted in.
      const kinds = places.map((p) => {
        const dealt = feed(ctx, "deal");
        return p.y === ctx.board.height - 1 ? "tar" : dealt;
      });
      ctx.emit("deal", { count: places.length }, (e) => {
        places.forEach((p, i) => e.arrive(p, { piece: kinds[i]! }));
        e.open(ROW);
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
    // The score never goes below zero: a row takes no more than the score holds.
    pointsFor: (event, paid) => Math.max(paid, -((event.fields.held as number | undefined) ?? 0)),
  },
});

export default rules(document, [tower]);
