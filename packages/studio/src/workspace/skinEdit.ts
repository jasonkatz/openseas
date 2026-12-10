import type { ChangeMotion } from "@openseas/board";
import { DrawingSchema, HOST_MOMENTS, type CueData, type Drawing, type ProjectSkin } from "@openseas/protocol";
import { jsonFile } from "@openseas/projects";
import type { Document } from "@openseas/puzzle";

// What the Sprites and Sounds panels change a skin file by (ADR 0136). Each takes the file's text and gives
// its whole new text: the file is read as it is written, so a key these panels do not know is kept as it is.

type Raw = Record<string, unknown>;
const read = (text: string | undefined): Raw => {
  try {
    const raw = JSON.parse(text ?? "{}") as unknown;
    return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Raw) : {};
  } catch {
    return {};
  }
};
const record = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const DRAWING_KEYS = Object.keys(DrawingSchema.shape);

/** A skin file with one piece redrawn. What the piece holds beside its drawing stays with it. */
export function withPiece(text: string | undefined, name: string, drawing: Drawing): string {
  const skin = read(text);
  const pieces = record(skin.pieces);
  const kept = Object.fromEntries(Object.entries(record(pieces[name])).filter(([k]) => !DRAWING_KEYS.includes(k)));
  return jsonFile({ ...skin, pieces: { ...pieces, [name]: { ...drawing, ...kept } } });
}

/** A skin file with one cue voiced, or with it gone (null): a cue that is gone is played by no event. */
export function withCue(text: string | undefined, name: string, data: CueData | null): string {
  const skin = read(text);
  const cues = { ...record(skin.cues) };
  if (data) cues[name] = data;
  else delete cues[name];
  if (data || skin.events === undefined) return jsonFile({ ...skin, cues });
  const events: Raw = {};
  for (const [event, plays] of Object.entries(record(skin.events))) {
    const p = record(plays);
    events[event] = Array.isArray(p.cues) ? { ...p, cues: p.cues.filter((c) => c !== name) } : p;
  }
  return jsonFile({ ...skin, cues, events });
}

/** A skin file with the cues one event plays. What else the skin says of the event stays. */
export function withEventCues(text: string | undefined, event: string, cues: readonly string[]): string {
  const skin = read(text);
  const events = record(skin.events);
  return jsonFile({ ...skin, events: { ...events, [event]: { ...record(events[event]), cues } } });
}

/** Every moment a skin may voice: the puzzle's events, then the moments its host plays around a round. */
export const voicedMoments = (doc: Document): string[] => [...doc.events.map((e) => e.id), ...HOST_MOMENTS];

/** How many more cues an event may play. */
export const EVENT_CUES_MOST = 4;

// ---- motion (ADR 0161)

/** The board changes a skin's motion plays, in the order a move makes them. A change of state is made at once. */
export const MOTION_CHANGES = ["travel", "arrive", "leave"] as const;
export type MotionChange = (typeof MOTION_CHANGES)[number];
export const EASES = ["linear", "in", "out", "in-out"] as const;
/** The longest any one length may be, as the skin's shape holds it. */
export const MOTION_MOST = 5000;

/** How one board change plays in a skin: nothing where the skin leaves it to the theme. */
export function changeMotion(skin: Pick<ProjectSkin, "motion"> | null | undefined, kind: MotionChange): ChangeMotion | undefined {
  return skin?.motion?.changes?.[kind];
}

const emptied = (skin: Raw, motion: Raw): Raw => {
  const kept = Object.fromEntries(Object.entries(motion).filter(([, v]) => Object.keys(record(v)).length > 0));
  const { motion: _was, ...rest } = skin;
  return Object.keys(kept).length > 0 ? { ...rest, motion: kept } : rest;
};
const ms = (n: number): number => Math.min(MOTION_MOST, Math.max(0, Math.round(n)));

/** A skin file with how one board change plays, or with it left to the theme (null). Only a leave says what it leaves by. */
export function withChangeMotion(text: string | undefined, kind: MotionChange, to: ChangeMotion | null): string {
  const skin = read(text);
  const motion = record(skin.motion);
  const changes = { ...record(motion.changes) };
  if (to === null) delete changes[kind];
  else changes[kind] = { ms: ms(to.ms), ...(to.ease ? { ease: to.ease } : {}), ...(kind === "leave" && to.as ? { as: to.as } : {}) };
  return jsonFile(emptied(skin, { ...motion, changes }));
}

/** Why a name typed cannot be a length's. */
export const lengthProblem = (names: readonly string[], name: string): "empty" | "shape" | "taken" | null =>
  name === "" ? "empty" : !/^[a-z][a-zA-Z0-9]*$/.test(name) || name.length > 32 ? "shape" : names.includes(name) ? "taken" : null;

/** A skin file with one named length, in milliseconds, or with it gone (null). */
export function withLength(text: string | undefined, name: string, to: number | null): string {
  const skin = read(text);
  const motion = record(skin.motion);
  const lengths = { ...record(motion.lengths) };
  if (to === null) delete lengths[name];
  else if (lengthProblem([], name) === null) lengths[name] = ms(to);
  return jsonFile(emptied(skin, { ...motion, lengths }));
}

/** The lengths a board file asks its skin for, by name, in the order it first asks. */
export function lengthsAsked(board: string | undefined): string[] {
  const names = [...(board ?? "").matchAll(/\blength\(\s*(["'`])([a-z][a-zA-Z0-9]*)\1\s*\)/g)].map((m) => m[2]!);
  return [...new Set(names)];
}
