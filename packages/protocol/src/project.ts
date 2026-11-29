import { z } from "zod";

/**
 * A puzzle the game deals from a project folder (ADR 0102, ADR 0106) has no wire shapes of its own: every
 * one is played by entries and dealt on settings, and its document says what each holds. The server holds
 * an entry to the document when it replays it.
 */

const Place = z.object({ x: z.int().min(0).max(63), y: z.int().min(0).max(63) });
const FieldValue = z.union([Place, z.array(Place).max(64), z.string().max(64), z.number(), z.boolean()]);

/** A move or a signal, at its time in milliseconds from the round's start. */
export const ProjectEntrySchema = z.union([
  z.object({ move: z.record(z.string().max(32), FieldValue).and(z.object({ move: z.string().min(1).max(32) })), at: z.int().min(0).max(24 * 3600 * 1000) }),
  z.object({ signal: z.object({ signal: z.string().min(1).max(32), value: FieldValue }), at: z.int().min(0).max(24 * 3600 * 1000) }),
]);
export type ProjectEntryWire = z.infer<typeof ProjectEntrySchema>;

/** A value for each setting a project's document declares. Its document bounds each one. */
export const ProjectSettingsSchema = z.record(z.string().min(1).max(64), z.union([z.number(), z.boolean(), z.array(z.number()).max(64)]));
export type ProjectSettingsWire = z.infer<typeof ProjectSettingsSchema>;
