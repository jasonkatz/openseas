import { GAME_PROJECTS } from "@openseas/projects";
import { advance, DIRECTIONS, play, read, start, type AnyMove, type Cell, type Direction, type Event, type Round } from "@openseas/puzzle";

/**
 * A gunner for planning Gunnery's pictures in Node, on the same document the page plays. Every tick it looks at each
 * piece on the deck, picks where it should go (the nearest turret that wants it, one that has not fired since the
 * last broadside first; a hatch when no turret does), and sets the tile under the piece to send it the first step of
 * the shortest way there: an arrow laid or turned, or lifted where the piece would roll that way on its own.
 */
export const composed = GAME_PROJECTS.gunnery.composed;
export const TICK = (composed.document.round.tempo as { tickMs: number }).tickMs;
const setting = (id: string): number => composed.document.settings.find((s) => s.id === id)!.default as number;
export const W = setting("width");
export const H = setting("height");

const PIECES = ["cell", "sabot", "slug", "coolant"];
const TURRET = ["empty", "one", "two", "full", "jammed"];
const STEP: Record<Direction, Cell> = { right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, up: { x: 0, y: -1 } };
const k = (c: Cell): string => `${c.x},${c.y}`;
const add = (c: Cell, d: Direction): Cell => ({ x: c.x + STEP[d].x, y: c.y + STEP[d].y });

/** A move and the round time it is made at. */
export interface Timed {
  readonly at: number;
  readonly move: AnyMove;
}
/** Everything a planned round did, a tick at a time. */
export interface Planned {
  readonly seed: string;
  readonly moves: readonly Timed[];
  /** Every event, each with the tick it came on. */
  readonly events: readonly (Event & { readonly n: number })[];
  readonly round: Round;
}

type Ground = ReturnType<typeof read>["ground"];
const terrainAt = (g: Ground, c: Cell): string => (c.y < 0 || c.y >= H || c.x < 0 || c.x >= W ? "wall" : (g[c.y]![c.x]?.terrain ?? "plain"));
const stateAt = (g: Ground, c: Cell): string | undefined => g[c.y]?.[c.x]?.state;
const plank = (g: Ground, c: Cell): boolean => ["plain", "arrow"].includes(terrainAt(g, c));

/** Whether a turret takes this piece without jamming. */
const takes = (turret: string, piece: string): boolean => (piece === "coolant" ? turret === "jammed" : TURRET.indexOf(turret) === PIECES.indexOf(piece));

/** The first step from `from` of the shortest way over planks to any of `goals`, and how long it is. */
function firstStep(g: Ground, from: Cell, goals: ReadonlySet<string>): { d: Direction; length: number } | null {
  const seen = new Map<string, Direction | null>([[k(from), null]]);
  let frontier: Cell[] = [from];
  for (let length = 1; frontier.length > 0 && length < W * H; length++) {
    const next: Cell[] = [];
    for (const c of frontier) {
      for (const d of DIRECTIONS) {
        const to = add(c, d);
        if (seen.has(k(to))) continue;
        const first = seen.get(k(c)) ?? d;
        if (goals.has(k(to))) return { d: first, length };
        if (!plank(g, to)) continue;
        seen.set(k(to), first);
        next.push(to);
      }
    }
    frontier = next;
  }
  return null;
}

/** Where a piece heads next if nothing is changed: the arrow under it, else its own heading; turned where that is shut. */
function rollsTo(g: Ground, at: Cell, heading: Direction, piece: string): Direction {
  const first = (terrainAt(g, at) === "arrow" ? stateAt(g, at) : heading) as Direction;
  const open = (d: Direction): boolean => {
    const to = add(at, d);
    const t = terrainAt(g, to);
    if (t === "plain" || t === "arrow" || t === "hatch") return true;
    if (t !== "turret") return false;
    const s = stateAt(g, to) ?? "empty";
    return s !== "full" && (piece === "coolant" || s !== "jammed");
  };
  const turned = (q: number): Direction => DIRECTIONS[(DIRECTIONS.indexOf(first) + q) % 4]!;
  return [0, 1, 3, 2].map(turned).find(open) ?? first;
}

export interface BotOptions {
  /** Until when the round is played. */
  readonly until: number;
  /** Moves made on the tick their time falls in, before the bot's own. */
  readonly script?: readonly Timed[];
  /** Whether the bot plays at all (false: the script alone). */
  readonly steer?: boolean;
}

/** Play a round from `seed` a tick at a time, the bot steering. */
export function plan(seed: string, opts: BotOptions): Planned {
  let round = start(composed, { seed }) as Round;
  const moves: Timed[] = [];
  const events: (Event & { n: number })[] = [...round.last.events.map((e) => ({ ...e, n: 0 }))];
  const fired = new Set<string>();
  const script = [...(opts.script ?? [])].sort((a, b) => a.at - b.at);
  const make = (move: AnyMove, at: number): void => {
    const next = play(round, move, { at }) as Round;
    if (next.last.refused) return;
    round = next;
    moves.push({ at, move });
    events.push(...round.last.events.map((e) => ({ ...e, n: e.tick ?? 0 })));
  };
  for (let n = 1; n * TICK <= opts.until; n++) {
    round = advance(round, { at: n * TICK }) as Round;
    for (const e of round.last.events) {
      events.push({ ...e, n: e.tick ?? n });
      if (e.event === "fire") fired.add(k(e.fields.at as Cell));
      if (e.event === "broadside") fired.clear();
    }
    if (read(round, { at: n * TICK }).ended) break;
    // Moves are made a little after the tick, as a hand would, and act on the next.
    const when = n * TICK + 20;
    // A scripted move is made on the tick it falls in, at the same moment as the bot's.
    while (script.length > 0 && script[0]!.at < (n + 1) * TICK) make(script.shift()!.move, when);
    if (opts.steer === false) continue;
    const r = read(round);
    const g = r.ground;
    const turrets: Cell[] = [];
    const hatches = new Set<string>();
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const t = terrainAt(g, { x, y });
        if (t === "turret") turrets.push({ x, y });
        if (t === "hatch") hatches.add(k({ x, y }));
      }
    const pieces = r.board.flatMap((row, y) => row.map((p, x) => ({ p, at: { x, y } }))).filter((q) => q.p !== null) as { p: { id: number; piece: string; state: Direction }; at: Cell }[];
    pieces.sort((a, b) => a.p.id - b.p.id);
    const claimed = new Set<string>();
    for (const { p, at } of pieces) {
      if (!plank(g, at)) continue;
      // The nearest turret that takes it, by steps, a turret that has fired waiting its turn behind the rest.
      let best: { d: Direction; cost: number; turret: string } | null = null;
      for (const t of turrets) {
        if (claimed.has(k(t)) || !takes(stateAt(g, t) ?? "empty", p.piece)) continue;
        const step = firstStep(g, at, new Set([k(t)]));
        if (!step) continue;
        const cost = step.length + (fired.has(k(t)) ? 8 : 0);
        if (!best || cost < best.cost) best = { d: step.d, cost, turret: k(t) };
      }
      const way = best ?? (() => {
        const s = firstStep(g, at, hatches);
        return s ? { d: s.d, cost: s.length, turret: "" } : null;
      })();
      if (!way) continue;
      if (best) claimed.add(best.turret);
      const own = rollsTo(g.map((row, y) => row.map((c, x) => (x === at.x && y === at.y && c?.terrain === "arrow" ? null : c))), at, p.state, p.piece);
      const now = rollsTo(g, at, p.state, p.piece);
      if (now === way.d) continue;
      if (own === way.d && terrainAt(g, at) === "arrow") make({ move: "remove", at }, when);
      else make({ move: "arrow", at, heading: way.d }, when);
    }
  }
  return { seed, moves, events, round };
}

/** The board as the page publishes it (`data-ground`, `data-view`), for checking the page against the plan. */
export function groundText(round: Round): string {
  return read(round).ground.map((row) => row.map((g) => (g ? g.terrain : ".")).join(" ")).join("/");
}
