import type { Composed } from "@openseas/puzzle";
import { jsonFile, type ProjectEntry } from "@openseas/projects";
import { entriesAt, standing, type Standing, type Take, type TakeRecord } from "./takes.js";

/**
 * Scenarios (ADR 0147 decision 14): a pin saved under a name into the project's folder, in `scenarios.json`,
 * so it travels with the project. One is a seed, a stage, the log up to the pin and its record. It follows the
 * project as a take does and may stop holding; it is no witness round, and no part of what makes a project valid.
 */
export interface Scenario {
  readonly name: string;
  readonly seed: string;
  readonly stage: string;
  readonly log: readonly ProjectEntry[];
  readonly records: readonly TakeRecord[];
  /** On a ticking puzzle, the time the pin stood at, in milliseconds of the round's own time. */
  readonly until?: number;
}

/** The scenarios a project's file holds. A file that is missing or cannot be read holds none. */
export function readScenarios(text: string | undefined): Scenario[] {
  if (!text) return [];
  try {
    const all = (JSON.parse(text) as { scenarios?: unknown }).scenarios;
    return Array.isArray(all) ? (all as Scenario[]).filter((s) => s && typeof s.name === "string" && typeof s.seed === "string" && Array.isArray(s.log) && Array.isArray(s.records)) : [];
  } catch {
    return [];
  }
}

/** The file as the workspace writes it. */
export const writeScenarios = (scenarios: readonly Scenario[]): string => jsonFile({ scenarios });

/** A take up to a pin, as a scenario of that name: on a still take `at` moves, on a ticking one every entry at or before `at` milliseconds. */
export function scenarioOf(take: Take, at: number, name: string, live: boolean): Scenario {
  const count = entriesAt(take, live, at);
  return { name, seed: take.seed, stage: take.stage, log: take.log.slice(0, count), records: take.records.slice(0, count), ...(live ? { until: at } : {}) };
}

/** The scenarios with one saved: in the place of the one of its name, else last. A name is one scenario's. */
export const saved = (all: readonly Scenario[], one: Scenario): Scenario[] => (all.some((s) => s.name === one.name) ? all.map((s) => (s.name === one.name ? one : s)) : [...all, one]);

/** A scenario as a take to put on the timeline: named for it, and pinned where it ends. Its id and number are the timeline's to give. */
export function takeOf(scenario: Scenario): Omit<Take, "id" | "n"> {
  const end = scenario.until ?? scenario.log.length;
  return { seed: scenario.seed, stage: scenario.stage, log: scenario.log, records: scenario.records, until: scenario.until ?? 0, from: null, name: scenario.name, scenario: scenario.name, pins: end > 0 ? [{ at: end, name: scenario.name }] : [] };
}

/** How a scenario stands on the project as it is now, or null where the project cannot deal it at all. */
export function scenarioStands(composed: Composed, scenario: Scenario): Standing | null {
  try {
    return standing(composed, { ...takeOf(scenario), id: "", n: 0 });
  } catch {
    return null;
  }
}
