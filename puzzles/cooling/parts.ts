// Cooling's rules: four stock parts and two of its own, for the rules no stock part gives. Every number and
// every declared setting is in puzzle.json, and only there.
//
// Aboard a ship the heat is the ship's: the host wires it in as the signal `level`, and the board stops moving the
// line itself.
import { around, groupsOf, lines, part, refill, rules, swap, type Cell, type Ctx, type SwapMove } from "@openseas/puzzle";
import document from "./puzzle.json" with { type: "json" };

/**
 * The special pieces. A charge clears the three by three around where it is swapped to, and a magnet
 * clears every piece of the kind it is swapped with. A special takes its cells first, so a line it cut
 * into clears as what is left of it: `clear` when that is still a line, `scrap` when it is not.
 */
const specials = part({
  name: "specials",
  rule: "a charge swapped clears everything around it, and a magnet swapped clears every piece of the kind it met",
  pieces: [{ id: "charge" }, { id: "magnet" }],
  events: [
    { id: "burst", description: "a charge cleared everything around it", fields: { at: "place", pieces: "places", together: "number", points: "points" }, changes: ["leave"], step: true },
    { id: "wipe", description: "a magnet cleared every piece of a kind", fields: { at: "place", pieces: "places", together: "number", points: "points" }, changes: ["leave"], step: true },
    { id: "scrap", description: "what a special left of a line cleared", fields: { pieces: "places", together: "number", points: "points" }, changes: ["leave"], step: true },
  ],
  hooks: {
    onMove: {
      // swap() has already traded the two. Everything the swap clears is one step, so it is found whole before any of it is reported.
      swap(ctx: Ctx, _seat, move: SwapMove) {
        const { board } = ctx;
        const key = (p: Cell): string => `${p.x},${p.y}`;
        const taken = new Set<string>();
        const take = (cells: readonly Cell[]): Cell[] => cells.filter((p) => !taken.has(key(p)) && Boolean(taken.add(key(p))));
        const ends = [move.a, move.b].sort((p, q) => p.x - q.x || p.y - q.y);
        const met = ends.map((at, i) => ({ at, piece: board.at(at)!, other: board.at(ends[1 - i]!)! }));
        const found: { event: string; at?: Cell; pieces: Cell[] }[] = [];
        for (const { at, piece } of met) if (piece.piece === "charge") found.push({ event: "burst", at, pieces: take(around(board, at, 1)) });
        for (const { at, piece, other } of met) {
          if (piece.piece !== "magnet") continue;
          const kind = other.piece === "kind" ? other.kind : undefined;
          found.push({ event: "wipe", at, pieces: take([at, ...board.places().filter((p) => kind !== undefined && board.at(p)?.piece === "kind" && board.at(p)!.kind === kind)]) });
        }
        const min = ctx.settings.lineMin as number;
        for (const group of groupsOf(board, min)) {
          const pieces = take(group);
          found.push({ event: pieces.length >= min ? "clear" : "scrap", pieces });
        }
        const reported = found.filter((f) => f.pieces.length > 0);
        for (const { event, at, pieces } of reported) {
          const fields = event === "clear" ? { pieces, size: pieces.length } : at ? { at, pieces } : { pieces };
          ctx.emit(event, { ...fields, together: reported.length }, (e) => pieces.forEach((p) => e.leave(p)));
        }
      },
    },
  },
});

/**
 * Heat, and slag. The heat is a line across the board that rises a little with every move and falls with
 * the points a move banks. Slag never lines up: it rides upward as the pieces above it clear, and comes
 * off, for a bonus, once it is above the line. Heat is kept in parts of a row small enough that a move's
 * rise and a point's fall are both whole numbers.
 *
 * Aboard a ship the line is the ship's heat. It comes in as the signal `level`, a number of rows, and a move
 * no longer moves it. The board answers a new level with the move after it, as a move answers its own points.
 */
const heat = part<never, { heat: number; waiting?: boolean }>({
  name: "heat",
  rule: "the heat rises with every move and falls with the points banked, and slag lifted above it comes off",
  pieces: [{ id: "slag" }],
  events: [
    { id: "lift", description: "slag above the heat came off", fields: { at: "place", together: "number", points: "points" }, changes: ["leave"], step: true },
    { id: "level", description: "the ship's heat came in", fields: { rows: "number" } },
  ],
  hooks: {
    onStart: (ctx) => ({ heat: (ctx.settings.heatStartRow as number) * (ctx.settings.heatRiseMoves as number) * (ctx.settings.heatFallPoints as number) }),
    onSignal: {
      level(ctx, signal: { value: number }) {
        if (!ctx.settings.shipHeat) return;
        ctx.emit("level", { rows: signal.value });
        return { heat: signal.value * (ctx.settings.heatRiseMoves as number) * (ctx.settings.heatFallPoints as number), waiting: true };
      },
    },
    onMoveEnd(ctx) {
      const s = ctx.settings as Record<string, number>;
      if (ctx.state.waiting) return { heat: ctx.state.heat };
      const row = s.heatRiseMoves! * s.heatFallPoints!;
      // Where the heat will stand if the move closes now, on what it has earned so far. The ship's heat stands where it was put.
      const next = ctx.settings.shipHeat ? ctx.state.heat : Math.max(s.heatLeastRow! * row, Math.min(ctx.board.height * row, ctx.state.heat + s.heatFallPoints! - ctx.pending * s.heatRiseMoves!));
      const line = ctx.board.height - Math.floor(next / row);
      const lifted = ctx.board.places().filter((p) => p.y < line && ctx.board.at(p)?.piece === "slag");
      for (const at of lifted) ctx.emit("lift", { at, together: lifted.length }, (e) => e.leave(at));
      // Slag coming off sets the cascade going, and this is asked again. The heat moves only once nothing more comes off.
      return lifted.length > 0 ? undefined : { heat: next };
    },
  },
});

export default rules(
  document,
  [
    swap({ along: "row", alike: true }),
    specials,
    lines(),
    // A swap that clears nothing is still a move here, a setup for the next, so the deal asks only for a settled board.
    refill({ check: "settled", mix: [{ piece: "charge", permille: "chargePermille" }, { piece: "magnet", permille: "magnetPermille" }, { piece: "slag", permille: "slagPermille" }] }),
    heat,
  ],
  // Whatever clears together in one step multiplies by how many did: the planned double is the skill.
  { pointsFor: (event, paid) => paid * ((event.fields.together as number | undefined) ?? 1) },
);
