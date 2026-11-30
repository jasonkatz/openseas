// Plating's board: one part of its own, the hull, which paints the plates itself, since a plate's mark lies along its
// brushing and is turned with it. The breaches are terrain, drawn by the SDK from skin.json. The tray is under the
// hull: three plates, each a zone of its own, and the flip beside them. Which plates wait, and each one's five cells,
// are the rules' to say, and they say it as events: the board keeps no shapes. A tap on a plate takes it up and a
// second turns it. The cell pointed at shows where the plate would lie, amber where the rules would weld it, which
// the board asks them, and a tap there welds it. Every drawing and every length is in skin.json, and every word is in
// words.json.
import { board, part, type Cell, type Moves } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

const SLOTS = ["plate-0", "plate-1", "plate-2"];
const FLIP = "flip";
const RATINGS = ["flawless", "solid", "holds", "tape", "gum"];
/** A plate in the tray: its metal, whether its brushing runs across, and its cells from the corner of its box. */
interface Offered { readonly kind: number; readonly across: boolean; readonly cells: readonly Cell[] }
/** Where the plate in hand would lie: the corner of its box, its cells, and whether the rules would weld it. */
interface Lie { readonly x: number; readonly y: number; readonly cells: readonly Cell[]; readonly welds: boolean }
interface Hull {
  tray: (Offered | null)[];
  /** The slot in hand, and how its plate is turned and flipped. */
  slot: number;
  rot: number;
  flip: boolean;
  /** The cell pointed at, and how the plate would lie there. */
  aim: Cell | null;
  lie: Lie | null;
  /** Which welded cells are brushed down, by cell: the rest are brushed across. */
  down: Set<string>;
  /** Flawless seals in a row. */
  streak: number;
}
const same = (a: Cell | null, b: Cell): boolean => a !== null && a.x === b.x && a.y === b.y;
const key = (c: Cell): string => `${c.x},${c.y}`;
/** A plate's cells turned `rot` quarter turns, mirrored first when `flip`, from the corner of its box: what a weld's turn and flip mean. */
function turned(cells: readonly Cell[], rot: number, flip: boolean): Cell[] {
  let out = cells.map((c) => ({ x: flip ? -c.x : c.x, y: c.y }));
  for (let i = 0; i < rot; i++) out = out.map((c) => ({ x: -c.y, y: c.x }));
  const [mx, my] = [Math.min(...out.map((c) => c.x)), Math.min(...out.map((c) => c.y))];
  return out.map((c) => ({ x: c.x - mx, y: c.y - my }));
}

const hull = part<Hull>({
  name: "hull",
  state: () => ({ tray: [null, null, null], slot: 0, rot: 0, flip: false, aim: null, lie: null, down: new Set(), streak: 0 }),
  arrange(sheet, ctx) {
    const field = sheet.field({ pieces: false });
    const [width, rows] = [field.width, field.height];
    sheet.size(width, rows + 2.2);
    const slotAt = (i: number): number => 0.6 + i * ((width - 2.2) / 3) + (width - 2.2) / 6 - 0.5;
    SLOTS.forEach((id, i) => sheet.zone(id, { x: slotAt(i), y: rows + 0.6, spots: 1 }));
    sheet.zone(FLIP, { x: width - 1.2, y: rows + 0.6, spots: 1 });
    ctx.mark("cursor", { shape: "ring", places: [{ x: 0, y: 0 }], tone: "cream" });

    sheet.canvas("hull", {
      x: 0,
      y: 0,
      width,
      height: rows + 2.2,
      paint(pen, frame) {
        const s = ctx.state;
        /** One tile of a plate, its mark along its brushing. */
        const tile = (kind: number, across: boolean, x: number, y: number, size: number, alpha = 1): void => {
          pen.save();
          pen.translate(x, y);
          if (!across) pen.rotate(Math.PI / 2);
          frame.draw(pen, `plate-${kind}`, { x: 0, y: 0, size, alpha });
          pen.restore();
        };
        // The plates welded down.
        for (const p of ctx.scene.pieces) tile(p.kind ?? 1, !(p.at && s.down.has(key(p.at))), p.x, p.y, 0.96 * p.scale, p.alpha);

        // Where the plate in hand would lie: each cell an outline, amber where the rules would weld it.
        const hand = s.tray[s.slot];
        if (s.lie && hand) {
          pen.lineWidth = 0.07;
          pen.strokeStyle = frame.tone(s.lie.welds ? "amber" : "dim");
          for (const c of s.lie.cells) {
            if (s.lie.welds) tile(hand.kind, hand.across === (s.rot % 2 === 0), c.x + 0.5, c.y + 0.5, 0.9, 0.35);
            pen.beginPath();
            pen.roundRect(c.x + 0.08, c.y + 0.08, 0.84, 0.84, 0.12);
            pen.stroke();
          }
        }

        // The tray: each plate small, the one in hand turned as it will lie and framed.
        const unit = 0.3;
        s.tray.forEach((plate, i) => {
          if (!plate) return;
          const inHand = i === s.slot;
          const cells = inHand ? turned(plate.cells, s.rot, s.flip) : plate.cells;
          const across = inHand ? plate.across === (s.rot % 2 === 0) : plate.across;
          const [w, h] = [Math.max(...cells.map((c) => c.x)) + 1, Math.max(...cells.map((c) => c.y)) + 1];
          const [cx, cy] = [slotAt(i) + 0.5, rows + 1.1];
          for (const c of cells) tile(plate.kind, across, cx + (c.x + 0.5 - w / 2) * unit, cy + (c.y + 0.5 - h / 2) * unit, unit * 0.96, inHand ? 1 : 0.6);
          if (!inHand) return;
          pen.strokeStyle = frame.tone("amber");
          pen.lineWidth = 0.05;
          pen.beginPath();
          pen.roundRect(cx - 0.95, cy - 0.95, 1.9, 1.9, 0.2);
          pen.stroke();
        });
        // The flip: two arrows, one each way.
        const [fx, fy] = [width - 0.7, rows + 1.1];
        pen.strokeStyle = frame.tone("cream");
        pen.lineWidth = 0.05;
        pen.lineCap = pen.lineJoin = "round";
        pen.beginPath();
        for (const way of [-1, 1]) {
          pen.moveTo(fx - way * 0.06, fy + way * 0.12);
          pen.lineTo(fx + way * 0.3, fy + way * 0.12);
          pen.moveTo(fx + way * 0.18, fy + way * 0.02);
          pen.lineTo(fx + way * 0.3, fy + way * 0.12);
          pen.lineTo(fx + way * 0.18, fy + way * 0.22);
        }
        pen.stroke();
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    const cells = (event.fields.cells ?? []) as readonly Cell[];
    switch (event.event) {
      case "offered": {
        const slot = event.fields.slot as number;
        // A tray dealt whole, onto a hull with no plate on it, opens a round.
        if (slot === 0 && !ctx.scene.pieces.some((p) => !p.leaving) && s.tray.every((p) => p !== null)) {
          s.streak = 0;
          s.down = new Set();
        }
        s.tray[slot] = { kind: event.fields.kind as number, across: event.fields.across === true, cells };
        if (slot === s.slot) {
          s.rot = 0;
          s.flip = false;
          s.aim = s.lie = null;
        }
        return true;
      }
      case "weld":
        for (const c of cells) {
          if (event.fields.across === true) s.down.delete(key(c));
          else s.down.add(key(c));
        }
        s.lie = null;
        playback.changes();
        return true;
      case "widen":
        playback.changes();
        playback.mark({ shape: "ring", places: [event.fields.at as Cell], tone: "danger" });
        playback.callout("callout.widen", 1);
        return true;
      case "flawless":
        s.streak++;
        playback.changes();
        playback.mark({ shape: "span", places: cells, tone: "amber" });
        playback.callout("callout.flawless", 3 + s.streak);
        return true;
      case "seal":
        s.streak = 0;
        playback.changes();
        playback.mark({ shape: "span", places: cells, tone: "cream" });
        playback.callout(`callout.${RATINGS[event.fields.rating as number] ?? "gum"}`, 2);
        return true;
      default:
        return;
    }
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const aim = (at: Cell | null): void => {
      s.aim = at;
      const plate = s.tray[s.slot];
      s.lie = at && plate ? lieAt(moves, plate, s.slot, s.rot, s.flip, at) : null;
    };
    const take = (slot: number): void => {
      // A tap on the plate in hand turns it. A tap on another takes that one up, as it lies in the tray.
      if (slot === s.slot) s.rot = (s.rot + 1) % 4;
      else {
        s.slot = slot;
        s.rot = 0;
        s.flip = false;
      }
      aim(s.aim);
    };
    const flip = (): void => {
      s.flip = !s.flip;
      aim(s.aim);
    };
    switch (g.gesture) {
      case "point":
        if (g.by === "keys") ctx.mark("cursor", { shape: "ring", places: [g.at], tone: "cream" });
        if (!same(s.aim, g.at)) aim(g.at);
        return true;
      case "tap":
        // A tap on the cell aimed at welds the plate. A tap elsewhere aims there first, as a finger has no other way to.
        if (same(s.aim, g.at) && s.lie?.welds) moves.make({ move: "place", slot: s.slot, rot: s.rot, flip: s.flip, x: s.lie.x, y: s.lie.y });
        else aim(g.at);
        return true;
      case "pick":
        if (g.zone === FLIP) flip();
        else if (SLOTS.includes(g.zone)) take(SLOTS.indexOf(g.zone));
        else return false;
        return true;
      case "carry":
        // A plate dragged from the tray onto the hull is taken up and aimed where it was let go.
        if (!SLOTS.includes(g.zone)) return false;
        if (SLOTS.indexOf(g.zone) !== s.slot) take(SLOTS.indexOf(g.zone));
        aim(g.to);
        return true;
      case "hold":
        // By the keys, Shift with Enter turns the plate. A press that rests on a cell is still a tap.
        if (g.by !== "keys") return false;
        s.rot = (s.rot + 1) % 4;
        aim(s.aim ?? g.at);
        return true;
      case "swipe":
        // By the keys, the down arrow past the hull's foot takes up the next plate, and the left or right arrow past its side flips it.
        if (g.by !== "keys") return false;
        if (g.direction === "down") take((s.slot + 1) % SLOTS.length);
        else if (g.direction !== "up") flip();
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

/** How a plate would lie with the middle of its box on a cell, and whether the rules would weld it there. */
function lieAt(moves: Moves, plate: Offered, slot: number, rot: number, flip: boolean, at: Cell): Lie {
  const cells = turned(plate.cells, rot, flip);
  const [w, h] = [Math.max(...cells.map((c) => c.x)) + 1, Math.max(...cells.map((c) => c.y)) + 1];
  const [x, y] = [at.x - Math.floor((w - 1) / 2), at.y - Math.floor((h - 1) / 2)];
  return { x, y, cells: cells.map((c) => ({ x: c.x + x, y: c.y + y })), welds: moves.preview({ move: "place", slot, rot, flip, x, y }) !== null };
}

export default board(document, [hull]);
