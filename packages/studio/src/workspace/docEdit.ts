import type { Document } from "@openseas/puzzle";

/**
 * The document with one of its own fixed choices changed (ADR 0146 decision 3, ADR 0157): a closed choice of the
 * shape, a flag, or a whole number the document holds itself. Each gives back a document of the same shape, with
 * every other key as it was, and the same document where nothing would change. None adds, removes or renames a
 * declaration.
 */

type Tempo = Document["round"]["tempo"];
type Gesture = Document["moves"][number]["gesture"];

/** The tick a round is given when it is first set ticking. */
export const FIRST_TICK_MS = 200;

/** A whole number of at least one, or null for anything else: what a tick and a log cap may be. */
export const wholeFrom = (text: string): number | null => (/^\d+$/.test(text.trim()) && Number(text) >= 1 ? Number(text) : null);

/** The tempo set still or ticking. A round set ticking again keeps no tick from before: it starts at `tickMs`. */
export function withTempo(doc: Document, kind: Tempo["kind"], tickMs: number = FIRST_TICK_MS): Document {
  if (doc.round.tempo.kind === kind) return doc;
  return { ...doc, round: { ...doc.round, tempo: kind === "ticking" ? { kind, tickMs } : { kind } } };
}

/** How long a tick of a ticking round is. A still round has none. */
export function withTick(doc: Document, tickMs: number): Document {
  const tempo = doc.round.tempo;
  if (tempo.kind !== "ticking" || tempo.tickMs === tickMs) return doc;
  return { ...doc, round: { ...doc.round, tempo: { kind: "ticking", tickMs } } };
}

/** What one ending counts: a budget of moves, or the clock. */
export function withEnding(doc: Document, id: string, by: Document["round"]["ends"][number]["by"]): Document {
  if (!doc.round.ends.some((e) => e.id === id && e.by !== by)) return doc;
  return { ...doc, round: { ...doc.round, ends: doc.round.ends.map((e) => (e.id === id ? { ...e, by } : e)) } };
}

/** The most entries one round's log may hold. */
export const withLogLimit = (doc: Document, logLimit: number): Document => (doc.round.logLimit === logLimit ? doc : { ...doc, round: { ...doc.round, logLimit } });

/** The move the puzzle is built around: one of its own moves, and nothing else. */
export const withVerb = (doc: Document, verb: string): Document => (doc.verb === verb || !doc.moves.some((m) => m.id === verb) ? doc : { ...doc, verb });

/** The gesture that makes one move. */
export function withGesture(doc: Document, id: string, gesture: Gesture): Document {
  if (!doc.moves.some((m) => m.id === id && m.gesture !== gesture)) return doc;
  return { ...doc, moves: doc.moves.map((m) => (m.id === id ? { ...m, gesture } : m)) };
}

/** What the puzzle offers a player who is learning. */
export function withTeaching(doc: Document, patch: Partial<Document["teaching"]>): Document {
  const teaching = { ...doc.teaching, ...patch };
  return teaching.preview === doc.teaching.preview && teaching.hint === doc.teaching.hint ? doc : { ...doc, teaching };
}

/**
 * The board's shape changed between a grid and rings. The two numbers that size one size the other: a grid's width
 * is the rings' sectors and its height the rings, so the board is as many cells either way. A grid made from rings
 * is touched four ways and has no rim.
 */
export function withShape(doc: Document, shape: Document["board"]["shape"]): Document {
  const b = doc.board;
  if (b.shape === shape) return doc;
  if (b.shape === "grid") return { ...doc, board: { shape: "rings", rings: b.height, sectors: b.width } };
  return { ...doc, board: { shape: "grid", width: b.sectors, height: b.rings, touch: 4, rim: false } };
}

/** How many ways a grid's cell is touched, and whether it has a rim. Rings have neither. */
export function withGrid(doc: Document, patch: { touch?: 4 | 8; rim?: boolean }): Document {
  const b = doc.board;
  if (b.shape !== "grid") return doc;
  const next = { ...b, ...patch };
  return next.touch === b.touch && next.rim === b.rim ? doc : { ...doc, board: next };
}
