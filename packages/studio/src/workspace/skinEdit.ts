import { DrawingSchema, HOST_MOMENTS, type CueData, type Drawing } from "@openseas/protocol";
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
