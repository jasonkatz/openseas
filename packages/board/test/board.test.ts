// The board SDK, held to what it keeps for every board (ADR 0109 decision 6, DOMAIN.md "What the board SDK keeps").
import { describe, expect, it } from "vitest";
import { hint, play, read, start, type AnyMove, type Cell, type Event, type Round } from "@openseas/puzzle";
import swap from "@openseas/puzzle/examples/swap";
import gunnery from "@openseas/puzzle/examples/gunnery";
import overload from "@openseas/puzzle/examples/overload";
import { CEILING, HOLD, LONG, board, drag, drawingKeys, gauge, grid, mount, paintDrawing, paintScene, part, seenOf, settle, stockBoard, type BoardDef, type Gesture, type Mounted, type Skin } from "../src/index.js";
import { impure } from "../scripts/check-purity.mjs";

const skin: Skin = { theme: "space", pieces: {} };
const doc = swap.document;

function seated(def: BoardDef, opts: { preview?: (m: AnyMove) => readonly Event[] | null } = {}): { player: Mounted; moves: AnyMove[]; cues: string[]; round: Round<AnyMove> } {
  const moves: AnyMove[] = [];
  const cues: string[] = [];
  const round = start(swap, { seed: "board" }) as Round<AnyMove>;
  const player = mount(def, { settings: round.settings, skin, host: { move: (m) => moves.push(m), cue: (name) => cues.push(name), ...(opts.preview ? { preview: opts.preview } : {}) } });
  player.push(round.last.events);
  return { player, moves, cues, round };
}

describe("the stock board", () => {
  it("is the document's board as a grid, with the one gesture its move is made by", () => {
    expect(stockBoard(doc).parts.map((p) => p.name)).toEqual(["grid", "drag"]);
    const { player, round } = seated(stockBoard(doc));
    const size = read(round).board;
    expect(player.scene.sheet).toEqual({ width: size[0]!.length, height: size.length });
    expect(player.scene.field).toMatchObject({ x: 0, y: 0, width: size[0]!.length, height: size.length });
  });

  it("holds what the round holds after every event, drawn from the events alone", () => {
    let { player, round } = seated(stockBoard(doc));
    settle(player);
    expect(seenOf(player.scene)).toEqual(read(round).board);
    for (let n = 0; n < 8; n++) {
      const move = hint(round);
      if (!move) break;
      round = play(round, move);
      player.push(round.last.events);
      settle(player);
      expect(seenOf(player.scene)).toEqual(read(round).board);
      // Nothing is left in flight: every piece stands on its cell, whole.
      for (const p of player.scene.pieces) expect([p.x, p.y, p.scale, p.alpha, p.leaving]).toEqual([p.at!.x + 0.5, p.at!.y + 0.5, 1, 1, false]);
    }
  });

  it("takes no touch until an entry has played out, and is settled once it has", () => {
    const { player, moves } = seated(stockBoard(doc));
    player.frame(0);
    expect(player.busy).toBe(true);
    player.pointer("down", 0.5, 0.5);
    player.pointer("up", 1.5, 0.5);
    expect(moves).toEqual([]);
    settle(player);
    expect(player.busy).toBe(false);
    player.pointer("down", 0.5, 0.5);
    player.pointer("up", 1.5, 0.5);
    expect(moves).toEqual([{ move: "swap", a: { x: 0, y: 0 }, b: { x: 1, y: 0 } }]);
  });

  it("makes its move by a tap on each place, and by the keys alone", () => {
    const { player, moves } = seated(stockBoard(doc));
    settle(player);
    player.pointer("down", 2.2, 3.2, "touch");
    player.pointer("up", 2.2, 3.2, "touch");
    expect(player.scene.marks["drag/picked"]).toMatchObject({ places: [{ x: 2, y: 3 }], tone: "amber" });
    player.pointer("down", 2.5, 4.5, "touch");
    player.pointer("up", 2.5, 4.5, "touch");
    expect(moves).toEqual([{ move: "swap", a: { x: 2, y: 3 }, b: { x: 2, y: 4 } }]);
    expect(player.scene.marks["drag/picked"]).toBeUndefined();
    // Arrows move the cursor, Enter picks, and an arrow then makes the move that way.
    for (const key of ["ArrowRight", "Enter", "ArrowUp"]) expect(player.key(key)).toBe(true);
    expect(moves[1]).toEqual({ move: "swap", a: { x: 3, y: 4 }, b: { x: 3, y: 3 } });
    expect(player.key("q")).toBe(false);
  });

  it("shows the host's hint only while it rests", () => {
    const { player } = seated(stockBoard(doc));
    player.hint([{ x: 1, y: 1 }]);
    player.frame(0);
    expect(player.scene.marks["drag/hinted"]).toBeUndefined();
    settle(player);
    expect(player.scene.marks["drag/hinted"]).toMatchObject({ places: [{ x: 1, y: 1 }], dash: true });
    player.hint(null);
    player.frame(player.now + 16);
    expect(player.scene.marks["drag/hinted"]).toBeUndefined();
  });
});

describe("what the SDK keeps on every board", () => {
  const moved = (): { round: Round<AnyMove>; next: Round<AnyMove> } => {
    const round = start(swap, { seed: "board" }) as Round<AnyMove>;
    return { round, next: play(round, hint(round)!) };
  };

  it("plays the same whenever the frames fall: a board stopped on a frame is drawn again the same", () => {
    const poses = (frames: readonly number[]): string => {
      const { player } = seated(stockBoard(doc));
      for (const t of frames) player.frame(t);
      return JSON.stringify(player.scene.pieces);
    };
    expect(poses([0, 7, 19, 33, 61, 90])).toBe(poses([0, 90]));
    expect(poses([0, 50, 400])).toBe(poses([0, 400]));
  });

  it("snaps what one entry sets off to its end at the ceiling", () => {
    const slow = part({ name: "slow", play: (_e, playback) => (playback.tween(CEILING * 3, () => undefined), playback.changes(), true) });
    const { player, round } = seated(board(doc, [grid(), slow]));
    player.frame(0);
    player.frame(CEILING - 1);
    expect(player.busy).toBe(true);
    player.frame(CEILING);
    expect(player.busy).toBe(false);
    expect(seenOf(player.scene)).toEqual(read(round).board);
  });

  it("makes every change at once under reduced motion, and still holds a wait the puzzle means", () => {
    const waits = part({ name: "waits", play: (e, playback) => (e.event === "swap" ? (playback.changes(), playback.wait(300), true) : undefined) });
    const { round, next } = moved();
    const player = mount(board(doc, [grid(), waits]), { settings: round.settings, skin, host: { move: () => undefined } });
    player.reduced = true;
    player.push(round.last.events);
    player.frame(0);
    expect(player.busy).toBe(false);
    player.push(next.last.events);
    player.frame(1);
    expect(player.busy).toBe(true);
    player.frame(300);
    player.frame(302);
    expect(player.busy).toBe(false);
    expect(seenOf(player.scene)).toEqual(read(next).board);
  });

  it("lays an event on the scene before any part's code runs, and gives it to the first part that claims it", () => {
    const seen: string[] = [];
    const first = part({ name: "first", play: (e, _s, ctx) => (seen.push(`first ${e.event} ${ctx.scene.pieces.length}`), e.event === "fill") });
    const second = part({ name: "second", play: (e) => (seen.push(`second ${e.event}`), true) });
    const { player, round } = seated(board(doc, [grid(), first, second]));
    player.frame(0);
    const cells = read(round).board.flat().length;
    expect(seen).toEqual([`first fill ${cells}`]);
    // A part that claims an event and asks for no motion has its changes made at once.
    expect(player.busy).toBe(false);
    expect(seenOf(player.scene)).toEqual(read(round).board);
  });

  it("plays an event by the skin's motion alone when a part's code throws, and the round goes on", () => {
    const broken = part({
      name: "broken",
      arrange: () => {
        throw new Error("no layout");
      },
      play: (_e, playback) => {
        playback.tween(5000, () => undefined);
        throw new Error("no play");
      },
      touch: () => {
        throw new Error("no touch");
      },
      rest: () => {
        throw new Error("no rest");
      },
    });
    const { player, moves, round } = seated(board(doc, [broken, grid(), drag()]));
    player.frame(0);
    expect(player.busy).toBe(true);
    player.frame(200);
    expect(player.busy).toBe(false);
    expect(seenOf(player.scene)).toEqual(read(round).board);
    player.frame(216);
    player.key("Enter");
    player.key("ArrowRight");
    expect(moves).toHaveLength(1);
    expect(player.faults.map((f) => f.replace(/:.*/, ""))).toEqual(expect.arrayContaining(["the board part broken failed in arrange", "the board part broken failed in play", "the board part broken failed in touch", "the board part broken failed in rest"]));
  });

  it("plays everything in one cascade step together, and the next step once it is done", () => {
    const starts: string[] = [];
    const watch = part({ name: "watch", play: (e, playback, ctx) => (starts.push(`${e.event}:${playback.together.length}@${ctx.state}`), undefined), state: () => "" });
    const player = mount(board(doc, [grid(), watch]), { settings: {}, skin, host: { move: () => undefined } });
    const piece = (id: number, kind: number) => ({ id, piece: "kind", kind });
    const at = (x: number): Cell => ({ x, y: 0 });
    player.push([
      { event: "fill", fields: {}, changes: [0, 1, 2, 3].map((x) => ({ change: "arrive" as const, at: at(x), piece: piece(x, 1), from: "place" })) },
      { event: "clear", fields: {}, step: 1, points: 30, changes: [{ change: "leave", at: at(0) }] },
      { event: "clear", fields: {}, step: 1, points: 30, changes: [{ change: "leave", at: at(1) }] },
      { event: "clear", fields: {}, step: 2, points: 60, changes: [{ change: "leave", at: at(2) }] },
    ]);
    player.frame(0);
    expect(starts).toEqual(["fill:1@"]);
    player.frame(120);
    expect(starts).toEqual(["fill:1@", "clear:2@", "clear:2@"]);
    // Both pieces of the step shrink together; the piece of the next step still stands whole.
    player.frame(200);
    expect(player.scene.pieces.map((p) => [p.id, p.scale])).toEqual([[0, 0.5], [1, 0.5], [2, 1], [3, 1]]);
    // Points rise from where they were earned, one for each event that carries them.
    expect(Object.values(player.scene.readouts).map((r) => r.text)).toEqual(["+30", "+30"]);
    player.frame(280);
    expect(starts).toHaveLength(4);
    settle(player);
    expect(player.scene.pieces.map((p) => p.id)).toEqual([3]);
    expect(player.scene.readouts).toEqual({});
  });

  it("says at most one callout for an entry, the highest rank asked for, in the skin's words", () => {
    const calls = part({ name: "calls", play: (e, playback) => (e.event === "fill" ? undefined : (playback.changes(), playback.callout(`callout.${e.event}`, e.event === "big" ? 2 : 1), true)) });
    const player = mount(board(doc, [grid(), calls]), { settings: {}, skin, words: { "callout.big": "Big!", "callout.small": "Small" }, host: { move: () => undefined } });
    player.push([{ event: "big", fields: {}, changes: [] }, { event: "small", fields: {}, changes: [] }]);
    player.frame(0);
    expect(player.scene.readouts.callout?.text).toBe("Big!");
    player.push([{ event: "small", fields: {}, changes: [] }]);
    player.frame(16);
    expect(player.scene.readouts.callout?.text).toBe("Small");
    player.frame(2000);
    expect(player.scene.readouts.callout).toBeUndefined();
  });

  it("tells a part places and never points, and each gesture goes to the first part that claims it", () => {
    const heard: Gesture[] = [];
    const ears = part({ name: "ears", touch: (g) => (heard.push(g), g.gesture === "swipe" && g.direction === "right") });
    const { player, moves } = seated(board(doc, [grid(), ears, drag()]), { preview: () => [] });
    settle(player);
    player.pointer("move", 1.5, 2.5);
    player.pointer("move", 1.6, 2.6);
    player.pointer("move", 2.5, 2.5);
    player.pointer("leave", 0, 0);
    expect(heard).toEqual([{ gesture: "point", at: { x: 1, y: 2 }, by: "mouse" }, { gesture: "point", at: { x: 2, y: 2 }, by: "mouse" }, { gesture: "leave" }]);
    heard.length = 0;
    // A finger resting on a place points at it. A press that moves most of a cell is a swipe, and claiming it ends the press.
    player.pointer("down", 1.5, 2.5, "touch");
    player.frame(player.now + HOLD);
    player.pointer("move", 1.5, 3.0, "touch");
    player.pointer("move", 2.1, 2.6, "touch");
    player.pointer("up", 2.6, 2.6, "touch");
    expect(heard).toEqual([{ gesture: "point", at: { x: 1, y: 2 }, by: "touch" }, { gesture: "swipe", from: { x: 1, y: 2 }, direction: "down", by: "touch" }, { gesture: "swipe", from: { x: 1, y: 2 }, direction: "right", by: "touch" }]);
    expect(moves).toEqual([]);
    // What no part ahead claims falls to the stock gesture behind it.
    player.pointer("down", 0.5, 0.5);
    player.pointer("up", 0.5, 1.5);
    expect(moves).toEqual([{ move: "swap", a: { x: 0, y: 0 }, b: { x: 0, y: 1 } }]);
  });

  it("says a press that stays on its place is a hold, which ends the press for the part that claims it", () => {
    const heard: Gesture[] = [];
    let claims = true;
    const ears = part({ name: "ears", touch: (g) => (heard.push(g), g.gesture === "hold" && claims) });
    const { player } = seated(board(doc, [grid(), ears]), { preview: () => [] });
    settle(player);
    player.pointer("down", 1.5, 2.5);
    player.frame(player.now + LONG);
    player.pointer("up", 1.5, 2.5);
    expect(heard).toEqual([{ gesture: "hold", at: { x: 1, y: 2 }, by: "mouse" }]);
    // A hold no part claims is still a tap when the press is let go, and a press that has moved off is never one.
    heard.length = 0;
    claims = false;
    player.pointer("down", 1.5, 2.5);
    player.frame(player.now + LONG);
    player.frame(player.now + LONG);
    player.pointer("up", 1.5, 2.5);
    player.pointer("down", 1.5, 2.5);
    player.pointer("move", 2.2, 2.5);
    player.frame(player.now + LONG);
    player.pointer("up", 2.5, 2.5);
    expect(heard.map((g) => g.gesture)).toEqual(["hold", "tap", "cross", "swipe", "drag"]);
    // By the keys: Shift with Enter or Space, at the cursor.
    heard.length = 0;
    player.key("Enter", true);
    expect(heard).toEqual([{ gesture: "hold", at: { x: 2, y: 2 }, by: "keys" }]);
  });

  it("says a press on a zone's spot is a pick, or a carry when it is let go on a place, and hands rest the moves", () => {
    const heard: Gesture[] = [];
    let asked = 0;
    const hand = part({
      name: "hand",
      arrange(sheet) {
        const field = sheet.field();
        sheet.size(field.width, field.height + 1);
        sheet.zone("hand", { x: 1, y: field.height, spots: 2 });
      },
      touch: (g) => (heard.push(g), true),
      rest: (_time, _ctx, moves) => void (moves.preview({ move: "swap", a: { x: 0, y: 0 }, b: { x: 0, y: 1 } }), asked++),
    });
    const { player } = seated(board(doc, [hand]), { preview: () => [] });
    settle(player);
    expect(asked).toBeGreaterThan(0);
    const foot = player.scene.field!.height + 0.5;
    player.pointer("down", 2.5, foot, "touch");
    player.pointer("up", 2.5, foot, "touch");
    player.pointer("down", 1.5, foot, "touch");
    player.pointer("up", 3.5, 2.5, "touch");
    // Let go on neither the spot nor a place, the press is broken off.
    player.pointer("down", 1.5, foot, "touch");
    player.pointer("up", 4.5, foot, "touch");
    expect(heard).toEqual([{ gesture: "pick", zone: "hand", spot: 1, by: "touch" }, { gesture: "carry", zone: "hand", spot: 0, to: { x: 3, y: 2 }, by: "touch" }, { gesture: "cancel" }]);
  });

  it("glides a tick's travel over one tick, and a tick never holds the board", () => {
    const g = gunnery.document;
    const tickMs = g.round.tempo.kind === "ticking" ? g.round.tempo.tickMs : 0;
    expect(tickMs).toBeGreaterThan(0);
    const player = mount(stockBoard(g), { settings: {}, skin, host: { move: () => undefined } });
    const piece = { id: 1, piece: "shot" };
    player.push([{ event: "deal", fields: {}, changes: [{ change: "arrive", at: { x: 0, y: 0 }, piece, from: "place" }] }]);
    settle(player);
    const t0 = player.now;
    player.push([{ event: "roll", fields: {}, tick: 1, changes: [{ change: "travel", from: { x: 0, y: 0 }, to: { x: 1, y: 0 } }] }], "tick");
    player.frame(t0);
    expect(player.busy).toBe(false);
    player.frame(t0 + tickMs / 2);
    expect(player.scene.pieces[0]).toMatchObject({ at: { x: 1, y: 0 }, x: 1, y: 0.5 });
    // A move made mid-glide plays at once, and the glide of another piece runs on beside it.
    player.push([{ event: "load", fields: {}, changes: [{ change: "arrive", at: { x: 3, y: 3 }, piece: { id: 2, piece: "shot" }, from: "place" }] }]);
    player.frame(t0 + tickMs / 2 + 1);
    expect(player.busy).toBe(true);
    player.frame(t0 + tickMs * 0.75);
    expect(player.scene.pieces[0]!.x).toBeCloseTo(1.25);
    player.frame(t0 + tickMs);
    expect(player.scene.pieces[0]).toMatchObject({ x: 1.5, y: 0.5 });
  });

  it("plays a run of one event in an entry together, and holds a change back by its place when a part asks", () => {
    const starts: string[] = [];
    const watch = part({
      name: "watch",
      play(e, playback) {
        starts.push(`${e.event}:${playback.together.length}`);
        if (e.event !== "burst") return;
        // One burst at a time: each piece leaves 100 ms after the one to its left.
        expect(playback.changes({ leave: 100, after: (place) => place.x * 100 })).toBe(300);
        return true;
      },
    });
    const player = mount(board(doc, [grid(), watch]), { settings: {}, skin, host: { move: () => undefined } });
    const at = (x: number): Cell => ({ x, y: 0 });
    // A board dealt a cell at a time comes in as one.
    player.push([0, 1, 2].map((x) => ({ event: "fresh", fields: {}, changes: [{ change: "arrive" as const, at: at(x), piece: { id: x, piece: "kind", kind: 1 }, from: "place" }] })));
    player.frame(0);
    expect(starts).toEqual(["fresh:3", "fresh:3", "fresh:3"]);
    settle(player);
    const t0 = player.now;
    player.push([{ event: "burst", fields: {}, changes: [0, 1, 2].map((x) => ({ change: "leave" as const, at: at(x) })) }]);
    player.frame(t0);
    player.frame(t0 + 150);
    expect(player.scene.pieces.map((p) => p.scale)).toEqual([0, 0.5, 1]);
    player.frame(t0 + 250);
    expect(player.scene.pieces.map((p) => p.scale)).toEqual([0, 0, 0.5]);
    settle(player);
    expect(player.scene.pieces).toEqual([]);
  });

  it("plays what one tick set off together, and makes a backlog of ticks at once", () => {
    const g = gunnery.document;
    const tickMs = g.round.tempo.kind === "ticking" ? g.round.tempo.tickMs : 0;
    const cues: string[] = [];
    const player = mount(stockBoard(g), { settings: {}, skin, host: { move: () => undefined, cue: (name) => cues.push(name) } });
    const shot = (id: number) => ({ id, piece: "shot" });
    player.push([
      { event: "deal", fields: {}, changes: [{ change: "arrive", at: { x: 0, y: 0 }, piece: shot(1), from: "place" }] },
      { event: "deal", fields: {}, changes: [{ change: "arrive", at: { x: 0, y: 2 }, piece: shot(2), from: "place" }] },
    ]);
    settle(player);
    const t0 = player.now;
    const roll = (tick: number, y: number, x: number) => ({ event: "roll", fields: {}, tick, changes: [{ change: "travel" as const, from: { x: x - 1, y }, to: { x, y } }] });
    // Two events of one tick: both pieces are half way after half a tick.
    player.push([roll(1, 0, 1), roll(1, 2, 1)], "tick");
    player.frame(t0);
    player.frame(t0 + tickMs / 2);
    expect(player.scene.pieces.map((p) => p.x)).toEqual([1, 1]);
    // A piece a tick takes off the board for no points is not heard.
    player.push([{ event: "exit", fields: {}, tick: 2, changes: [{ change: "leave", at: { x: 1, y: 2 } }] }], "tick");
    // Ticks that come together are shown as the round stands: all but the last are made at once, and the last glides
    // on from there.
    player.push([roll(3, 0, 2), roll(4, 0, 3), roll(5, 0, 4)], "tick");
    expect(player.scene.pieces.filter((p) => !p.leaving).map((p) => p.at)).toEqual([{ x: 4, y: 0 }]);
    expect(player.scene.pieces.find((p) => !p.leaving)!.x).toBe(3.5);
    player.frame(t0 + tickMs / 2 + tickMs);
    expect(player.scene.pieces).toHaveLength(1);
    expect(player.scene.pieces[0]).toMatchObject({ at: { x: 4, y: 0 }, x: 4.5 });
    expect(cues).toEqual([]);
    expect(player.busy).toBe(false);
  });
});

describe("what a skin plays across an event", () => {
  const at = (x: number): Cell => ({ x, y: 0 });
  const dealt = (motion: Skin["motion"], events?: Skin["events"], document = doc): Mounted => {
    const player = mount(board(document, [grid()]), { settings: { cap: 4 }, skin: { ...skin, motion, ...(events ? { events } : {}) }, host: { move: () => undefined } });
    player.push([0, 1, 2].map((x) => ({ event: "fresh", fields: {}, changes: [{ change: "arrive" as const, at: at(x), piece: { id: x, piece: "kind", kind: 1 }, from: "place" }] })));
    settle(player);
    return player;
  };

  it("makes a change of state at once by the theme, and swells the piece in when the skin gives it a length", () => {
    const turn = { event: "turn", fields: {}, changes: [{ change: "change" as const, at: at(1), piece: { id: 1, piece: "kind", kind: 2 } }] };
    const plain = dealt(undefined);
    plain.push([turn]);
    plain.frame(plain.now);
    expect(plain.busy).toBe(false);
    expect(plain.scene.pieces[1]).toMatchObject({ kind: 2, scale: 1 });
    const player = dealt({ changes: { change: { ms: 100, ease: "linear" } } });
    const t0 = player.now;
    player.push([turn]);
    player.frame(t0);
    expect(player.scene.pieces[1]).toMatchObject({ kind: 2, scale: 0.8 });
    player.frame(t0 + 50);
    expect(player.scene.pieces[1]!.scale).toBeCloseTo(0.9);
    player.reduced = true;
    settle(player);
    expect(player.scene.pieces[1]!.scale).toBe(1);
  });

  it("plays the places of one event a stagger apart, in the order the event names them, and a part's own order stands", () => {
    const burst = { event: "burst", fields: {}, changes: [2, 0, 1].map((x) => ({ change: "leave" as const, at: at(x) })) };
    const player = dealt({ stagger: 100, changes: { leave: { ms: 100, ease: "linear" } } });
    const t0 = player.now;
    player.push([burst]);
    player.frame(t0);
    player.frame(t0 + 150);
    // The event named the third place first: it is gone, the first is half way, and the second waits.
    expect(player.scene.pieces.map((p) => p.scale)).toEqual([0.5, 1, 0]);
    settle(player);
    expect(player.now - t0).toBeGreaterThanOrEqual(300);
    const own = part({ name: "own", play: (e, playback) => (e.event === "burst" ? (playback.changes({ leave: 100, after: (place) => place.x * 10 }), true) : undefined) });
    const ordered = mount(board(doc, [grid(), own]), { settings: {}, skin: { ...skin, motion: { stagger: 100 } }, host: { move: () => undefined } });
    ordered.push([{ event: "fresh", fields: {}, changes: [0, 1, 2].map((x) => ({ change: "arrive" as const, at: at(x), piece: { id: x, piece: "kind", kind: 1 }, from: "place" })) }]);
    settle(ordered);
    const t1 = ordered.now;
    ordered.push([burst]);
    ordered.frame(t1);
    ordered.frame(t1 + 120);
    // Its own order took 120 ms, where the stagger would have taken 300.
    expect(ordered.scene.pieces).toEqual([]);
  });

  it("draws an event's marks from its own places while it plays, and a little longer when it plays in no time", () => {
    const player = dealt(undefined, { found: { marks: [{ ring: "spot" }, { line: "path", color: "teal" }, { ring: "nowhere" }] } });
    const t0 = player.now;
    player.push([{ event: "found", fields: { spot: at(1), path: [at(0), at(1), at(2)] }, changes: [] }]);
    player.frame(t0);
    expect(Object.values(player.scene.marks)).toEqual([
      { shape: "ring", places: [at(1)], tone: "amber" },
      { shape: "line", places: [at(0), at(1), at(2)], tone: "teal" },
    ]);
    // It moves nothing, so it never holds the board, and its marks are still seen.
    expect(player.busy).toBe(false);
    player.frame(t0 + 200);
    expect(Object.keys(player.scene.marks)).toHaveLength(2);
    player.frame(t0 + 400);
    expect(player.scene.marks).toEqual({});
  });

  it("draws a real round's marks on the stock board: a ring at every piece a swap cleared", () => {
    const dressed: Skin = { ...skin, events: { clear: { marks: [{ ring: "pieces" }], points: "pieces" } } };
    let round = start(swap, { seed: "board" }) as Round<AnyMove>;
    const player = mount(stockBoard(doc), { settings: round.settings, skin: dressed, host: { move: () => undefined } });
    player.push(round.last.events);
    settle(player);
    round = play(round, hint(round)!);
    const cleared = round.last.events.find((e) => e.event === "clear")!;
    player.push(round.last.events);
    // Played a frame at a time, the first clear's pieces are ringed while they leave.
    let ringed: readonly Cell[] | null = null;
    for (let t = player.now; ringed === null && t < player.now + 2000; t += 16) {
      player.frame(t);
      ringed = Object.entries(player.scene.marks).find(([key]) => key.startsWith("skin/"))?.[1].places ?? null;
    }
    expect(ringed).toEqual(cleared.fields.pieces);
    settle(player);
    player.frame(player.now + 400);
    expect(Object.keys(player.scene.marks).filter((key) => key.startsWith("skin/"))).toEqual([]);
  });

  it("raises an event's points from the place the skin names", () => {
    const scored = { event: "found", points: 30, fields: { spot: at(2), other: at(0) }, changes: [] };
    const anywhere = dealt(undefined);
    anywhere.push([scored]);
    anywhere.frame(anywhere.now);
    expect(Object.values(anywhere.scene.readouts).find((r) => r.text === "+30")!.x).toBeCloseTo(1.5);
    const player = dealt(undefined, { found: { points: "spot" } });
    player.push([scored]);
    player.frame(player.now);
    expect(Object.values(player.scene.readouts).find((r) => r.text === "+30")!.x).toBeCloseTo(2.5);
  });

  it("pulses the whole board once on the puzzle's moment, stronger for a bigger one, and is a still flash under reduced motion", () => {
    const withMoment = { ...doc, moment: { event: "found", when: "run >= 2", size: "run", most: "cap" } } as typeof doc;
    const found = (run: number) => ({ event: "found", fields: { run }, changes: [] });
    const player = dealt({ beat: { ms: 200, color: "teal", strength: { from: 0.2, to: 0.6 } } }, undefined, withMoment);
    let t0 = player.now;
    player.push([found(1)]);
    player.frame(t0);
    expect(player.scene.marks.beat).toBeUndefined();
    player.push([found(2)]);
    player.frame(t0);
    const f = player.scene.field!;
    expect(player.scene.marks.beat).toMatchObject({ shape: "wash", tone: "teal" });
    expect(player.scene.marks.beat!.places).toHaveLength(f.width * f.height);
    expect(player.scene.marks.beat!.alpha).toBeCloseTo(0.4);
    // It never holds the board, and it is gone when it has played.
    expect(player.busy).toBe(false);
    player.frame(t0 + 100);
    expect(player.scene.marks.beat!.alpha).toBeCloseTo(0.1);
    player.frame(t0 + 200);
    expect(player.scene.marks.beat).toBeUndefined();
    t0 = player.now;
    player.push([found(9)]);
    player.frame(t0);
    expect(player.scene.marks.beat!.alpha).toBeCloseTo(0.6);
    settle(player);
    // Left out of the skin, it is the theme's: 420 ms in amber.
    const themed = dealt(undefined, undefined, withMoment);
    themed.push([found(4)]);
    themed.frame(themed.now);
    expect(themed.scene.marks.beat).toMatchObject({ tone: "amber", alpha: 0.3 });
    const still = dealt(undefined, undefined, withMoment);
    still.reduced = true;
    const t1 = still.now;
    still.push([found(4)]);
    still.frame(t1);
    expect(still.scene.marks.beat!.alpha).toBeCloseTo(0.3);
    still.frame(t1 + 100);
    expect(still.scene.marks.beat!.alpha).toBeCloseTo(0.3);
    still.frame(t1 + 160);
    expect(still.scene.marks.beat).toBeUndefined();
  });
});

describe("an arrow key", () => {
  it("is a swipe that way when no part takes it as a point, and the cursor stays where it was", () => {
    const seen: Gesture[] = [];
    const swiper = part({ name: "swiper", touch: (g) => (g.gesture === "swipe" ? (seen.push(g), true) : false) });
    const { player } = seated(board(doc, [grid(), swiper]));
    settle(player);
    expect(player.key("ArrowRight")).toBe(true);
    expect(player.key("ArrowUp")).toBe(true);
    expect(seen).toEqual([
      { gesture: "swipe", from: { x: 0, y: 0 }, direction: "right", by: "keys" },
      { gesture: "swipe", from: { x: 0, y: 0 }, direction: "up", by: "keys" },
    ]);
    expect(player.cursor).toEqual({ x: 0, y: 0 });
    // A part that takes the point keeps the arrow: the cursor moves, and no swipe is made.
    const { player: stock, moves } = seated(stockBoard(doc));
    settle(stock);
    stock.key("ArrowRight");
    expect(stock.cursor).toEqual({ x: 1, y: 0 });
    expect(moves).toEqual([]);
  });
});

describe("a board that paints its own pieces", () => {
  it("turns the SDK's painting of pieces off, and paints the skin's drawings on a canvas where it puts them", () => {
    const own = part({
      name: "own",
      arrange(sheet) {
        sheet.field({ pieces: false });
        sheet.canvas("own", { paint: (pen, frame) => frame.draw(pen, "pod", { x: 1.5, y: 2.5, flip: true, count: 2 }) });
      },
    });
    const worn: string[] = [];
    const scaled: number[] = [];
    const pen = new Proxy({ canvas: { width: 240, height: 240 } }, { get: (t, k) => (k === "canvas" ? t.canvas : k === "scale" ? (x: number) => scaled.push(Math.sign(x)) : () => undefined), set: () => true });
    const look = { tone: (t: string) => t, worn: (p: { piece: string }) => (worn.push(p.piece), { drawing: { layers: [] }, tone: "cream" }), terrain: () => null, font: { body: "b", mono: "m" } };
    for (const parts of [[grid()], [grid(), own]]) {
      const { player } = seated(board(doc, parts));
      settle(player);
      worn.length = scaled.length = 0;
      paintScene(pen as never, player.scene, look as never);
      if (parts.length === 1) expect(worn.length).toBe(player.scene.pieces.length);
      else {
        // Only the drawing the canvas asked for is painted, mirrored.
        expect(worn).toEqual(["pod"]);
        expect(scaled).toContain(-1);
      }
    }
  });
});

describe("a field whose columns stand at their own heights", () => {
  it("draws a piece, and takes a touch, half a cell down a dropped column", () => {
    const taps: Cell[] = [];
    const comb = part({
      name: "comb",
      arrange: (sheet) => void sheet.field({ drop: (column) => (column % 2 === 1 ? 0.5 : 0) }),
      touch(g) {
        if (g.gesture === "tap") taps.push(g.at);
        return true;
      },
    });
    const { player } = seated(board(doc, [comb]));
    settle(player);
    for (const p of player.scene.pieces) expect(p.y).toBe(p.at!.y + 0.5 + (p.at!.x % 2 === 1 ? 0.5 : 0));
    // The same point of the sheet is one row in a plain column and the row above in a dropped one.
    for (const x of [0.5, 1.5]) {
      player.pointer("down", x, 1.25);
      player.pointer("up", x, 1.25);
    }
    expect(taps).toEqual([{ x: 0, y: 1 }, { x: 1, y: 0 }]);
  });
});

describe("a field whose rows stand to the side", () => {
  it("draws a piece, and takes a touch, half a cell along a shifted row", () => {
    const taps: Cell[] = [];
    const comb = part({
      name: "comb",
      arrange: (sheet) => void sheet.field({ shift: (row) => (row % 2 === 1 ? 0.5 : 0) }),
      touch(g) {
        if (g.gesture === "tap") taps.push(g.at);
        return true;
      },
    });
    const { player } = seated(board(doc, [comb]));
    settle(player);
    for (const p of player.scene.pieces) expect(p.x).toBe(p.at!.x + 0.5 + (p.at!.y % 2 === 1 ? 0.5 : 0));
    // The same point of the sheet is one column in a plain row and the column before it in a shifted one.
    for (const y of [0.5, 1.5]) {
      player.pointer("down", 1.25, y);
      player.pointer("up", 1.25, y);
    }
    expect(taps).toEqual([{ x: 1, y: 0 }, { x: 0, y: 1 }]);
  });
});

describe("a press drawn across the board", () => {
  it("crosses onto each place whose middle it comes to, and ends as a drag", () => {
    const said: string[] = [];
    const line = part({
      name: "line",
      touch(g) {
        if (g.gesture === "cross") said.push(`cross ${g.at.x},${g.at.y}`);
        if (g.gesture === "drag") said.push(`drag ${g.from.x},${g.from.y} ${g.to.x},${g.to.y}`);
        return g.gesture !== "swipe";
      },
    });
    const { player } = seated(board(doc, [grid(), line]));
    settle(player);
    player.pointer("down", 0.5, 0.5);
    // Through the corner of the place to the right, which is never crossed onto, and on to the middle of the one below it.
    player.pointer("move", 1.05, 0.95);
    player.pointer("move", 1.5, 1.5);
    player.pointer("move", 1.55, 1.45);
    player.pointer("move", 2.5, 1.5);
    player.pointer("up", 2.5, 1.5);
    expect(said).toEqual(["cross 1,1", "cross 2,1", "drag 0,0 2,1"]);
  });
});

describe("the stock gauge", () => {
  it("takes a row of its own above the board, and follows the gauge from what each event sets", () => {
    const round = start(overload, { seed: "gauge" }) as Round<AnyMove>;
    const player = mount(board(overload.document, [grid(), gauge("taps")]), { settings: round.settings, skin, host: { move: () => undefined } });
    const size = read(round).board;
    expect(player.scene.sheet).toEqual({ width: size[0]!.length, height: size.length + 1 });
    expect(player.scene.field).toMatchObject({ x: 0, y: 1 });
    player.push(round.last.events);
    settle(player);
    // The pips are painted by hand: a filled one for each tap held, of as many as the document's setting allows.
    const pips = { filled: 0, hollow: 0 };
    const pen = new Proxy({}, { get: (_t, k) => (k === "fill" ? () => pips.filled++ : k === "stroke" ? () => pips.hollow++ : () => undefined), set: () => true });
    const paint = (): void => player.scene.canvases.find((c) => c.id === "gauge-taps")!.paint(pen as never, { time: 0, width: size[0]!.length, height: 1, tone: (t) => t, face: (f) => f, draw: () => undefined });
    paint();
    expect(pips).toEqual({ filled: read(round).gauges.taps, hollow: 0 });
    const next = play(round, hint(round)!, { at: 0 });
    player.push(next.last.events, "tick");
    player.frame(player.now + 1);
    pips.filled = pips.hollow = 0;
    paint();
    expect(pips.filled).toBe(read(next).gauges.taps);
    expect(pips.filled + pips.hollow).toBe(round.settings.tapCap);
    expect(player.faults).toEqual([]);
  });
});

describe("a drawing with a count", () => {
  it("paints its mark once for each one counted, spread evenly about where the mark is drawn", () => {
    const at: number[] = [];
    let shift = 0;
    const pen = new Proxy({}, { get: (_t, k) => (k === "translate" ? (x: number) => (shift = x) : k === "arc" ? (x: number) => at.push(x + shift) : k === "restore" ? () => (shift = 0) : () => undefined), set: () => true });
    const drawing = { layers: [{ kind: "disc" as const, x: 12, y: 12, r: 10 }], count: { layer: { kind: "disc" as const, x: 12, y: 12, r: 2 }, step: 6 } };
    paintDrawing(pen as never, drawing, 3);
    expect(at).toEqual([12, 6, 12, 18]);
    at.length = 0;
    paintDrawing(pen as never, drawing);
    expect(at).toEqual([12]);
  });
});

describe("the drawing a piece wears", () => {
  it("is looked up by its kind in its state first, then its kind, its state, and its own", () => {
    expect(drawingKeys({ piece: "beacon", kind: 3, state: "cross" })).toEqual(["beacon-3-cross", "beacon-3", "beacon-cross", "beacon"]);
    expect(drawingKeys({ piece: "rod", kind: 2 })).toEqual(["rod-2", "rod"]);
    // A count is no name: it is drawn by the drawing's count mark.
    expect(drawingKeys({ piece: "spot", kind: 1, state: 2 })).toEqual(["spot-1", "spot"]);
  });
});

describe("board()", () => {
  it("refuses what is no document, a part with no name, and a part listed twice", () => {
    expect(() => board({}, [])).toThrow("no puzzle document");
    expect(() => board(doc, [grid(), grid()])).toThrow("listed twice");
    expect(() => board(doc, [{ name: "" }])).toThrow("has a name");
  });
});

describe("the SDK's own source", () => {
  it("names no clock, no timer, no chance, no host and no package", () => {
    expect(impure().found).toEqual([]);
  });
});
