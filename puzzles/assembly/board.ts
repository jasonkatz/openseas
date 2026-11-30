// Assembly's board: the stock grid and one part of its own, the yard. The bay's parts are drawn by the SDK from
// skin.json. The tray is a zone under the bay, a slot a blueprint, each painted small from the same drawings by what
// the rules say it wants. A part swaps by a drag onto any of its eight neighbours, or a tap on it and then on the
// neighbour. A blueprint is picked by a tap and fitted by a tap on the bay, or carried there in one drag, and the
// cells it would cover are framed: the board asks the rules whether it fits, and never works a fit out. Every word
// is in words.json.
import { board, grid, part, type Cell, type Moves } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

/** The parts a blueprint asks for, by the field of the `print` event that lists where each goes. */
const WANTS = [
  ["panels", "panel"],
  ["girders", "girder"],
  ["struts", "strut"],
  ["cables", "cable"],
] as const;
const TRAY = "tray";
/** A blueprint in the tray: its box, and the part it wants on each cell of it. */
interface Print { readonly width: number; readonly height: number; readonly parts: readonly { x: number; y: number; piece: string }[] }
interface Yard {
  tray: (Print | null)[];
  /** The part held for a swap, and the slot of the blueprint in hand. */
  held: Cell | null;
  slot: number | null;
  /** Fits made with no swap between. */
  chain: number;
}
const same = (a: Cell | null, b: Cell): boolean => a !== null && a.x === b.x && a.y === b.y;

const yard = part<Yard>({
  name: "yard",
  state: () => ({ tray: [], held: null, slot: null, chain: 0 }),
  arrange(sheet, ctx) {
    const field = sheet.field();
    const slots = Number(ctx.settings.traySize ?? 6);
    const left = (field.width - slots) / 2;
    sheet.size(Math.max(field.width, slots), field.height + 1.2);
    sheet.zone(TRAY, { x: Math.max(0, left), y: field.height + 0.1, spots: slots });
    ctx.mark("cursor", { shape: "ring", places: [{ x: 0, y: 0 }], tone: "cream" });
    sheet.canvas("tray", {
      x: 0,
      y: field.height,
      width: Math.max(field.width, slots),
      height: 1.2,
      paint(pen, frame) {
        ctx.state.tray.forEach((print, i) => {
          const [cx, cy] = [Math.max(0, left) + i + 0.5, 0.6];
          if (print) {
            // A blueprint is its parts, small, in the places of its box.
            const unit = Math.min(0.3, 0.84 / Math.max(print.width, print.height));
            for (const p of print.parts) frame.draw(pen, p.piece, { x: cx + (p.x - (print.width - 1) / 2) * unit, y: cy + (p.y - (print.height - 1) / 2) * unit, size: unit * 0.94 });
          }
          if (ctx.state.slot !== i) return;
          pen.strokeStyle = frame.tone("amber");
          pen.lineWidth = 0.06;
          pen.beginPath();
          pen.roundRect(cx - 0.46, cy - 0.46, 0.92, 0.92, 0.14);
          pen.stroke();
        });
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    switch (event.event) {
      case "deal":
        s.tray = [];
        s.held = s.slot = null;
        s.chain = 0;
        return;
      case "print": {
        const parts = WANTS.flatMap(([field, piece]) => ((event.fields[field] as readonly Cell[] | undefined) ?? []).map((c) => ({ x: c.x, y: c.y, piece })));
        s.tray[event.fields.slot as number] = { width: Math.max(...parts.map((p) => p.x)) + 1, height: Math.max(...parts.map((p) => p.y)) + 1, parts };
        return true;
      }
      case "swap":
        s.chain = 0;
        return;
      case "fit": {
        const taken = event.changes.flatMap((c) => (c.change === "leave" ? [c.at] : []));
        playback.changes();
        playback.mark({ shape: "ring", places: taken, tone: "amber" });
        s.chain++;
        // A chain is called out from its second fit, bigger each time, and a fit of five parts by its own name.
        if (s.chain >= 2) playback.callout("callout.chain", s.chain + 1);
        else if ((event.fields.parts as number) >= 5) playback.callout("callout.big", 2);
        // The slot is empty until its next blueprint comes.
        s.tray[event.fields.slot as number] = null;
        s.slot = null;
        ctx.mark("fit", null);
        return true;
      }
      default:
        return;
    }
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const field = ctx.scene.field;
    if (!field) return false;
    /** Where a blueprint's box goes with its middle on a cell, kept on the bay. */
    const boxAt = (print: Print, on: Cell): Cell => ({
      x: Math.max(0, Math.min(field.width - print.width, on.x - Math.floor((print.width - 1) / 2))),
      y: Math.max(0, Math.min(field.height - print.height, on.y - Math.floor((print.height - 1) / 2))),
    });
    const fitMove = (slot: number, at: Cell) => ({ move: "fit", slot, at });
    /** Frames the cells a blueprint would cover: amber where the rules would take the fit, dim where they would not. */
    const show = (slot: number | null, at: Cell | null): void => {
      const print = slot === null ? null : s.tray[slot];
      if (!print || !at || slot === null) return ctx.mark("fit", null);
      const fits = moves.preview(fitMove(slot, at)) !== null;
      ctx.mark("fit", { shape: "ring", places: print.parts.map((p) => ({ x: at.x + p.x, y: at.y + p.y })), tone: fits ? "amber" : "dim", dash: !fits });
    };
    const hold = (at: Cell | null): void => {
      s.held = at;
      ctx.mark("held", at ? { shape: "ring", places: [at], tone: "amber" } : null);
    };
    const take = (slot: number | null): void => {
      s.slot = slot;
      hold(null);
      show(null, null);
    };
    const swap = (a: Cell, b: Cell): void => {
      hold(null);
      moves.make({ move: "swap", a, b });
    };
    const fit = (slot: number, at: Cell): void => {
      show(null, null);
      moves.make(fitMove(slot, at));
    };
    /** One step from a cell toward another: a neighbour, on a side or through a corner. */
    const toward = (a: Cell, b: Cell): Cell => ({ x: a.x + Math.sign(b.x - a.x), y: a.y + Math.sign(b.y - a.y) });
    const centred = (on: Cell): Cell | null => (s.slot !== null && s.tray[s.slot] ? boxAt(s.tray[s.slot]!, on) : null);

    switch (g.gesture) {
      case "point":
        if (g.by === "keys") {
          ctx.mark("cursor", { shape: "ring", places: [g.at], tone: "cream" });
          // By the keys a blueprint's box has its top left at the cursor.
          show(s.slot, s.slot === null ? null : g.at);
        } else show(s.slot, centred(g.at));
        return true;
      case "tap":
        if (s.slot !== null) fit(s.slot, g.by === "keys" ? g.at : (centred(g.at) ?? g.at));
        else if (s.held && !same(s.held, g.at)) swap(s.held, g.at);
        else hold(s.held ? null : g.at);
        return true;
      case "drag":
        // A drag from a part swaps it with the neighbour the drag went toward.
        take(null);
        swap(g.from, toward(g.from, g.to));
        return true;
      case "pick":
        if (g.zone !== TRAY) return false;
        take(s.slot === g.spot || !s.tray[g.spot] ? null : g.spot);
        return true;
      case "carry": {
        if (g.zone !== TRAY) return false;
        const print = s.tray[g.spot];
        take(null);
        if (print) fit(g.spot, boxAt(print, g.to));
        return true;
      }
      case "hold": {
        // By the keys, Shift with Enter fits here the blueprint in hand, or else the first in the tray that fits.
        if (g.by !== "keys") return false;
        const slot = s.slot ?? firstFit(moves, s.tray.length, g.at);
        if (slot !== null) fit(slot, g.at);
        return true;
      }
      case "swipe":
        // A drag is read when it is let go, so it may go through a corner. The down arrow past the bay's foot picks the next blueprint.
        if (g.by !== "keys") return false;
        if (g.direction === "down") take(s.slot === null ? 0 : s.slot + 1 < s.tray.length ? s.slot + 1 : null);
        return true;
      case "cancel":
        take(null);
        return true;
      case "leave":
        show(null, null);
        return true;
      default:
        return true;
    }
  },

  rest(time, ctx) {
    if (ctx.hinted) ctx.mark("hint", { shape: "ring", places: ctx.hinted, tone: "cream", alpha: 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

/** The first slot of the tray whose blueprint the rules would fit with its box's top left on a cell. */
function firstFit(moves: Moves, slots: number, at: Cell): number | null {
  for (let slot = 0; slot < slots; slot++) if (moves.preview({ move: "fit", slot, at }) !== null) return slot;
  return null;
}

export default board(document, [grid(), yard]);
