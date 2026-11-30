// The panels a document describes (ADR 0102). Each setting carries its label, its line of description, its
// bounds and its group, so the workspace builds Setup, Tuning, Scoring and Rating from the document alone, and an
// edit is a new document. Nothing here names a puzzle.
import { TIERS, type Amount, type Document, type Evaluation, type PayoutDecl, type Setting, type SettingDecl, type StreakDecl, type Tier } from "@openseas/puzzle";

/** The workspace's modes that are built from settings. */
export type PanelMode = "setup" | "tuning" | "scoring";

/**
 * The sections a panel cuts its settings into (ADR 0139). A setting's group names its section, but for tempo,
 * which is two things: the round's own length and limit, which an ending reads, and its pace, everything else
 * that sets how fast a round moves. The document says which is which, so nothing is written twice.
 */
export const SECTIONS = ["board", "round", "deal", "pace", "scoring"] as const;
export type Section = (typeof SECTIONS)[number];

/** Which mode each section sits in: the board and the round's length in Setup, the deal and the pace in Tuning, what pays in Scoring. */
export const MODE_OF_SECTION: Readonly<Record<Section, PanelMode>> = { board: "setup", round: "setup", deal: "tuning", pace: "tuning", scoring: "scoring" };

/** The section a setting is tuned in. */
export function sectionOf(doc: Pick<Document, "round">, s: Pick<SettingDecl, "id" | "group">): Section {
  if (s.group !== "tempo") return s.group;
  return (doc.round?.ends ?? []).some((e) => (e as { setting?: string }).setting === s.id) ? "round" : "pace";
}

/** The mode a setting is tuned in. */
export const modeOfSetting = (doc: Pick<Document, "round">, s: Pick<SettingDecl, "id" | "group">): PanelMode => MODE_OF_SECTION[sectionOf(doc, s)] ?? "tuning";

/** The settings a mode shows, in the order the document declares them. */
export const settingsIn = (doc: Document, mode: PanelMode): SettingDecl[] => doc.settings.filter((s) => modeOfSetting(doc, s) === mode);

/**
 * Scoring's settings, each beside what it sizes (ADR 0139): a payout's are the settings it reads and its cap, a
 * multiplier's the setting it scales by, the streak's its grace. A setting is shown once, under the first that
 * names it, and one nothing names is left in `rest`. Only a scoring setting is taken: one of another section
 * stays in its own mode.
 */
export function scoringBy(doc: Document): { payouts: Record<string, SettingDecl[]>; multipliers: Record<string, SettingDecl[]>; streak: SettingDecl[]; rest: SettingDecl[] } {
  const left = new Map(settingsIn(doc, "scoring").map((s) => [s.id, s]));
  const take = (ids: readonly unknown[]): SettingDecl[] =>
    ids.flatMap((id) => {
      const s = typeof id === "string" ? left.get(id) : undefined;
      if (!s) return [];
      left.delete(s.id);
      return [s];
    });
  const payouts = Object.fromEntries(doc.payouts.map((p) => [p.id, take([...p.reads, p.cap])]));
  const multipliers = Object.fromEntries(doc.multipliers.map((m) => [m.id, take(["percent" in m.by ? m.by.percent : m.by.table])]));
  const streak = doc.streak ? take([doc.streak.grace]) : [];
  return { payouts, multipliers, streak, rest: [...left.values()] };
}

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
