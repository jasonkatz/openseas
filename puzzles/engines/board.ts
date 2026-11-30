// Engines' board: the stock grid and one part of its own, the core. The pellets, the targets and the blanks are drawn
// by the SDK from skin.json: each kind an outline of its own, and a target the same outline, hollow. The pair in hand
// waits in a strip over the core beside the pair after it; which pairs wait is the rules' to say, and they say it as
// events. Whether the pair may come to rest at a cell is theirs too, so the board asks them, and draws its halves there as
// outlines. A tap on that cell sends the pair, and a tap on the pair in the strip turns it. A bar joins the halves
// of a pair while both are in the core, and a shelf is drawn under each injector cell a pellet can rest in. Every
// word is in words.json.
import { board, grid, part, type Cell, type Moves } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

const HAND = "hand";
type Pair = readonly [number, number];
/** Where the pair in hand would rest: the move that puts it there, and its two cells, the first half then the second. */
interface Rest { readonly at: Cell; readonly rot: number; readonly cells: readonly Cell[] }
interface Core {
  /** The pairs waiting, the pair in hand first, and how it is turned. */
  queue: Pair[];
  rot: number;
  /** The cell pointed at, and where the pair would rest there. */
  aim: Cell | null;
  rest: Rest | null;
  /** The falls since the last pair landed: the steps of its chain so far. */
  falls: number;
}
const same = (a: Cell | null, b: Cell): boolean => a !== null && a.x === b.x && a.y === b.y;

const core = part<Core>({
  name: "core",
  state: () => ({ queue: [], rot: 0, aim: null, rest: null, falls: 0 }),
  arrange(sheet, ctx) {
    const field = sheet.field({ y: 1 });
    const [width, rows] = [field.width, field.height];
    sheet.size(width, rows + 1);
    sheet.zone(HAND, { x: width / 2 - 1, y: 0, spots: 2 });
    ctx.mark("cursor", { shape: "ring", places: [{ x: 0, y: 0 }], tone: "cream" });
    const injector = (x: number, y: number): boolean => Boolean(ctx.scene.ground[y]?.[x]);

    // The strip: the pair in hand, turned as it will land, over the middle of the core, and the pair after it at the right.
    sheet.canvas("strip", {
      x: 0,
      y: 0,
      width,
      height: 1,
      paint(pen, frame) {
        const s = ctx.state;
        const [hand, next] = s.queue;
        if (hand) {
          // 0: side by side, first on the left. 1: upright, first below. 2: first on the right. 3: first above.
          const [dx, dy] = s.rot === 0 ? [-1, 0] : s.rot === 1 ? [0, 1] : s.rot === 2 ? [1, 0] : [0, -1];
          const size = s.rot % 2 === 0 ? 0.8 : 0.46;
          const mid = width / 2;
          pen.strokeStyle = frame.tone("line");
          pen.lineWidth = 0.14;
          pen.lineCap = "round";
          pen.beginPath();
          pen.moveTo(mid + (dx * size) / 2, 0.5 + (dy * size) / 2);
          pen.lineTo(mid - (dx * size) / 2, 0.5 - (dy * size) / 2);
          pen.stroke();
          frame.draw(pen, `kind-${hand[0]}`, { x: mid + (dx * size) / 2, y: 0.5 + (dy * size) / 2, size: size * 0.9 });
          frame.draw(pen, `kind-${hand[1]}`, { x: mid - (dx * size) / 2, y: 0.5 - (dy * size) / 2, size: size * 0.9 });
        }
        if (next) next.forEach((kind, i) => frame.draw(pen, `kind-${kind}`, { x: width - 1.3 + i * 0.6, y: 0.5, size: 0.5, alpha: 0.6 }));
      },
    });

    // Under the pellets: a shelf under each injector cell with no cell of its injector beneath, and a bar between the halves of a pair.
    sheet.canvas("joins", {
      under: true,
      paint(pen, frame) {
        pen.lineCap = "round";
        pen.strokeStyle = frame.tone("cream");
        pen.lineWidth = 0.08;
        pen.beginPath();
        for (let y = 0; y < rows; y++)
          for (let x = 0; x < width; x++) {
            if (!injector(x, y) || injector(x, y + 1)) continue;
            pen.moveTo(x + 0.1, y + 0.96);
            pen.lineTo(x + 0.9, y + 0.96);
          }
        pen.stroke();
        pen.strokeStyle = frame.tone("dim");
        pen.lineWidth = 0.22;
        const halves = new Map<unknown, { x: number; y: number }>();
        pen.beginPath();
        for (const p of ctx.scene.pieces) {
          if (p.leaving || p.state === undefined) continue;
          const other = halves.get(p.state);
          const [x, y] = [p.x - field.x, p.y - field.y];
          if (other && Math.abs(other.x - x) + Math.abs(other.y - y) < 1.2) {
            pen.moveTo(other.x, other.y);
            pen.lineTo(x, y);
          }
          halves.set(p.state, { x: p.x - field.x, y: p.y - field.y });
        }
        pen.stroke();
      },
    });

    // Over the pellets: where the pair in hand would rest, each half an outline.
    sheet.canvas("rest", {
      paint(pen, frame) {
        const s = ctx.state;
        const hand = s.queue[0];
        if (!s.rest || !hand) return;
        s.rest.cells.forEach((c, i) => frame.draw(pen, `ghost-${hand[i]}`, { x: c.x + 0.5, y: c.y + 0.5, size: 0.86 }));
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    switch (event.event) {
      case "pair":
        // Two pairs wait and no more: a third is the first of a new round.
        if (s.queue.length >= 2) {
          s.queue = [];
          s.rot = 0;
          s.aim = s.rest = null;
        }
        s.queue.push([event.fields.first as number, event.fields.second as number]);
        return true;
      case "land":
        s.queue.shift();
        s.rot = 0;
        s.aim = s.rest = null;
        s.falls = 0;
        playback.changes();
        return true;
      case "fall":
        s.falls++;
        playback.changes();
        return true;
      case "run":
      case "fire":
        playback.changes();
        playback.mark({ shape: "ring", places: (event.fields.pellets ?? event.fields.targets) as readonly Cell[], tone: "amber" });
        if (s.falls > 0) playback.callout("callout.chain", s.falls + 1);
        else if (event.event === "fire") playback.callout("callout.fire", 2);
        return true;
      case "flameout":
        s.aim = s.rest = null;
        playback.changes();
        playback.callout("callout.flameout", 9);
        return true;
      default:
        return;
    }
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const field = ctx.scene.field;
    if (!field) return false;
    const aim = (at: Cell | null): void => {
      s.aim = at;
      s.rest = at ? restAt(moves, at, s.rot, field.height) : null;
    };
    const turn = (by: number): void => {
      s.rot = (s.rot + by) % 4;
      aim(s.aim);
    };
    const send = (): void => {
      const rest = s.rest;
      if (rest) moves.make({ move: "place", at: rest.at, rot: rest.rot });
    };
    switch (g.gesture) {
      case "point":
        if (g.by === "keys") ctx.mark("cursor", { shape: "ring", places: [g.at], tone: "cream" });
        if (!same(s.aim, g.at)) aim(g.at);
        return true;
      case "tap":
        // A tap on the cell aimed at sends the pair. A tap elsewhere aims there first, as a finger has no other way to.
        if (same(s.aim, g.at) && s.rest) send();
        else aim(g.at);
        return true;
      case "drag":
        aim(g.to);
        return true;
      case "pick":
        if (g.zone !== HAND) return false;
        turn(1);
        return true;
      case "swipe":
        // A swipe down turns the pair one way and a swipe up the other. By the keys an arrow past the core's edge does nothing.
        if (g.by === "keys") return true;
        if (g.direction !== "up" && g.direction !== "down") return false;
        turn(g.direction === "down" ? 1 : 3);
        return true;
      case "hold":
        // By the keys, Shift with Enter turns the pair. A press that rests on a cell is still a tap.
        if (g.by !== "keys") return false;
        turn(1);
        return true;
      case "leave":
      case "cancel":
        aim(null);
        return true;
      default:
        return true;
    }
  },

  rest(time, ctx) {
    if (ctx.hinted) ctx.mark("hint", { shape: "ring", places: ctx.hinted, tone: "cream", alpha: 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

/**
 * Where the pair would come to rest at a cell: there if the rules would take it, else the nearest place below it in
 * its column, else the nearest above, and a pair that lies on its side may reach the cell from the column to its left.
 */
function restAt(moves: Moves, at: Cell, rot: number, height: number): Rest | null {
  const rows = [...Array.from({ length: height - at.y }, (_, i) => at.y + i), ...Array.from({ length: at.y }, (_, i) => at.y - 1 - i)];
  for (const x of rot % 2 === 0 ? [at.x, at.x - 1] : [at.x])
    for (const y of rows) {
      // The rules say only whether the pair may rest there. Which cells it then lies in is what the move means: its anchor, and its turn.
      if (!moves.preview({ move: "place", at: { x, y }, rot })) continue;
      const [side, under] = [{ x: x + 1, y }, { x, y: y + 1 }];
      return { at: { x, y }, rot, cells: rot === 0 ? [{ x, y }, side] : rot === 1 ? [under, { x, y }] : rot === 2 ? [side, { x, y }] : [{ x, y }, under] };
    }
  return null;
}

export default board(document, [grid(), core]);
