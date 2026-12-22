// What the loop runs of milestone 6 (ADR 0173): zones, bounds, controls and the signals a puzzle gives.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { UNSEEN, budget, controls, defineRules, documentProblem, expand, grid, lines, play, press, puzzle, read, refill, replay, seenAfter, seenEmpty, start, swap, view, zonesAfter, type AnyMove, type Cell, type Document, type Puzzle, type Round, type SeenZones, type Spot } from "../src/index.js";

const base = JSON.parse(expand(puzzle("swap", { board: grid(3, 3), pieces: 4, parts: [swap(), lines(3), refill()], ends: budget(6) }))) as Document;
type Move = { move: "set"; from: Spot; to: Cell } | { move: "stow"; from: Cell; to: Spot } | { move: "skip" };

/** A tray of two the player takes from, a deck of three nobody sees that fills it, and a board to set pieces on. */
const document = (change: (d: Document) => void = () => {}): Document => {
  const d: Document = {
    ...structuredClone(base),
    id: "tray",
    payouts: [],
    multipliers: [],
    texts: [],
    zones: [
      { id: "tray", holds: 2, player: "takes" },
      { id: "deck", holds: "deckSize", player: "watches", seenBy: "nobody" },
      { id: "vault", holds: 1, player: "takes" },
    ],
    settings: [...base.settings, { id: "deckSize", type: "whole", default: 3, description: "how many the deck holds", group: "deal" }, { id: "most", type: "whole", default: 1, min: 0, max: 9, description: "the most a kind may be", group: "deal" }],
    deal: { draws: [{ id: "kinds", description: "the kind of each piece", gives: "kind", by: "even", when: "start", reads: ["kinds"] }], checks: [], bounds: [] },
    layers: [{ id: "locked", rule: "a vault", brings: { zones: ["vault"], controls: ["crack"], signals: ["cracked"] } }],
    ladder: [{ stage: "first", adds: [] }, { stage: "second", adds: ["locked"] }],
    moves: [
      { id: "set", description: "set a piece of the tray on the board", gesture: "drag", fields: { from: "place", to: "place" } },
      { id: "stow", description: "put a piece of the board back in the tray", gesture: "drag", fields: { from: "place", to: "place" } },
      { id: "skip", description: "give the tray up for a new one", gesture: "tap", fields: {} },
    ],
    controls: [{ id: "skip", move: "skip", key: "K" }, { id: "mode", move: "none", key: "M" }, { id: "crack", move: "skip", key: "X" }],
    events: [
      { id: "dealt", description: "the deck and the tray were filled", fields: {}, changes: ["arrive", "leave", "travel", "change"] },
      { id: "set", description: "a piece was set", fields: {}, changes: ["arrive", "leave", "travel", "change"] },
    ],
    signals: {
      in: [],
      out: [
        { id: "onBoard", description: "how many pieces stand on the board", type: "number", when: "on-change", min: 0, max: 9 },
        { id: "sets", description: "how many pieces were set", type: "number", when: "sampled" },
        { id: "full", description: "whether the board was filled", type: "flag", when: "at-end" },
        { id: "cracked", description: "whether the vault was opened", type: "flag", when: "on-change" },
      ],
    },
  };
  for (const k of ["streak", "moment", "evaluation"] as const) delete d[k];
  change(d);
  return d;
};
const rules = defineRules<Move, number>({
  onStart(ctx) {
    ctx.emit("dealt", {}, (e) => {
      for (let spot = 0; spot < 3; spot++) e.arrive({ zone: "deck", spot }, { piece: "piece", kind: ctx.draw("kinds").even(4) });
      for (let spot = 0; spot < 2; spot++) e.arrive({ zone: "tray", spot }, { piece: "piece", kind: ctx.draw("kinds").even(4) });
      e.signal("onBoard", 0).signal("sets", 0);
    });
    return 0;
  },
  canMove: (v, move) => (move.move === "set" && !v.zone("tray")[move.from.spot] ? "reason.empty" : move.move === "stow" && (!v.board.at(move.from) || v.zone("tray")[move.to.spot]) ? "reason.empty" : null),
  onMove(ctx, _seat, move) {
    const count = ctx.board.places().filter((p) => ctx.board.at(p)).length;
    if (move.move === "set") {
      const piece = ctx.zone("tray")[move.from.spot]!;
      const next = ctx.zone("deck").findIndex(Boolean);
      ctx.emit("set", {}, (e) => {
        e.arrive(move.to, { piece: piece.piece, kind: piece.kind! }, move.from);
        // The deck's next piece comes to the spot the tray just gave up: one event, lifted before it is set down.
        if (next >= 0) e.travel({ zone: "deck", spot: next }, move.from);
        e.signal("onBoard", count + 1).signal("sets", ctx.state + 1).signal("full", count + 1 === 9);
      });
      return ctx.state + 1;
    }
    if (move.move === "stow") return void ctx.emit("set", {}, (e) => e.leave(move.from, move.to).change(move.to, { state: "stowed" }).signal("onBoard", count - 1));
    ctx.emit("set", {}, (e) => {
      ctx.zone("tray").forEach((p, spot) => p && e.leave({ zone: "tray", spot }));
      for (let spot = 0; spot < 2; spot++) e.arrive({ zone: "tray", spot }, { piece: "piece", kind: ctx.draw("kinds").even(4) });
    });
  },
});
const game = (change?: (d: Document) => void): Puzzle<Move> => ({ document: document(change), rules });
const tray = (spot: number): Spot => ({ zone: "tray", spot });

describe("zones", () => {
  it("is a valid document", () => expect(documentProblem(document())).toBeNull());

  it("holds a zone spot by spot, sized by its number or its setting, and only at a stage that has it", () => {
    const r = read(start(game(), { seed: 1, stage: "first" }));
    expect(Object.keys(r.zones)).toEqual(["tray", "deck"]);
    expect(r.zones.tray!.map((p) => p?.piece)).toEqual(["piece", "piece"]);
    expect(read(start(game(), { seed: 1, settings: { deckSize: 5 }, stage: "first" })).zones.deck).toHaveLength(5);
    expect(Object.keys(read(start(game(), { seed: 1 })).zones)).toEqual(["tray", "deck", "vault"]);
    expect(() => view(start(game(), { seed: 1, stage: "first" })).zone("vault")).toThrow(/belongs to the layer locked/);
  });

  it("takes a piece from a spot onto the board with its id, and moves one from spot to spot on the same event", () => {
    const a = start(game(), { seed: 2 });
    const [first] = read(a).zones.tray!;
    const b = play(a, { move: "set", from: tray(0), to: { x: 1, y: 1 } });
    expect(b.last.refused).toBeNull();
    expect(read(b).board[1]![1]).toEqual(first);
    expect(read(b).zones.tray![0]).not.toBeNull();
    expect(read(b).zones.deck!.filter(Boolean)).toHaveLength(2);
    const back = play(b, { move: "stow", from: { x: 1, y: 1 }, to: tray(0) });
    expect(back.last.refused).toBe("reason.empty");
  });

  it("puts a piece of the board in a spot, where it is changed as any piece is", () => {
    let r = start(game(), { seed: 3 });
    r = play(r, { move: "set", from: tray(0), to: { x: 0, y: 0 } });
    r = play(r, { move: "set", from: tray(1), to: { x: 2, y: 2 } });
    r = play(r, { move: "set", from: tray(0), to: { x: 1, y: 0 } });
    // The deck is dry, so this set leaves its spot of the tray empty.
    r = play(r, { move: "set", from: tray(0), to: { x: 2, y: 0 } });
    const stood = read(r).board[0]![0]!;
    r = play(r, { move: "stow", from: { x: 0, y: 0 }, to: tray(0) });
    expect(read(r).board[0]![0]).toBeNull();
    expect(read(r).zones.tray![0]).toEqual({ ...stood, state: "stowed" });
  });

  it("shows a zone nobody sees by its pieces' ids alone: in a reading, to a question and on an event", () => {
    const r = start(game(), { seed: 4 });
    expect(read(r).zones.deck!.every((p) => p!.piece === UNSEEN && p!.kind === undefined)).toBe(true);
    expect(view(r).zone("deck").every((p) => p!.piece === UNSEEN)).toBe(true);
    const dealt = r.last.events[0]!.spots!;
    expect(dealt.filter((c) => c.change === "arrive" && c.at.zone === "deck").every((c) => "piece" in c && c.piece.piece === UNSEEN)).toBe(true);
    // Come into the tray, it is seen: the event that moves it says what it is.
    const moved = play(r, { move: "set", from: tray(0), to: { x: 0, y: 0 } }).last.events[0]!.spots!.find((c) => c.change === "travel")!;
    expect("piece" in moved && moved.piece.piece).toBe("piece");
  });

  it("refuses a move that names a spot outside a zone, in a zone the player only watches, or in one the stage lacks", () => {
    const r = start(game(), { seed: 5, stage: "first" });
    for (const from of [tray(2), tray(-1), { zone: "deck", spot: 0 }, { zone: "vault", spot: 0 }, { zone: "nowhere", spot: 0 }]) expect(play(r, { move: "set", from, to: { x: 0, y: 0 } }).last.refused).toBe("reason.off_board");
  });

  it("refuses an event that overfills a spot, empties an empty one, or names a spot a zone does not have", () => {
    const bad = (onStart: (e: any) => void, stage?: string): (() => unknown) => () => start({ document: document(), rules: { ...rules, onStart: (ctx) => void ctx.emit("dealt", {}, onStart) } }, { seed: 1, ...(stage ? { stage } : {}) });
    const piece = { piece: "piece" };
    expect(bad((e) => e.arrive(tray(0), piece).arrive(tray(0), piece))).toThrow(/which is taken/);
    expect(bad((e) => e.leave(tray(0)))).toThrow(/no piece is there/);
    expect(bad((e) => e.arrive(tray(2), piece))).toThrow(/which holds 2/);
    expect(bad((e) => e.arrive({ zone: "hold", spot: 0 }, piece))).toThrow(/which the puzzle does not have/);
    expect(bad((e) => e.arrive({ zone: "vault", spot: 0 }, piece), "first")).toThrow(/belongs to the layer locked/);
    expect(bad((e) => e.arrive(tray(0), piece).travel(tray(0), { x: 0, y: 0 }))).toThrow(/between the board and a zone/);
    expect(bad((e) => e.leave({ x: 0, y: 0 }, tray(0)))).toThrow(/no piece is there/);
  });

  it("is drawn from events alone: a screen that applies each event holds what the round holds", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 500 }), fc.array(fc.tuple(fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 1 }), fc.integer({ min: 0, max: 8 })), { maxLength: 6 }), (seed, picks) => {
        let round: Round<Move> = start(game(), { seed });
        let board = seenEmpty(3, 3);
        let zones: SeenZones = { tray: [null, null], deck: [null, null, null], vault: [null] };
        const see = (r: Round<Move>): void => {
          for (const e of r.last.events) {
            zones = zonesAfter(zones, e, board, ["deck"]);
            board = seenAfter(board, e);
          }
          expect(zones).toEqual(read(r).zones);
          expect(board).toEqual(read(r).board);
        };
        see(round);
        for (const [kind, spot, cell] of picks) {
          const at = { x: cell % 3, y: Math.floor(cell / 3) };
          const move: Move = kind === 0 ? { move: "set", from: tray(spot), to: at } : kind === 1 ? { move: "stow", from: at, to: tray(spot) } : { move: "skip" };
          const next = play(round, move);
          if (next.last.refused) continue;
          see((round = next));
        }
        // The same seed, settings and log always make the same round (ADR 0003).
        expect(read(replay(game(), String(seed), {}, round.log))).toEqual(read(round));
      }),
      { numRuns: 200 },
    );
  });
});

describe("bounds", () => {
  it("holds what a capped draw gives evenly to its setting, and to the least of several", () => {
    const kinds = (p: Puzzle<Move>, settings: Record<string, number> = {}): number[] => Array.from({ length: 40 }, (_, seed) => read(start(p, { seed, settings })).zones.tray!.map((x) => x!.kind!)).flat();
    expect(Math.max(...kinds(game()))).toBe(3);
    const capped = game((d) => d.deal.bounds.push({ setting: "most", caps: "kinds" }));
    expect(new Set(kinds(capped))).toEqual(new Set([0, 1]));
    expect(new Set(kinds(capped, { most: 2 }))).toEqual(new Set([0, 1, 2]));
    expect(new Set(kinds(capped, { most: 0 }))).toEqual(new Set([0]));
    // A cap above what the draw could give changes nothing: the same seed deals the same pieces.
    expect(kinds(capped, { most: 9 })).toEqual(kinds(game()));
    expect(Math.max(...kinds(game((d) => d.deal.bounds.push({ setting: "most", caps: "kinds" }, { setting: "deckSize", caps: "kinds" }))))).toBe(1);
  });

  it("is refused on a draw that gives from a bag or a list", () => {
    expect(documentProblem(document((d) => (d.deal.draws[0]!.by = "bag", d.deal.bounds.push({ setting: "most", caps: "kinds" }))))).toMatch(/gives from a bag, and has no number to cap/);
  });
});

describe("controls", () => {
  it("makes its move as a move is made, and is listed only at a stage that has it", () => {
    const r = start(game(), { seed: 7, stage: "first" });
    expect(controls(r).map((c) => c.id)).toEqual(["skip", "mode"]);
    expect(controls(start(game(), { seed: 7 })).map((c) => c.id)).toEqual(["skip", "mode", "crack"]);
    const pressed = press(r, "skip");
    expect(pressed.log).toEqual([{ at: 0, move: { move: "skip" } }]);
    expect(read(pressed)).toEqual(read(play(r, { move: "skip" })));
    expect(press(r, "crack").last.refused).toBe("reason.unknown_move");
    expect(() => press(r, "mode")).toThrow(/is a switch/);
    expect(() => press(r, "nothing")).toThrow(/has no control nothing/);
  });

  it("makes only a move that carries nothing", () => {
    expect(documentProblem(document((d) => (d.moves[2]!.fields = { lane: "number" })))).toMatch(/carries lane, and a control gives a move nothing to carry/);
  });
});

describe("signals out", () => {
  it("flows on change when its value changes, at the end once, and is read when it is sampled", () => {
    let r = start(game(), { seed: 8 });
    expect(r.last.out).toEqual([{ signal: "onBoard", value: 0 }]);
    expect(read(r).signals).toEqual({ onBoard: 0, sets: 0, full: null, cracked: null });
    r = play(r, { move: "set", from: tray(0), to: { x: 0, y: 0 } });
    expect(r.last.out).toEqual([{ signal: "onBoard", value: 1 }]);
    expect(r.last.events[0]!.signals).toEqual([{ id: "onBoard", value: 1 }, { id: "sets", value: 1 }, { id: "full", value: false }]);
    expect(read(r).signals.sets).toBe(1);
    // A move that leaves it where it stood sends nothing.
    expect(press(r, "skip").last.out).toEqual([]);
    for (let i = 1; i < 4; i++) r = play(r, { move: "set", from: tray(0), to: { x: i - 1, y: 1 } });
    r = play(r, { move: "set", from: tray(1), to: { x: 0, y: 2 } });
    expect(r.last.out).toEqual([{ signal: "onBoard", value: 5 }]);
    // The round's last move changes nothing on the board: only what flows at the end does.
    r = press(r, "skip");
    expect(read(r).ended).not.toBeNull();
    expect(r.last.out).toEqual([{ signal: "full", value: false }]);
    expect(play(r, { move: "skip" }).last.out).toEqual([]);
  });

  it("refuses a value outside what the signal declares, one that is no signal out, and one the stage lacks", () => {
    const bad = (onStart: (e: any) => void, stage?: string): (() => unknown) => () => start({ document: document(), rules: { ...rules, onStart: (ctx) => void ctx.emit("dealt", {}, onStart) } }, { seed: 1, ...(stage ? { stage } : {}) });
    expect(bad((e) => e.signal("onBoard", 10))).toThrow(/not a whole number from 0 to 9/);
    expect(bad((e) => e.signal("onBoard", true))).toThrow(/not a whole number/);
    expect(bad((e) => e.signal("full", 1))).toThrow(/not a flag/);
    expect(bad((e) => e.signal("pace", 1))).toThrow(/no signal out of the puzzle/);
    expect(bad((e) => e.signal("cracked", true), "first")).toThrow(/belongs to the layer locked/);
  });
});
