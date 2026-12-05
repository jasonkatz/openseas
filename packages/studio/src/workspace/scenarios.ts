import { replay, start, witnessOf, type AnyMove, type Composed, type Entry, type Round, type Witness } from "@openseas/puzzle";
import { jsonFile, playEntry, type ProjectEntry } from "@openseas/projects";
import { entriesAt, stageOf, standing, type Standing, type Take, type TakeRecord } from "./takes.js";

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

/** A scenario with what it does now as its record (ADR 0147 decision 6), as Accept on its take makes it. */
export const acceptedScenario = (scenario: Scenario, stands: Standing): Scenario => ({ ...scenario, records: stands.now.slice(0, scenario.log.length) });

/**
 * A scenario frozen as a witness round (ADR 0147 decision 15): replayed to its pin on the project as it stands, and
 * recorded on its version and its settings. Null where the rules no longer take its log.
 */
export function witnessOfScenario(composed: Composed, scenario: Scenario): Witness | null {
  let round = start(composed, { seed: scenario.seed, stage: stageOf(composed, scenario.stage) }) as Round;
  for (const entry of scenario.log) {
    try {
      round = playEntry(round, entry);
    } catch {
      return null;
    }
    if (round.last.refused) return null;
  }
  return witnessOf(round, scenario.until);
}

/** Whether a witness round is already kept: the same seed, stage and log. */
export const witnessed = (witnesses: readonly Witness[], w: Witness): boolean => witnesses.some((k) => k.seed === w.seed && k.stage === w.stage && JSON.stringify(k.log) === JSON.stringify(w.log) && k.until === w.until);

/** A project's witness rounds as its file holds them: a round a line. */
export const writeWitnesses = (witnesses: readonly Witness[]): string => `[\n${witnesses.map((w) => JSON.stringify(w)).join(",\n")}\n]\n`;

/** A witness round recorded again on the project as it stands, on its own seed, stage, settings and log. Left as it is where it no longer plays. */
export function rerecorded(composed: Composed, w: Witness): Witness {
  try {
    const round = replay(composed, w.seed, w.settings, w.log as readonly Entry<AnyMove>[], w.stage, w.until) as Round;
    return round.log.length === w.log.length && !round.last.refused ? witnessOf(round, w.until) : w;
  } catch {
    return w;
  }
}

/** How many things Checks asks to be looked at (ADR 0151 decision 2): what a valid project lacks, and each scenario that no longer holds. */
export const toLookAt = (project: { readonly state: "valid" | "invalid"; readonly lacks: readonly string[] }, scenarios: readonly { readonly state: "holds" | "diverges" | "breaks" }[]): number => (project.state === "invalid" ? 0 : project.lacks.length + scenarios.filter((s) => s.state !== "holds").length);
