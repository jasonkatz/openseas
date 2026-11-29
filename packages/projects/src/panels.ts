// The panels a document describes (ADR 0102). Each setting carries its label, its line of description, its
// bounds and its group, so the workspace builds Setup, Tuning and Scoring from the document alone, and an
// edit is a new document. Nothing here names a puzzle.
import { TIERS, type Amount, type Document, type Evaluation, type PayoutDecl, type Setting, type SettingDecl, type StreakDecl, type Tier } from "@openseas/puzzle";

/** The workspace's modes that are built from settings. */
export type PanelMode = "setup" | "tuning" | "scoring";

/** Which mode a setting's group sits in: the board and the round's length in Setup, the deal in Tuning, what pays in Scoring. */
export const MODE_OF_GROUP: Readonly<Record<SettingDecl["group"], PanelMode>> = { board: "setup", tempo: "setup", deal: "tuning", scoring: "scoring" };

/** The settings a mode shows, in the order the document declares them. */
export const settingsIn = (doc: Document, mode: PanelMode): SettingDecl[] => doc.settings.filter((s) => MODE_OF_GROUP[s.group] === mode);

/** A setting's name in a panel. */
export const labelOf = (s: Pick<SettingDecl, "id" | "label">): string => s.label ?? s.id;

/** The document with one setting's value changed. */
export function withSetting(doc: Document, id: string, value: Setting): Document {
  if (!doc.settings.some((s) => s.id === id)) throw new Error(`no setting ${id}`);
  return { ...doc, settings: doc.settings.map((s) => (s.id === id ? { ...s, default: value } : s)) };
}

/** The document with one payout's growth or cap changed. A cap of null takes the cap off. */
export function withPayout(doc: Document, id: string, patch: { growth?: PayoutDecl["growth"]; cap?: Amount | null }): Document {
  return {
    ...doc,
    payouts: doc.payouts.map((p) => {
      if (p.id !== id) return p;
      const { cap: _cap, ...rest } = p;
      const cap = patch.cap === undefined ? p.cap : patch.cap;
      return { ...rest, ...(patch.growth ? { growth: patch.growth } : {}), ...(cap === null || cap === undefined ? {} : { cap }) };
    }),
  };
}

/** The document with its streak's grace changed. */
export const withStreak = (doc: Document, patch: Partial<Pick<StreakDecl, "grace">>): Document => (doc.streak ? { ...doc, streak: { ...doc.streak, ...patch } } : doc);

/** Tier starts a puzzle with none is given to begin from: evenly apart, for the author to move by hand. */
export const FIRST_TIER_STARTS: Evaluation = { tierStarts: { steady: 100, sharp: 200, masterful: 300, legendary: 400 }, paceWindowSeconds: 10 };

/** The document with where one tier starts changed, or the pace window. Null takes the judgement off. */
export function withEvaluation(doc: Document, patch: { tier?: Exclude<Tier, "green">; at?: number; paceWindowSeconds?: number } | null): Document {
  if (patch === null) {
    const { evaluation: _e, ...rest } = doc;
    return rest as Document;
  }
  const e = doc.evaluation ?? FIRST_TIER_STARTS;
  return {
    ...doc,
    evaluation: {
      tierStarts: patch.tier && patch.at !== undefined ? { ...e.tierStarts, [patch.tier]: patch.at } : e.tierStarts,
      paceWindowSeconds: patch.paceWindowSeconds ?? e.paceWindowSeconds,
    },
  };
}

/** The four tiers whose start a puzzle sets. Green starts at zero. */
export const SET_TIERS = TIERS.filter((t): t is Exclude<Tier, "green"> => t !== "green");

/** The growths a payout may have. */
export const GROWTHS: readonly PayoutDecl["growth"][] = ["flat", "linear", "superlinear", "stepped"];

/** The text a list setting is typed as, and read back from. Null when it is not a list of whole numbers. */
export const listText = (v: readonly number[]): string => v.join(", ");
export function readList(text: string): number[] | null {
  const parts = text.split(/[,\s]+/).filter(Boolean);
  const nums = parts.map(Number);
  return nums.every((n) => Number.isInteger(n)) ? nums : null;
}

/** One line for a commit, saying what an edit changed. */
export function settingSummary(doc: Document, id: string, value: Setting): string {
  const before = doc.settings.find((s) => s.id === id)?.default;
  return `${id}: ${JSON.stringify(before)} -> ${JSON.stringify(value)}`;
}
