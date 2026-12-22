// Zones and controls on a board (ADR 0173): what a round holds in its zones is drawn from its events, a control is a
// button that makes its move, and a puzzle that declares either is played with it whatever draws its board.
import { describe, expect, it } from "vitest";
import { budget, defineRules, expand, grid as gridOf, lines, play, puzzle, read, refill, start, swap, type AnyMove, type Cell, type Document, type Puzzle, type Round, type Spot } from "@openseas/puzzle";
import { mount, paintScene, settle, stockBoard, type Mounted, type Pen, type Skin } from "../src/index.js";

const base = JSON.parse(expand(puzzle("swap", { board: gridOf(3, 3), pieces: 4, parts: [swap(), lines(3), refill()], ends: budget(9) }))) as Document;
type Move = { move: "set"; from: Spot; to: Cell } | { move: "skip" };
const document: Document = {
  ...base,
  id: "tray",
  payouts: [],
  multipliers: [],
  texts: [],
  zones: [{ id: "tray", holds: 2, player: "takes" }, { id: "deck", holds: 2, player: "watches", seenBy: "nobody" }, { id: "vault", holds: 1, player: "watches" }],
  deal: { draws: [], checks: [], bounds: [] },
  layers: [{ id: "locked", rule: "a vault", brings: { zones: ["vault"], controls: ["crack"] } }],
  ladder: [{ stage: "first", adds: [] }, { stage: "second", adds: ["locked"] }],
  moves: [{ id: "set", description: "set a piece of the tray on the board", gesture: "drag", fields: { from: "place", to: "place" } }, { id: "skip", description: "give the tray up", gesture: "tap", fields: {} }],
  controls: [{ id: "skip", move: "skip", key: "K" }, { id: "mode", move: "none", key: "M" }, { id: "crack", move: "skip", key: "X" }],
  events: [{ id: "dealt", description: "the tray was filled", fields: {}, changes: ["arrive", "leave", "travel"] }, { id: "set", description: "a piece was set", fields: {}, changes: ["arrive", "leave", "travel"] }],
};
delete (document as Partial<Document>).streak;
delete (document as Partial<Document>).moment;
delete (document as Partial<Document>).evaluation;
const game: Puzzle<Move> = {
  document,
  rules: defineRules<Move, null>({
    onStart(ctx) {
      ctx.emit("dealt", {}, (e) => {
        for (const zone of ["tray", "deck"]) for (let spot = 0; spot < 2; spot++) e.arrive({ zone, spot }, { piece: "piece", kind: spot });
      });
      return null;
    },
    canMove: (v, m) => (m.move === "set" && !v.zone("tray")[m.from.spot] ? "reason.empty" : null),
    onMove(ctx, _seat, m) {
      if (m.move === "skip") return void ctx.emit("set", {}, (e) => ctx.zone("tray").forEach((p, spot) => p && e.leave({ zone: "tray", spot })));
      const piece = ctx.zone("tray")[m.from.spot]!;
      const next = ctx.zone("deck").findIndex(Boolean);
      ctx.emit("set", {}, (e) => {
        e.arrive(m.to, { piece: piece.piece, kind: piece.kind! }, m.from);
        if (next >= 0) e.travel({ zone: "deck", spot: next }, m.from);
      });
    },
  }),
};
const skin: Skin = { theme: "space", pieces: {} };

function seated(stage?: string): { player: Mounted; moves: AnyMove[]; round: Round<Move> } {
  const moves: AnyMove[] = [];
  const round = start(game, { seed: 1, ...(stage ? { stage } : {}) });
  const player = mount(stockBoard(document), { settings: round.settings, skin, words: { "control.skip": "Skip" }, ...(stage ? { stage } : {}), host: { move: (m) => moves.push(m) } });
  player.push(round.last.events);
  settle(player);
  return { player, moves, round };
}
/** What the scene holds in a zone, as a round reads it. */
const held = (player: Mounted, zone: string, spots: number): unknown[] =>
  Array.from({ length: spots }, (_, spot) => {
    const p = player.scene.pieces.find((q) => !q.leaving && q.spot?.zone === zone && q.spot.spot === spot);
    return p ? { id: p.id, piece: p.piece, ...(p.kind === undefined ? {} : { kind: p.kind }) } : null;
  });

describe("zones on a board", () => {
  it("lays a zone no part placed under the field, a row each, and only those the stage has", () => {
    const { player } = seated("first");
    expect(player.scene.zones.map((z) => [z.id, z.x, z.y, z.spots])).toEqual([["tray", 0.5, 3.25, 2], ["deck", 0.5, 4.5, 2]]);
    expect(seated().player.scene.zones.map((z) => z.id)).toEqual(["tray", "deck", "vault"]);
  });

  it("holds what the round's zones hold after every event, each piece at rest in its spot", () => {
    let { player, round } = seated("first");
    const same = (): void => {
      expect(held(player, "tray", 2)).toEqual(read(round).zones.tray);
      expect(held(player, "deck", 2)).toEqual(read(round).zones.deck);
      for (const p of player.scene.pieces.filter((q) => q.spot)) expect([p.x, p.y, p.at]).toEqual([0.5 + p.spot!.spot + 0.5, (p.spot!.zone === "tray" ? 3.25 : 4.5) + 0.5, null]);
    };
    same();
    for (const [spot, x] of [[0, 0], [1, 1], [0, 2], [0, 0]] as const) {
      const next = play(round, { move: "set", from: { zone: "tray", spot }, to: { x, y: 1 } });
      if (next.last.refused) continue;
      round = next;
      player.push(round.last.events);
      settle(player);
      same();
    }
    // The piece taken from the tray is the piece on the board: one piece, with the id it had.
    const stood = read(round).board[1]![0]!;
    expect(player.scene.pieces.filter((p) => p.id === stood.id).map((p) => [p.at, p.x, p.y])).toEqual([[{ x: 0, y: 1 }, 0.5, 1.5]]);
  });

  it("makes a move that takes from a zone by a carry, by a pick and a tap, and by a digit and Enter", () => {
    const { player, moves } = seated("first");
    expect(stockBoard(document).parts.map((p) => p.name)).toEqual(["grid", "carry:set", "drag"]);
    player.pointer("down", 1.0, 3.75);
    player.pointer("up", 2.5, 1.5);
    player.pointer("down", 2.0, 3.75);
    player.pointer("up", 2.0, 3.75);
    player.pointer("down", 0.5, 0.5);
    player.pointer("up", 0.5, 0.5);
    player.key("1");
    player.key("Enter");
    expect(moves).toEqual([
      { move: "set", from: { zone: "tray", spot: 0 }, to: { x: 2, y: 1 } },
      { move: "set", from: { zone: "tray", spot: 1 }, to: { x: 0, y: 0 } },
      { move: "set", from: { zone: "tray", spot: 0 }, to: { x: 0, y: 0 } },
    ]);
    // A zone the player only watches gives nothing up.
    player.pointer("down", 1.0, 5.0);
    player.pointer("up", 2.5, 1.5);
    expect(moves).toHaveLength(3);
  });
});

describe("controls on a board", () => {
  it("lays each control the stage has as a button under the zones, with the skin's word for it and its letter", () => {
    const { player } = seated("first");
    expect(player.scene.controls.map((c) => [c.id, c.label, c.key, c.switch, c.y])).toEqual([["skip", "Skip", "K", false, 5.75], ["mode", "mode", "M", true, 7]]);
    // A board three cells wide holds one button to a row, and the sheet grows to hold every row.
    expect(player.scene.sheet).toEqual({ width: 3, height: 8 });
    expect(seated().player.scene.controls.map((c) => c.id)).toEqual(["skip", "mode", "crack"]);
  });

  it("makes its move when it is pressed and let go on, and by its letter", () => {
    const { player, moves } = seated("first");
    const skip = player.scene.controls[0]!;
    player.pointer("down", skip.x + 0.5, skip.y + 0.5);
    player.pointer("up", skip.x + 0.5, skip.y + 0.5);
    expect(player.key("k")).toBe(true);
    // Let go off the button, nothing is made.
    player.pointer("down", skip.x + 0.5, skip.y + 0.5);
    player.pointer("up", 0.5, 0.5);
    expect(moves).toEqual([{ move: "skip" }, { move: "skip" }]);
    expect(player.key("x")).toBe(false);
  });

  it("keeps a switch on the board: it turns over, makes no move, and a part reads it", () => {
    const { player, moves } = seated("first");
    const mode = player.scene.controls[1]!;
    expect(mode.on).toBe(false);
    player.key("M");
    expect(mode.on).toBe(true);
    player.pointer("down", mode.x + 0.5, mode.y + 0.5);
    player.pointer("up", mode.x + 0.5, mode.y + 0.5);
    expect(mode.on).toBe(false);
    expect(moves).toEqual([]);
  });

  it("paints a scene with zones, an unseen piece and controls", () => {
    const { player } = seated();
    player.key("M");
    const said: string[] = [];
    const pen = new Proxy({ canvas: { width: 300, height: 600 } } as unknown as Pen, { get: (t, k) => (k in t ? (t as never)[k] : k === "fillText" ? (text: string) => said.push(text) : () => {}), set: () => true });
    paintScene(pen, player.scene, { tone: () => "#fff", worn: () => ({ drawing: { layers: [] }, tone: "cream" }), terrain: () => null, font: { body: "sans-serif", mono: "monospace" } });
    expect(said).toEqual(["Skip", "K", "mode", "M", "crack", "X"]);
  });
});
