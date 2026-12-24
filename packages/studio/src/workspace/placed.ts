import { sectionOf } from "@openseas/projects";
import type { Document, SettingDecl } from "@openseas/puzzle";
import type { DocumentChapter } from "./modes.js";

/**
 * Where every setting of a document stands on the page (ADR 0156 decision 3): under the declaration that reads it, and
 * one that only the rules read under the list it sizes. A setting stands once, under the first thing that names it, in
 * the order the chapters are read: an ending, the board's shape, a piece, a draw, a payout, a multiplier, the streak,
 * the moment, a gauge. What is left goes by its group: the board's under its shape, the pace under the tempo, the
 * deal's under its draws, and what counts under Scoring.
 */
export interface Placed {
  /** Round: by ending, then the pace. */
  readonly endings: Readonly<Record<string, SettingDecl[]>>;
  readonly tempo: SettingDecl[];
  /** Board: the settings its shape names, then the rest of the board's. */
  readonly shape: SettingDecl[];
  readonly pieces: Readonly<Record<string, SettingDecl[]>>;
  /** Deal: by draw, then the rest of the deal's. */
  readonly draws: Readonly<Record<string, SettingDecl[]>>;
  readonly deal: SettingDecl[];
  /** Scoring. */
  readonly payouts: Readonly<Record<string, SettingDecl[]>>;
  readonly multipliers: Readonly<Record<string, SettingDecl[]>>;
  readonly streak: SettingDecl[];
  readonly tasks: Readonly<Record<string, SettingDecl[]>>;
  readonly moment: SettingDecl[];
  readonly gauges: Readonly<Record<string, SettingDecl[]>>;
  readonly scoring: SettingDecl[];
}

export function placed(doc: Document): Placed {
  const left = new Map(doc.settings.map((s) => [s.id, s]));
  const take = (...ids: readonly unknown[]): SettingDecl[] =>
    ids.flatMap((id) => {
      const s = typeof id === "string" ? left.get(id) : undefined;
      if (!s) return [];
      left.delete(s.id);
      return [s];
    });
  const each = <T extends { id: string }>(list: readonly T[], names: (it: T) => readonly unknown[]): Record<string, SettingDecl[]> => Object.fromEntries(list.map((it) => [it.id, take(...names(it))]));
  const endings = each(doc.round.ends, (e) => [e.setting]);
  const dims = doc.board.shape === "grid" ? take(doc.board.width, doc.board.height) : take(doc.board.rings, doc.board.sectors);
  const pieces = each(doc.pieces, (p) => (p.states && !Array.isArray(p.states) ? [p.states.count] : []));
  const draws = each(doc.deal.draws, (d) => [...d.reads, typeof d.when === "object" ? d.when.every : null]);
  const payouts = each(doc.payouts, (p) => [...p.reads, p.cap]);
  const multipliers = each(doc.multipliers, (m) => ["percent" in m.by ? m.by.percent : m.by.table]);
  const streak = doc.streak ? take(doc.streak.grace) : [];
  const tasks = each(doc.tasks, (k) => [k.setting, k.steps]);
  const moment = doc.moment ? take(doc.moment.most) : [];
  const gauges = each(doc.gauges, (g) => [g.most, g.danger]);
  const rest = (section: ReturnType<typeof sectionOf>): SettingDecl[] => take(...[...left.values()].filter((s) => sectionOf(doc, s) === section).map((s) => s.id));
  return { endings, tempo: [...rest("round"), ...rest("pace")], shape: [...dims, ...rest("board")], pieces, draws, deal: rest("deal"), payouts, multipliers, streak, tasks, moment, gauges, scoring: rest("scoring") };
}

const under = (by: Readonly<Record<string, SettingDecl[]>>): SettingDecl[] => Object.values(by).flat();

/** A chapter's settings, in the order the chapter shows them. */
export function settingsOf(p: Placed, chapter: DocumentChapter): SettingDecl[] {
  if (chapter === "round") return [...under(p.endings), ...p.tempo];
  if (chapter === "board") return [...p.shape, ...under(p.pieces)];
  if (chapter === "deal") return [...under(p.draws), ...p.deal];
  if (chapter === "scoring") return [...under(p.payouts), ...under(p.multipliers), ...p.streak, ...under(p.tasks), ...p.moment, ...under(p.gauges), ...p.scoring];
  return [];
}

/** The chapter a setting is changed in. */
export function chapterOfSetting(doc: Document, id: string): DocumentChapter {
  const p = placed(doc);
  return (["round", "board", "deal", "scoring"] as const).find((c) => settingsOf(p, c).some((s) => s.id === id)) ?? "deal";
}
