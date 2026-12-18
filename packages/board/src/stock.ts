// The stock board parts (ADR 0109 decision 9): what puzzles share, each built when a puzzle first needs it. Today:
// the grid a document's board is, the two ways a move of one or two places is made, and a gauge as a row of pips.
// The stock board is the grid and a gesture, chosen from the document, and it draws every project that brings no
// board file.
import type { AnyMove, Cell, Document, MoveDecl } from "@openseas/puzzle";
import { board, part } from "./board.js";
import type { BoardDef, BoardPart, Ctx, Moves } from "./types.js";

const same = (a: Cell | null, b: Cell): boolean => a !== null && a.x === b.x && a.y === b.y;

/** The document's board as a grid, filling the sheet. */
export const grid = (): BoardPart =>
  part({
    name: "grid",
    arrange(sheet) {
      const field = sheet.field();
      sheet.size(field.x + field.width, field.y + field.height);
    },
  });

/**
 * The move a board makes from places: the one named, or else the document's first whose fields are all places,
 * as many of them as asked for.
 */
export function placesMove(doc: Document, places: 1 | 2, named?: string): { move: MoveDecl; fields: string[] } | null {
  for (const move of doc.moves) {
    const fields = Object.keys(move.fields);
    if (named !== undefined ? move.id !== named : fields.length !== places) continue;
    if (fields.length !== places || fields.some((f) => move.fields[f] !== "place")) continue;
    return { move, fields };
  }
  return null;
}
const moveOf = (made: { move: MoveDecl; fields: string[] }, cells: readonly Cell[]): AnyMove => Object.fromEntries([["move", made.move.id], ...made.fields.map((f, i) => [f, cells[i]])]) as AnyMove;

/** The marks both stock gestures draw: where the keys are, what is picked, and what a hint points at. */
function marks(ctx: Ctx<{ picked: Cell | null }>, moves: Moves | null): void {
  if (moves) ctx.mark("cursor", { shape: "ring", places: [moves.cursor], tone: "cream" });
  ctx.mark("picked", ctx.state.picked ? { shape: "ring", places: [ctx.state.picked], tone: "amber" } : null);
}
const hinting = (_time: number, ctx: Ctx<{ picked: Cell | null }>): void => {
  if (ctx.hinted) ctx.mark("hinted", { shape: "ring", places: ctx.hinted, tone: "dim", dash: true });
};

/**
 * A move of two places: a drag from one to the other, or a tap on each. By the keys: Enter picks the place under
 * the cursor, and an arrow then makes the move that way.
 */
export const drag = (move?: string): BoardPart<{ picked: Cell | null }> =>
  part<{ picked: Cell | null }>({
    name: "drag",
    state: () => ({ picked: null }),
    arrange(_sheet, ctx) {
      ctx.mark("cursor", { shape: "ring", places: [{ x: 0, y: 0 }], tone: "cream" });
    },
    touch(g, moves, ctx) {
      const made = placesMove(ctx.document, 2, move);
      if (!made) return false;
      const make = (a: Cell, b: Cell): void => {
        ctx.state.picked = null;
        moves.make(moveOf(made, [a, b]));
      };
      const picked = ctx.state.picked;
      if (g.gesture === "drag") make(g.from, g.to);
      else if (g.gesture === "tap") {
        if (picked && !same(picked, g.at)) make(picked, g.at);
        else ctx.state.picked = picked ? null : g.at;
      } else if (g.gesture === "point" && g.by === "keys") {
        if (picked) make(picked, g.at);
      } else if (g.gesture === "cancel") ctx.state.picked = null;
      else return false;
      marks(ctx, moves);
      return true;
    },
    rest: hinting,
  });

/** A move of one place: a tap on it. By the keys: Enter at the cursor. */
export const tap = (move?: string): BoardPart<{ picked: Cell | null }> =>
  part<{ picked: Cell | null }>({
    name: "tap",
    state: () => ({ picked: null }),
    arrange(_sheet, ctx) {
      ctx.mark("cursor", { shape: "ring", places: [{ x: 0, y: 0 }], tone: "cream" });
    },
    touch(g, moves, ctx) {
      const made = placesMove(ctx.document, 1, move);
      if (!made) return false;
      if (g.gesture === "tap") moves.make(moveOf(made, [g.at]));
      else if (g.gesture === "drag") moves.make(moveOf(made, [g.to]));
      else if (!(g.gesture === "point" && g.by === "keys")) return false;
      marks(ctx, moves);
      return true;
    },
    rest: hinting,
  });

/**
 * One of the document's gauges, in a strip of its own above the board: a pip for each it could hold, and a filled
 * one for each it does, so it reads without colour. It follows the gauge from what each event sets, and claims no
 * event. It stands after the part that places the field, and moves the field down a row.
 */
export const gauge = (id: string): BoardPart<{ value: number; most: number }> =>
  part<{ value: number; most: number }>({
    name: `gauge-${id}`,
    state: () => ({ value: 0, most: 0 }),
    arrange(sheet, ctx) {
      const decl = ctx.document.gauges.find((g) => g.id === id);
      const most = decl?.most;
      ctx.state.most = typeof most === "number" ? most : Number(ctx.settings[most ?? ""] ?? ctx.document.settings.find((s) => s.id === most)?.default ?? 0);
      const field = sheet.field();
      const row = field.y;
      sheet.field({ y: row + 1 });
      sheet.size(Math.max(ctx.scene.sheet.width, field.x + field.width), ctx.scene.sheet.height + 1);
      sheet.canvas(`gauge-${id}`, {
        x: field.x,
        y: row,
        width: field.width,
        height: 1,
        paint(pen, frame) {
          const { value, most: pips } = ctx.state;
          const gap = Math.min(0.6, frame.width / Math.max(1, pips));
          for (let i = 0; i < pips; i++) {
            const x = frame.width / 2 + (i - (pips - 1) / 2) * gap;
            pen.beginPath();
            pen.arc(x, 0.5, 0.17, 0, Math.PI * 2);
            if (i < value) {
              pen.fillStyle = frame.tone("amber");
              pen.fill();
            } else {
              pen.lineWidth = 0.05;
              pen.strokeStyle = frame.tone("dim");
              pen.stroke();
            }
          }
        },
      });
    },
    play(event, _playback, ctx) {
      for (const set of event.sets ?? []) if (set.id === id) ctx.state.value = set.value;
    },
  });

/**
 * A move that takes a piece from a zone: a carry from its spot to a place, or a pick of the spot and then a tap on
 * the place. By the keys: a digit picks the spot, and Enter sets it down at the cursor. A move of one place is made
 * by the pick alone. It is for a move whose first place is a spot of a zone the player takes from.
 */
export const carry = (move: string): BoardPart<{ picked: { zone: string; spot: number } | null }> =>
  part({
    name: `carry:${move}`,
    state: (): { picked: { zone: string; spot: number } | null } => ({ picked: null }),
    touch(g, moves, ctx) {
      const decl = ctx.document.moves.find((m) => m.id === move);
      const fields = decl ? Object.keys(decl.fields) : [];
      if (!decl || fields.length < 1 || fields.length > 2 || fields.some((f) => decl.fields[f] !== "place")) return false;
      const takes = (zone: string): boolean => ctx.document.zones.some((z) => z.id === zone && z.player === "takes");
      const make = (from: { zone: string; spot: number }, to?: Cell): void => {
        ctx.state.picked = null;
        moves.make(Object.fromEntries([["move", move], [fields[0]!, from], ...(to ? [[fields[1]!, to]] : [])]) as AnyMove);
      };
      if (g.gesture === "carry" && fields.length === 2 && takes(g.zone)) make({ zone: g.zone, spot: g.spot }, g.to);
      else if (g.gesture === "pick" && takes(g.zone)) {
        if (fields.length === 1) make({ zone: g.zone, spot: g.spot });
        // A second pick of the same spot lets it go.
        else ctx.state.picked = ctx.state.picked?.zone === g.zone && ctx.state.picked.spot === g.spot ? null : { zone: g.zone, spot: g.spot };
      } else if (g.gesture === "tap" && ctx.state.picked) make(ctx.state.picked, g.at);
      else if (g.gesture === "cancel" && ctx.state.picked) ctx.state.picked = null;
      else return false;
      return true;
    },
    rest(_time, ctx) {
      // What is picked stands a little larger in its spot.
      for (const z of ctx.document.zones) ctx.zone(z.id).forEach((p, spot) => p && (p.scale = ctx.state.picked?.zone === z.id && ctx.state.picked.spot === spot ? 1.18 : 1));
    },
  });

/**
 * The stock board: the document's board as a grid, and the first move a place or two can make, made by a tap or a
 * drag. A move of another shape has no stock gesture yet, and the stock board then takes no move.
 */
export function stockBoard(document: object): BoardDef {
  const doc = document as Document;
  const first = doc.moves.find((m) => {
    const fields = Object.keys(m.fields);
    return fields.length >= 1 && fields.length <= 2 && fields.every((f) => m.fields[f] === "place");
  });
  const gesture = first ? [Object.keys(first.fields).length === 2 ? drag(first.id) : tap(first.id)] : [];
  // Where the player takes from a zone, a move of places may start on a spot: the carry is tried first, and takes only what begins in a zone.
  const taking = first && doc.zones.some((z) => z.player === "takes") ? [carry(first.id)] : [];
  return board(document, [grid(), ...taking, ...gesture]);
}
