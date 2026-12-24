// A board, running (ADR 0109 decision 6, ADR 0110). It is handed events and the time, and hands back moves. It
// lays every event's board changes on the scene before any board file's code runs, plays an event no part claims
// by the skin's motion, recognises gestures and keys once for every puzzle, holds settling, the ceiling and
// reduced motion, and plays an event the plain way when a part's code throws. It names no clock: a host tells it
// the time on every frame, so a board can be stopped on any frame and drawn again the same, and runs with no screen.
import type { AnyMove, Cell, Direction, Event, Ground, Piece, Settings, Spot } from "@openseas/puzzle";
import { CHANGE_FROM, MARK_MS, STILL_MS, THEME_BEAT, THEME_MOTION, type BoardDef, type BoardPart, type ChangeMotion, type By, type CanvasItem, type Ctx, type Ease, type Field, type Gesture, type Moves, type Mark, type Scene, type ScenePiece, type Sheet, type Skin, type Playback } from "./types.js";

/** What one entry's motion may cost, in milliseconds. Past it the rest is made at once (DOMAIN.md, "Playing it out"). */
export const CEILING = 1000;
/** How long a finger rests on a place before it points at it. */
export const HOLD = 220;
/** How long a press stays on a place before it is a hold. */
export const LONG = 420;
/** How far a press moves, in cells, before it is a swipe. */
export const SWIPE = 0.45;
/** How near the middle of a place a press must come to cross onto it, in cells either way: a line drawn corner to corner never clips the places beside it. */
export const MIDDLE = 0.36;

import { amount, holds as met } from "./when.js";

const EASES: Record<Ease, (t: number) => number> = {
  linear: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) ** 3,
  "in-out": (t) => -(Math.cos(Math.PI * t) - 1) / 2,
};

/** What a board asks of whoever mounts it. */
export interface Host {
  /** A move the player made. */
  move(move: AnyMove): void;
  /** What a move would do, tried on a copy: the events it would report, or null when it would be refused. */
  preview?(move: AnyMove): readonly Event[] | null;
  /** A cue falls due, in step with what is seen: a move travelling, or a cascade step clearing. */
  cue?(name: "move" | "clear", detail: { readonly step: number; readonly size: number }): void;
  /** A part's code failed. The round goes on. */
  fault?(what: string): void;
}

export interface Given {
  /** The round's settings: the board's size is among them. */
  readonly settings: Settings;
  readonly skin: Skin;
  /** The skin's texts, by key. */
  readonly words?: Readonly<Record<string, string>>;
  readonly seat?: number;
  /** The stage of the ladder the round is played at. Left out, the last: every zone and control the puzzle has. */
  readonly stage?: string;
  readonly host: Host;
}

export interface Mounted {
  readonly scene: Scene;
  /** An entry is still playing out: the board takes no touch. */
  readonly busy: boolean;
  /** The clock: the time of the last frame. */
  readonly now: number;
  readonly cursor: Cell;
  /** Each time a part's code failed, as a sentence. */
  readonly faults: readonly string[];
  /** Whether the board takes touches and keys at all. */
  interactive: boolean;
  /** The player asked for reduced motion. */
  reduced: boolean;
  /** The events of one entry of the log, or of the ticks that fell due. Ticks never hold the board. */
  push(events: readonly Event[], cause?: "entry" | "tick"): void;
  /** Moves the clock to `time`, in milliseconds, and plays everything up to it. */
  frame(time: number): void;
  /** A pointer, at a point of the sheet in cells. */
  pointer(kind: "down" | "move" | "up" | "leave", x: number, y: number, by?: "mouse" | "touch"): void;
  /** A key. Gives back whether the board took it. */
  /** A key pressed. `shift` says Shift was down with it: Enter or Space is then a hold. */
  key(key: string, shift?: boolean): boolean;
  /** The places a hint points at, or null. */
  hint(places: readonly Cell[] | null): void;
}

interface Track { readonly piece?: number; readonly delay: number; readonly ms: number; readonly ease: Ease; step(t: number): void }
interface Batch { readonly held: boolean; born: number | null; rank: number; moved: boolean }
interface Group { readonly held: boolean; readonly batch: Batch; readonly start: number; end: number; tracks: Track[]; marks: string[]; leaving: ScenePiece[]; done?: boolean }
interface Fx { readonly id?: string; readonly start: number; readonly ms: number; readonly ease: Ease; step(t: number): void; done?(): void }
type Motion = { readonly kind: "change"; readonly piece: ScenePiece } | { readonly kind: "travel"; readonly piece: ScenePiece; readonly x: number; readonly y: number } | { readonly kind: "arrive"; readonly piece: ScenePiece; readonly from: string } | { readonly kind: "leave"; readonly piece: ScenePiece; readonly from: Cell | null };

const same = (a: Cell | null | undefined, b: Cell | null | undefined): boolean => Boolean(a && b && a.x === b.x && a.y === b.y);
const isCell = (v: unknown): v is Cell => typeof v === "object" && v !== null && typeof (v as Cell).x === "number" && typeof (v as Cell).y === "number";

/** The piece on each cell of the scene's field, row by row: what a screen holds, for a test or a host to read. */
export function seenOf(scene: Scene): (Piece | null)[][] {
  const { width, height } = scene.field ?? { width: 0, height: 0 };
  const rows: (Piece | null)[][] = Array.from({ length: height }, () => Array.from({ length: width }, () => null));
  for (const p of scene.pieces) {
    if (!p.at || p.leaving || !rows[p.at.y] || p.at.x < 0 || p.at.x >= width) continue;
    rows[p.at.y]![p.at.x] = { id: p.id, piece: p.piece, ...(p.kind === undefined ? {} : { kind: p.kind }), ...(p.state === undefined ? {} : { state: p.state }) };
  }
  return rows;
}

/** Mounts a board for one round: a scene laid out by every part's `arrange`, empty until its events arrive. */
export function mount(def: BoardDef, given: Given): Mounted {
  const { document } = def;
  const { settings, skin, host } = given;
  const words = given.words ?? {};
  const faults: string[] = [];
  const fault = (part: string, hook: string, e: unknown): void => {
    const what = `the board part ${part} failed in ${hook}: ${e instanceof Error ? e.message : String(e)}`;
    if (faults.length < 20) faults.push(what);
    host.fault?.(what);
  };
  const whole = (id: string): number => {
    const v = settings[id] ?? document.settings.find((s) => s.id === id)?.default;
    return typeof v === "number" ? v : 0;
  };

  const scene: Scene = { sheet: { width: 0, height: 0 }, field: null, zones: [], controls: [], pieces: [], ground: [], marks: {}, readouts: {}, canvases: [] };
  // What the round's stage has of the zones and the controls: one a layer brings is there once the stage has reached the layer.
  const reached = new Set(document.ladder.slice(0, given.stage === undefined ? undefined : document.ladder.findIndex((x) => x.stage === given.stage) + 1).flatMap((x) => x.adds));
  const there = (what: string, id: string): boolean => !document.layers.some((l) => !reached.has(l.id) && l.brings[what]?.includes(id));
  const zones = document.zones.filter((z) => there("zones", z.id));
  const controls = document.controls.filter((c) => there("controls", c.id));
  const holds = (zone: string): number => {
    const h = zones.find((z) => z.id === zone)?.holds;
    return typeof h === "string" ? whole(h) : (h ?? 0);
  };
  let now = 0;
  let hinted: readonly Cell[] | null = null;
  let cursor: Cell = { x: 0, y: 0 };
  let resting = false;
  let rested: string[] = [];

  const centre = (p: Cell): { x: number; y: number } => ({ x: (scene.field?.x ?? 0) + p.x + 0.5 + (scene.field?.shift?.(p.y) ?? 0), y: (scene.field?.y ?? 0) + p.y + 0.5 + (scene.field?.drop?.(p.x) ?? 0) });
  const onField = (p: Cell): boolean => Boolean(scene.field && Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x < scene.field.width && p.y < scene.field.height);
  /** Where a spot's centre is on the sheet. A zone the sheet does not hold has no place. */
  const spotCentre = (p: Spot): { x: number; y: number } | null => {
    const z = scene.zones.find((x) => x.id === p.zone);
    return z ? { x: z.x + (z.across ? p.spot : 0) + 0.5, y: z.y + (z.across ? 0 : p.spot) + 0.5 } : null;
  };
  const pieceIn = (p: Spot): ScenePiece | null => scene.pieces.find((q) => !q.leaving && q.spot?.zone === p.zone && q.spot.spot === p.spot) ?? null;
  const pieceAt = (p: Cell): ScenePiece | null => scene.pieces.find((q) => !q.leaving && same(q.at, p)) ?? null;

  // ---- each part's own state and what its hooks are handed

  const ctxs = new Map<BoardPart, Ctx<unknown>>();
  for (const part of def.parts) {
    let state: unknown;
    try {
      state = part.state?.();
    } catch (e) {
      fault(part.name, "state", e);
    }
    ctxs.set(part, {
      document,
      settings,
      seat: given.seat ?? 0,
      skin,
      scene,
      state,
      at: pieceAt,
      zone: (id) => Array.from({ length: holds(id) }, (_, spot) => pieceIn({ zone: id, spot })),
      switched: (id) => scene.controls.some((c) => c.id === id && c.on),
      terrain: (p) => (onField(p) ? (scene.ground[p.y]?.[p.x]?.terrain ?? "plain") : "off"),
      length: (name) => skin.motion?.lengths?.[name] ?? 0,
      mark(id, mark) {
        const key = `${part.name}/${id}`;
        if (mark) {
          scene.marks[key] = mark;
          if (resting) rested.push(key);
        } else delete scene.marks[key];
      },
      get hinted() {
        return hinted;
      },
    });
  }

  // ---- arrange

  const fieldOf = (): Field => {
    if (!scene.field) {
      const b = document.board;
      const [width, height] = b.shape === "grid" ? [whole(b.width), whole(b.height)] : [whole(b.sectors), whole(b.rings)];
      scene.field = { shape: "grid", x: 0, y: 0, width, height, terrain: true, pieces: true, drop: null, shift: null };
      scene.ground = Array.from({ length: height }, () => Array.from({ length: width }, () => null));
    }
    return scene.field;
  };
  let sized = false;
  /** A button is as wide as its label asks, to the half cell, and never narrower than two cells. */
  const controlWidth = (label: string): number => Math.max(2, Math.ceil((label.length * 0.26 + 1.1) * 2) / 2);
  const sheet: Sheet = {
    size(width, height) {
      scene.sheet = { width, height };
      sized = true;
    },
    field(at = {}) {
      const f = fieldOf();
      if (at.x !== undefined) f.x = at.x;
      if (at.y !== undefined) f.y = at.y;
      if (at.terrain !== undefined) f.terrain = at.terrain;
      if (at.pieces !== undefined) f.pieces = at.pieces;
      if (at.drop !== undefined) f.drop = at.drop;
      if (at.shift !== undefined) f.shift = at.shift;
      return f;
    },
    zone(id, at) {
      scene.zones = [...scene.zones.filter((z) => z.id !== id), { id, x: at.x, y: at.y, spots: at.spots ?? holds(id), across: at.across ?? true }];
    },
    control(id, at) {
      const c = controls.find((x) => x.id === id);
      if (!c) return;
      const label = words[`control.${id}`] ?? id;
      scene.controls = [...scene.controls.filter((x) => x.id !== id), { id, x: at.x, y: at.y, width: at.width ?? controlWidth(label), label, key: c.key.toUpperCase(), switch: c.move === "none", on: false }];
    },
    readout(id, at) {
      scene.readouts[id] = { x: at.x, y: at.y, text: at.text ?? "", size: at.size ?? 0.5, tone: at.tone ?? "cream", alpha: 1, face: at.face ?? "mono", scale: 1 };
    },
    canvas(id, item) {
      const f = fieldOf();
      const made: CanvasItem = { id, x: item.x ?? f.x, y: item.y ?? f.y, width: item.width ?? f.width, height: item.height ?? f.height, under: item.under ?? false, paint: item.paint };
      scene.canvases = [...scene.canvases.filter((c) => c.id !== id), made];
    },
  };
  for (const part of def.parts) {
    if (!part.arrange) continue;
    try {
      part.arrange(sheet, ctxs.get(part)!);
    } catch (e) {
      fault(part.name, "arrange", e);
    }
  }
  // A board no part laid out is the document's board and nothing else.
  const field = fieldOf();
  if (!sized) scene.sheet = { width: field.x + field.width, height: field.y + field.height };
  // A zone or a control no part placed is laid under everything else, so a puzzle that declares one is played with it
  // whatever draws its board: the zones a row each, then the controls in rows, and the sheet grows to hold them.
  for (const z of zones) {
    if (scene.zones.some((x) => x.id === z.id)) continue;
    const spots = holds(z.id);
    scene.sheet = { width: Math.max(scene.sheet.width, spots), height: scene.sheet.height + 1.25 };
    sheet.zone(z.id, { x: (scene.sheet.width - spots) / 2, y: scene.sheet.height - 1 });
  }
  const unplaced = controls.filter((c) => !scene.controls.some((x) => x.id === c.id));
  for (let i = 0; i < unplaced.length; ) {
    // As many to a row as fit the sheet, and each row centred.
    const row: { id: string; width: number }[] = [];
    let wide = 0;
    for (; i < unplaced.length; i++) {
      const width = controlWidth(words[`control.${unplaced[i]!.id}`] ?? unplaced[i]!.id);
      if (row.length > 0 && wide + 0.25 + width > scene.sheet.width) break;
      wide += (row.length > 0 ? 0.25 : 0) + width;
      row.push({ id: unplaced[i]!.id, width });
    }
    scene.sheet = { width: Math.max(scene.sheet.width, wide), height: scene.sheet.height + 1.25 };
    let x = (scene.sheet.width - wide) / 2;
    for (const c of row) {
      sheet.control(c.id, { x, y: scene.sheet.height - 1, width: c.width });
      x += c.width + 0.25;
    }
  }

  // ---- laying an event's board changes on the scene

  function lay(event: Event): Motion[] {
    const motions: Motion[] = [];
    const leaves = event.changes.flatMap((c) => (c.change === "leave" ? [{ p: pieceAt(c.at), from: c.at, to: c.to }] : []));
    // The zones' own changes are read before anything is set down, as the board's are.
    const gone = (event.spots ?? []).flatMap((c) => (c.change === "leave" ? [pieceIn(c.at)] : []));
    const moved = (event.spots ?? []).flatMap((c) => (c.change === "travel" ? [{ c, piece: pieceIn(c.from) }] : []));
    const taken = event.changes.flatMap((c) => (c.change === "arrive" && typeof c.from !== "string" ? [{ c, from: c.from, piece: pieceIn(c.from) }] : []));
    /** Stands a piece in the scene: in the place of the one it was, where it was one, and else where it belongs. */
    const stand = (piece: Piece, at: Cell | null, spot: Spot | null, was?: ScenePiece | null): ScenePiece => {
      const to = was ? { x: was.x, y: was.y } : at ? centre(at) : (spotCentre(spot!) ?? { x: -9, y: -9 });
      const made: ScenePiece = { ...piece, at, spot, ...to, scale: was?.scale ?? 1, alpha: was?.alpha ?? 1, leaving: false };
      if (was) scene.pieces[scene.pieces.indexOf(was)] = made;
      else scene.pieces.push(made);
      return made;
    };
    for (const p of gone) {
      if (!p) continue;
      p.spot = null;
      p.leaving = true;
      motions.push({ kind: "leave", piece: p, from: null });
    }
    const travels = event.changes.flatMap((c) => (c.change === "travel" ? [{ piece: pieceAt(c.from), to: c.to }] : []));
    for (const { p, from, to } of leaves) {
      if (!p) continue;
      p.at = null;
      // Put in a zone, a piece is the same piece: it goes to its spot and stays.
      const goes = to ? spotCentre(to) : null;
      if (to) p.spot = to;
      if (to && goes) motions.push({ kind: "travel", piece: p, ...goes });
      else if (to) (p.x = -9), (p.y = -9);
      else {
        p.leaving = true;
        motions.push({ kind: "leave", piece: p, from });
      }
    }
    for (const { c, piece } of moved) {
      // What it is comes with the change, so a piece that comes out of a zone nobody sees is shown as it lands.
      const made = stand(c.piece, null, c.to, piece);
      const goes = spotCentre(c.to);
      if (goes) motions.push({ kind: "travel", piece: made, ...goes });
    }
    for (const { c, from, piece } of taken) motions.push({ kind: "travel", piece: stand(c.piece, c.at, null, piece ?? stand(c.piece, null, from)), ...centre(c.at) });
    for (const c of event.spots ?? []) {
      if (c.change === "arrive") motions.push({ kind: "arrive", piece: stand(c.piece, null, c.at), from: c.from });
      else if (c.change === "change") motions.push({ kind: "change", piece: stand(c.piece, null, c.at, pieceIn(c.at)) });
    }
    for (const { piece, to } of travels) {
      if (!piece) continue;
      piece.at = to;
      motions.push({ kind: "travel", piece, ...centre(to) });
    }
    for (const c of event.changes) {
      if (c.change === "arrive" && typeof c.from !== "string") continue;
      if (c.change === "arrive") {
        const piece: ScenePiece = { ...c.piece, at: c.at, ...centre(c.at), scale: 1, alpha: 1, leaving: false };
        scene.pieces.push(piece);
        motions.push({ kind: "arrive", piece, from: c.from as string });
      } else if (c.change === "change" && "piece" in c) {
        const there = pieceAt(c.at);
        // A change that names a piece makes it that piece, whole: it keeps its place and nothing else.
        const made: ScenePiece = there ? { ...c.piece, at: there.at, x: there.x, y: there.y, scale: there.scale, alpha: there.alpha, leaving: false } : { ...c.piece, at: c.at, ...centre(c.at), scale: 1, alpha: 1, leaving: false };
        if (there) scene.pieces[scene.pieces.indexOf(there)] = made;
        else scene.pieces.push(made);
        motions.push({ kind: "change", piece: made });
      } else if (c.change === "change" && "terrain" in c) {
        const row = scene.ground[c.at.y];
        const ground: Ground | null = c.terrain === "plain" ? null : { terrain: c.terrain, ...(c.state === undefined ? {} : { state: c.state }) };
        if (row && c.at.x >= 0 && c.at.x < row.length) row[c.at.x] = ground;
      }
    }
    return motions;
  }

  // ---- playing

  const queue: { batch: Batch; events: Event[] }[] = [];
  let current: Group | null = null;
  let loose: Group[] = [];
  let fx: Fx[] = [];
  let marked = 0;
  let popped = 0;
  const tickMs = document.round.tempo.kind === "ticking" ? document.round.tempo.tickMs : 0;

  /** How far a point is off the field, in cells: a piece coming in fades up over its last cell. */
  const outside = (x: number, y: number): number => {
    const down = field.drop?.(Math.max(0, Math.min(field.width - 1, Math.floor(x - field.x)))) ?? 0;
    const over = field.shift?.(Math.max(0, Math.min(field.height - 1, Math.floor(y - field.y)))) ?? 0;
    return Math.max(0, field.x + over + 0.5 - x, x - (field.x + over + field.width - 0.5), field.y + down + 0.5 - y, y - (field.y + down + field.height - 0.5));
  };

  const pop = (x: number, y: number, text: string, opts: { size: number; face: "body" | "mono"; life: number; rise: number; id?: string }): void => {
    const id = opts.id ?? `fx/${popped++}`;
    const r = { x: Math.min(Math.max(x, 0.6), scene.sheet.width - 0.6), y, text, size: opts.size, tone: "cream", alpha: 1, face: opts.face, scale: 1 };
    scene.readouts[id] = r;
    fx = fx.filter((f) => f.id !== id);
    const still = mounted.reduced;
    fx.push({
      id,
      start: now,
      ms: opts.life,
      ease: "linear",
      step: (t) => {
        // It swells in, rises, and fades over its last third.
        r.scale = still ? 1 : 0.6 + 0.4 * EASES.out(Math.min(1, (t * opts.life) / 180));
        r.y = y - (still ? 0 : opts.rise * EASES.out(t));
        r.alpha = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
      },
      done: () => {
        if (scene.readouts[id] === r) delete scene.readouts[id];
      },
    });
  };

  /** The marks a skin drew for an event, each kept until its group is done and it has been seen. */
  let shown: { key: string; until: number; group: Group }[] = [];
  const beat = (at: number, size: number): void => {
    const b = skin.motion?.beat ?? THEME_BEAT;
    const f = scene.field;
    if (b.ms <= 0 || !f) return;
    const { from, to } = b.strength ?? THEME_BEAT.strength;
    const strength = from + (to - from) * size;
    // Reduced motion keeps the beat as a still flash: the wash stands a moment and is gone, and nothing fades.
    const still = mounted.reduced;
    const places = Array.from({ length: f.width * f.height }, (_, i) => ({ x: i % f.width, y: Math.floor(i / f.width) }));
    fx = fx.filter((x) => x.id !== "beat");
    fx.push({
      id: "beat",
      start: at,
      ms: still ? Math.min(b.ms, STILL_MS) : b.ms,
      ease: "linear",
      step: (t) => (scene.marks.beat = { shape: "wash", places, tone: b.color, alpha: still ? strength : strength * (1 - t) ** 2 }),
      done: () => void delete scene.marks.beat,
    });
  };

  function start(item: { batch: Batch; events: Event[] }, at: number, atOnce = false): Group {
    const { batch, events } = item;
    batch.born ??= at;
    // Past the ceiling whatever is left of an entry is made at once. Reduced motion cuts every change.
    const swift = batch.held && at - batch.born >= CEILING;
    const quick = swift || atOnce || mounted.reduced;
    const group: Group = { held: batch.held, batch, start: at, end: at, tracks: [], marks: [], leaving: [] };
    let wait = 0;
    let cleared = 0;
    for (const event of events) {
      const motions = lay(event);
      for (const m of motions) if (m.kind === "leave") group.leaving.push(m.piece);
      // What a tick takes off the board is heard only where it earned something: a piece rolling out of a hatch is silent.
      if (motions.some((m) => m.kind === "leave") && (batch.held || (event.points ?? 0) > 0)) cleared++;
      if (!batch.moved && batch.held && motions.some((m) => m.kind === "travel")) {
        batch.moved = true;
        host.cue?.("move", { step: 0, size: 1 });
      }

      // What one part asked for, kept apart until it claims the event: a part that declines, or throws, leaves nothing behind.
      const asks = (): { playback: Playback; commit(): void } => {
        const tracks: Track[] = [];
        const drifts: Fx[] = [];
        const marks: Mark[] = [];
        let held = 0;
        let said: { key: string; rank: number } | null = null;
        let played = false;
        const playback: Playback = {
          together: events,
          changes(how = {}) {
            if (played) return 0;
            played = true;
            const given = skin.motion?.changes ?? {};
            const motion = { arrive: given.arrive ?? THEME_MOTION.arrive, leave: given.leave ?? THEME_MOTION.leave, travel: given.travel ?? THEME_MOTION.travel, change: (given.change ?? THEME_MOTION.change) as ChangeMotion };
            const ease = how.ease;
            const lengthOf = (asked: number | ((cells: number) => number) | undefined, fallback: number, cells: number): number => (quick ? 0 : typeof asked === "function" ? asked(cells) : (asked ?? (tickMs > 0 && !batch.held ? tickMs : fallback)));
            // Pieces that come in along one line come in together, as a column: each starts as many cells off as there are of them.
            const coming = new Map<string, number>();
            const lineOf = (from: string, at: Cell): string => `${from}/${from === "left" || from === "right" ? at.y : at.x}`;
            for (const m of motions) if (m.kind === "arrive" && m.piece.at) coming.set(lineOf(m.from, m.piece.at!), (coming.get(lineOf(m.from, m.piece.at!)) ?? 0) + 1);
            // Left to the skin, the places of one event play a stagger apart, in the order the event names them. A part that
            // orders an event its own way keeps its order, and a tick's changes glide together.
            const gap = quick || how.after || (tickMs > 0 && !batch.held) ? 0 : (skin.motion?.stagger ?? 0);
            const turns = new Map<string, number>();
            const turn = (where: Cell): number => {
              const key = `${where.x},${where.y}`;
              if (!turns.has(key)) turns.set(key, turns.size);
              return turns.get(key)!;
            };
            let longest = 0;
            for (const m of motions) {
              const p = m.piece;
              // A change may wait its turn, by where it happens: a chain that goes off one burst at a time.
              const where = m.kind === "leave" ? m.from : p.at;
              const delay = quick || !where ? 0 : how.after ? Math.max(0, how.after(where)) : gap * turn(where);
              if (m.kind === "change") {
                // A piece that becomes another where it stands swells into it, when the skin gives the change a length.
                const ms = quick ? 0 : motion.change.ms;
                if (ms <= 0) continue;
                tracks.push({ piece: p.id, delay, ms, ease: ease ?? motion.change.ease ?? "out", step: (t) => (p.scale = CHANGE_FROM + (1 - CHANGE_FROM) * t) });
                longest = Math.max(longest, delay + ms);
              } else if (m.kind === "travel") {
                const [x0, y0] = [p.x, p.y];
                // Where it goes is read now, so a board that moved its columns as it claimed the event is heard.
                if (p.at) Object.assign(m, centre(p.at));
                const ms = lengthOf(how.travel, motion.travel.ms, Math.max(Math.abs(m.x - x0), Math.abs(m.y - y0)));
                // A tick's travel takes one tick at one speed, so a piece glides.
                tracks.push({ piece: p.id, delay, ms, ease: tickMs > 0 && !batch.held ? "linear" : (ease ?? motion.travel.ease ?? "out"), step: (t) => ((p.x = x0 + (m.x - x0) * t), (p.y = y0 + (m.y - y0) * t)) });
                longest = Math.max(longest, delay + ms);
              } else if (m.kind === "arrive") {
                // A piece dealt to a spot of a zone comes up where it lies.
                const to = p.at ? centre(p.at) : { x: p.x, y: p.y };
                const dir = p.at ? ({ above: [0, -1], below: [0, 1], left: [-1, 0], right: [1, 0] } as Record<string, readonly [number, number]>)[m.from] : undefined;
                const off = dir ? (coming.get(lineOf(m.from, p.at!)) ?? 1) : 0;
                const ms = lengthOf(how.arrive ?? (typeof how.travel === "function" ? how.travel : undefined), motion.arrive.ms, Math.max(1, off));
                const step = dir
                  ? (t: number): void => {
                      p.x = to.x + dir[0] * off * (1 - t);
                      p.y = to.y + dir[1] * off * (1 - t);
                      p.alpha = Math.max(0, 1 - outside(p.x, p.y));
                    }
                  : (t: number): void => {
                      p.x = to.x;
                      p.y = to.y;
                      p.scale = t;
                      p.alpha = t;
                    };
                tracks.push({ piece: p.id, delay, ms, ease: ease ?? motion.arrive.ease ?? "out", step });
                longest = Math.max(longest, delay + ms);
              } else {
                const ms = quick ? 0 : (how.leave ?? motion.leave.ms);
                const fade = motion.leave.as === "fade";
                tracks.push({ piece: p.id, delay, ms, ease: "linear", step: (t) => ((p.alpha = 1 - t), (p.scale = fade ? 1 : 1 - t)) });
                longest = Math.max(longest, delay + ms);
              }
            }
            return longest;
          },
          tween(ms, step, ease = "out") {
            tracks.push({ delay: 0, ms: quick ? 0 : ms, ease, step });
          },
          drift(ms, step, ease = "out") {
            drifts.push({ start: at, ms: quick ? 0 : ms, ease, step });
          },
          wait(ms) {
            held = Math.max(held, swift ? 0 : ms);
          },
          mark(mark) {
            marks.push(mark);
          },
          callout(key, rank = 1) {
            if (!said || rank > said.rank) said = { key, rank };
          },
        };
        return {
          playback,
          commit() {
            for (const t of tracks) t.step(0);
            group.tracks.push(...tracks);
            fx.push(...drifts);
            wait = Math.max(wait, held);
            for (const m of marks) {
              const key = `play/${marked++}`;
              scene.marks[key] = m;
              group.marks.push(key);
            }
            const call = said as { key: string; rank: number } | null;
            if (call && call.rank > batch.rank) {
              batch.rank = call.rank;
              // One callout at a time, over the board's upper middle, bigger the higher it ranks.
              pop(scene.sheet.width / 2, field.y + field.height * 0.42, words[call.key] ?? call.key, { size: 0.76 + Math.min(0.4, call.rank * 0.06), face: "body", life: 900, rise: 0.4, id: "callout" });
            }
          },
        };
      };

      let claimed = false;
      for (const part of def.parts) {
        if (!part.play) continue;
        const ask = asks();
        try {
          if (part.play(event, ask.playback, ctxs.get(part)!) === true) {
            ask.commit();
            claimed = true;
            break;
          }
        } catch (e) {
          // A fault never stops a round: the event plays by the skin's motion alone.
          fault(part.name, "play", e);
          break;
        }
      }
      if (!claimed) {
        const ask = asks();
        ask.playback.changes();
        ask.commit();
      }

      // What the skin shows for the event: its marks, drawn from the event's own places while it plays, and a
      // little longer where it plays in no time. An event made at once shows none.
      const dress = skin.events?.[event.event];
      const placesOf = (field: string | undefined): Cell[] => {
        const v = field === undefined ? undefined : event.fields[field];
        return isCell(v) ? [v] : Array.isArray(v) ? v.filter(isCell) : [];
      };
      if (!swift && !atOnce) {
        for (const m of dress?.marks ?? []) {
          const places = placesOf("ring" in m ? m.ring : m.line);
          if (places.length === 0) continue;
          const key = `skin/${marked++}`;
          scene.marks[key] = { shape: "ring" in m ? "ring" : "line", places, tone: m.color ?? "amber" };
          shown.push({ key, until: at + MARK_MS, group });
        }
        // The beat: one pulse of the whole board on the puzzle's moment, stronger for a bigger one.
        const moment = document.moment;
        if (moment && event.event === moment.event && (moment.when === undefined || met(moment.when, event.fields, settings))) {
          const size = moment.size === undefined ? 0 : (amount(moment.size, event.fields, settings) ?? 0);
          const most = typeof moment.most === "string" ? (amount(moment.most, {}, settings) ?? 1) : (moment.most ?? 1);
          beat(at, Math.max(0, Math.min(1, size / Math.max(1, most))));
        }
      }

      // Points rise from where they were earned: from the place the skin names, and else from everything the event touched.
      if ((event.points ?? 0) > 0) {
        const named = placesOf(dress?.points);
        const cells = named.length > 0 ? named : [...event.changes.map((c) => (c.change === "travel" ? c.to : c.at)), ...Object.values(event.fields).flatMap((v) => (isCell(v) ? [v] : Array.isArray(v) ? v.filter(isCell) : []))];
        const from = cells.length > 0 ? cells.map(centre).reduce((a, b) => ({ x: a.x + b.x / cells.length, y: a.y + b.y / cells.length }), { x: 0, y: 0 }) : { x: scene.sheet.width / 2, y: scene.sheet.height / 2 };
        pop(from.x, from.y, `+${event.points}`, { size: 0.46 + Math.min(0.24, event.points! / 400), face: "mono", life: 950, rise: 0.9 });
      }
    }
    if (cleared > 0) host.cue?.("clear", { step: events[0]?.step ?? 1, size: cleared });
    // A newer motion of a piece takes it over from one still gliding.
    const moved = new Set(group.tracks.flatMap((t) => (t.piece === undefined ? [] : [t.piece])));
    for (const g of loose) g.tracks = g.tracks.filter((t) => t.piece === undefined || !moved.has(t.piece));
    group.end = at + Math.max(wait, ...group.tracks.map((t) => t.delay + t.ms), 0);
    if (batch.held) group.end = Math.min(group.end, Math.max(at, batch.born + CEILING));
    return group;
  }

  const run = (g: Group, time: number): void => {
    for (const t of g.tracks) {
      const local = time - g.start - t.delay;
      if (local < 0) continue;
      t.step(EASES[t.ease](t.ms <= 0 ? 1 : Math.min(1, local / t.ms)));
    }
  };
  const finish = (g: Group): void => {
    for (const t of g.tracks) t.step(1);
    scene.pieces = scene.pieces.filter((p) => !g.leaving.includes(p));
    for (const key of g.marks) delete scene.marks[key];
    g.done = true;
  };

  // ---- gestures

  let press: { from: Cell; over: Cell; x: number; y: number; by: By; at: number; held: boolean; long: boolean; swiped: Direction | null } | null = null;
  /** A press that began on a zone's spot. */
  let lifted: { zone: string; spot: number; by: By } | null = null;
  const spotAt = (x: number, y: number): { zone: string; spot: number } | null => {
    for (const z of scene.zones) {
      const [along, across] = z.across ? [x - z.x, y - z.y] : [y - z.y, x - z.x];
      if (across >= 0 && across < 1 && along >= 0 && along < z.spots) return { zone: z.id, spot: Math.floor(along) };
    }
    return null;
  };
  /** The control under a point of the sheet. */
  const controlAt = (x: number, y: number) => scene.controls.find((c) => x >= c.x && x < c.x + c.width && y >= c.y && y < c.y + 1) ?? null;
  let pressed: string | null = null;
  /** Uses a control: a switch turns over and stays the board's own, and a button makes its move. */
  const use = (id: string): void => {
    const c = scene.controls.find((x) => x.id === id);
    const decl = controls.find((x) => x.id === id);
    if (!c || !decl) return;
    if (c.switch) c.on = !c.on;
    else host.move({ move: decl.move });
  };
  let hover: Cell | null = null;
  const cellAt = (x: number, y: number, clamp: boolean): Cell | null => {
    // A row that stands to the side is found first, then the column within it; a column that stands down, the other way round.
    const row = Math.floor(y - field.y);
    const column = Math.floor(x - field.x - (row >= 0 && row < field.height ? (field.shift?.(row) ?? 0) : 0));
    const c = { x: column, y: Math.floor(y - field.y - (column >= 0 && column < field.width ? (field.drop?.(column) ?? 0) : 0)) };
    if (onField(c)) return c;
    return clamp ? { x: Math.max(0, Math.min(field.width - 1, c.x)), y: Math.max(0, Math.min(field.height - 1, c.y)) } : null;
  };
  const moves: Moves = {
    make: (move) => host.move(move),
    preview: (move) => host.preview?.(move) ?? null,
    get cursor() {
      return cursor;
    },
  };
  /** A gesture goes to the first part that claims it. */
  const say = (gesture: Gesture): boolean => {
    for (const part of def.parts) {
      if (!part.touch) continue;
      try {
        if (part.touch(gesture, moves, ctxs.get(part)!) === true) return true;
      } catch (e) {
        fault(part.name, "touch", e);
      }
    }
    return false;
  };
  const STEPS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  const mounted: Mounted = {
    scene,
    interactive: true,
    reduced: false,
    faults,
    get busy() {
      return Boolean(current?.held) || queue.some((q) => q.batch.held);
    },
    get now() {
      return now;
    },
    get cursor() {
      return cursor;
    },
    push(events, cause = "entry") {
      if (events.length === 0) return;
      const batch: Batch = { held: cause === "entry", born: null, rank: 0, moved: false };
      // Everything in one cascade step plays together, and the next step starts once it is done. Everything one
      // tick set off plays together too, within that tick. So does a run of one event in an entry, outside any step: a board
      // dealt a cell at a time comes in as one, and never a piece after a piece.
      const together = (a: Event, b: Event): boolean =>
        (a.step !== undefined && a.step === b.step) || (!batch.held && a.tick !== undefined && a.tick === b.tick) || (batch.held && a.step === undefined && b.step === undefined && a.event === b.event);
      const groups: Event[][] = [];
      for (const e of events) {
        const group = groups.at(-1);
        if (group && together(e, group[0]!)) group.push(e);
        else groups.push([e]);
      }
      const held = (current?.held ?? false) || queue.some((q) => q.batch.held);
      if (!batch.held && !held) {
        // A round on its own clock is shown as it stands. Whatever still waits is made at once, the tick that was
        // gliding glides on beside the new one, and of what has come only the last tick plays out.
        for (const waiting of queue.splice(0)) finish(start(waiting, now, true));
        if (current) loose.push(current);
        for (const group of groups.slice(0, -1)) finish(start({ batch, events: group }, now, true));
        current = start({ batch, events: groups.at(-1)! }, now);
        return;
      }
      for (const group of groups) queue.push({ batch, events: group });
      // A move never waits on a tick's glide: the glide plays on beside it.
      if (batch.held && current && !current.held) {
        loose.push(current);
        current = null;
      }
    },
    frame(time) {
      now = Math.max(now, time);
      for (const key of rested) delete scene.marks[key];
      rested = [];
      // Each step starts at the moment the one before it ended, whenever the frames fall.
      let at: number | null = null;
      for (;;) {
        if (!current) {
          const next = queue.shift();
          if (!next) break;
          current = start(next, at ?? now);
        }
        if (now < current.end) break;
        finish(current);
        at = current.end;
        current = null;
      }
      loose = loose.filter((g) => {
        if (now < g.end) return run(g, now), true;
        return finish(g), false;
      });
      if (current) run(current, now);
      shown = shown.filter((s) => {
        if (!s.group.done || now < s.until) return true;
        delete scene.marks[s.key];
        return false;
      });
      fx = fx.filter((f) => {
        const t = f.ms <= 0 ? 1 : Math.min(1, (now - f.start) / f.ms);
        f.step(EASES[f.ease](t));
        if (t >= 1) f.done?.();
        return t < 1;
      });
      // A finger resting on a place points at it.
      if (press && press.by === "touch" && !press.held && press.swiped === null && now - press.at >= HOLD) {
        press.held = true;
        if (!mounted.busy) say({ gesture: "point", at: press.from, by: "touch" });
      }
      // A press that stays on its place is a hold, and a part that claims it ends the press.
      if (press && !press.long && press.swiped === null && now - press.at >= LONG) {
        press.long = true;
        if (!mounted.busy && say({ gesture: "hold", at: press.from, by: press.by })) press = null;
      }
      if (!current) {
        resting = true;
        for (const part of def.parts) {
          if (!part.rest) continue;
          try {
            part.rest(now, ctxs.get(part)!, moves);
          } catch (e) {
            fault(part.name, "rest", e);
          }
        }
        resting = false;
      }
    },
    pointer(kind, x, y, by = "mouse") {
      if (kind === "leave") {
        if (press || lifted) say({ gesture: "cancel" });
        press = lifted = pressed = null;
        if (hover) say({ gesture: "leave" });
        hover = null;
        return;
      }
      if (!mounted.interactive) {
        press = lifted = pressed = null;
        return;
      }
      if (kind === "down") {
        // A press on a control is the control's: let go on it, it is used.
        pressed = controlAt(x, y)?.id ?? null;
        if (pressed) return;
        // A press on a zone's spot lifts what is there: let go on the spot it is a pick, and on a place a carry.
        const spot = spotAt(x, y);
        lifted = spot && !mounted.busy ? { ...spot, by } : null;
        if (spot) return;
        const from = cellAt(x, y, false);
        // Until a board settles it takes no touch: a touch is dropped.
        if (!from || mounted.busy) return;
        press = { from, over: from, x, y, by, at: now, held: false, long: false, swiped: null };
        cursor = from;
      } else if (kind === "move") {
        if (press) {
          // A press that comes onto the middle of another place crosses onto it: a line drawn through places, a place at a time.
          const over = cellAt(x, y, false);
          if (over && !same(press.over, over) && !mounted.busy) {
            const c = centre(over);
            if (Math.abs(x - c.x) < MIDDLE && Math.abs(y - c.y) < MIDDLE) {
              press.over = over;
              say({ gesture: "cross", from: press.from, at: over, by: press.by });
            }
          }
          const [dx, dy] = [x - press.x, y - press.y];
          if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
          const direction: Direction = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
          if (press.swiped === direction) return;
          press.swiped = direction;
          if (!mounted.busy && say({ gesture: "swipe", from: press.from, direction, by: press.by })) press = null;
        } else if (by === "mouse") {
          const at = mounted.busy ? null : cellAt(x, y, false);
          if (!at) {
            if (hover) say({ gesture: "leave" });
            hover = null;
          } else if (!same(hover, at)) {
            hover = at;
            say({ gesture: "point", at, by: "mouse" });
          }
        }
      } else {
        const on = pressed;
        pressed = null;
        if (on) {
          if (!mounted.busy && controlAt(x, y)?.id === on) use(on);
          return;
        }
        const l = lifted;
        lifted = null;
        if (l && !mounted.busy) {
          const to = cellAt(x, y, false);
          const spot = spotAt(x, y);
          if (to) {
            cursor = to;
            say({ gesture: "carry", zone: l.zone, spot: l.spot, to, by: l.by });
          } else if (spot && spot.zone === l.zone && spot.spot === l.spot) say({ gesture: "pick", zone: l.zone, spot: l.spot, by: l.by });
          else say({ gesture: "cancel" });
          return;
        }
        const p = press;
        press = null;
        if (!p || mounted.busy) return;
        const to = cellAt(x, y, true)!;
        cursor = to;
        say(same(p.from, to) ? { gesture: "tap", at: to, by: p.by } : { gesture: "drag", from: p.from, to, by: p.by });
      }
    },
    key(key, shift = false) {
      if (!mounted.interactive) return false;
      const step = STEPS[key];
      if (step) {
        if (mounted.busy) return true;
        const from = cursor;
        const to = { x: cursor.x + step[0], y: cursor.y + step[1] };
        if (onField(to)) {
          cursor = to;
          if (say({ gesture: "point", at: to, by: "keys" })) return true;
          cursor = from;
        }
        // An arrow no part takes as a point is a swipe that way: a board whose move names no place is still played by keys.
        say({ gesture: "swipe", from, direction: key === "ArrowLeft" ? "left" : key === "ArrowRight" ? "right" : key === "ArrowUp" ? "up" : "down", by: "keys" });
        return true;
      }
      if (key === " " || key === "Enter") {
        if (!mounted.busy) say({ gesture: shift ? "hold" : "tap", at: cursor, by: "keys" });
        return true;
      }
      // A control's own letter uses it, and a digit picks a spot of the first zone the player takes from, counted from 1.
      const letter = key.length === 1 ? key.toUpperCase() : "";
      const control = scene.controls.find((c) => c.key === letter);
      if (control) {
        if (!mounted.busy) use(control.id);
        return true;
      }
      const takes = zones.find((z) => z.player === "takes");
      if (takes && /^[1-9]$/.test(key) && Number(key) <= holds(takes.id)) {
        if (!mounted.busy) say({ gesture: "pick", zone: takes.id, spot: Number(key) - 1, by: "keys" });
        return true;
      }
      if (key === "Escape") {
        say({ gesture: "cancel" });
        return true;
      }
      return false;
    },
    hint(places) {
      hinted = places && places.length > 0 ? places : null;
    },
  };
  return mounted;
}

/** Runs a board's clock on until everything it was handed has played out: for a test, or a host that draws one still frame. */
export function settle(mounted: Mounted): void {
  for (let n = 0; n < 1000 && mounted.busy; n++) mounted.frame(mounted.now + CEILING);
  mounted.frame(mounted.now + CEILING * 2);
}
