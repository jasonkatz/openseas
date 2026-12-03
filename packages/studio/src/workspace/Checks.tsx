import { useState } from "react";
import { t } from "@openseas/boards";
import { textsLack, wordsLack, type Project } from "@openseas/projects";
import { witnessProblem, type Witness } from "@openseas/puzzle";
import type { ScenarioRow } from "./Timeline.jsx";
import type { WorkspaceMode } from "./modes.js";
import { stateLine } from "./panels.jsx";
import { toLookAt } from "./scenarios.js";

export { toLookAt };

/** What Checks can do, each an edit to the project's files or a take put on the timeline (ADR 0151). */
export interface CheckActions {
  openScenario(name: string): void;
  acceptScenario(name: string): void;
  removeScenario(name: string): void;
  /** Copies a scenario that holds into the witness rounds, frozen on the version and settings of now. */
  keepScenario(name: string): void;
  /** Whether a scenario is already kept as a witness round. */
  keptScenario(name: string): boolean;
  openWitness(witness: Witness): void;
  recordWitnesses(): void;
}

/** What the chip in the top bar says: the worst of it, counted. */
export const chipLine = (project: Pick<Project, "state" | "lacks">, scenarios: readonly ScenarioRow[]): string => {
  const n = toLookAt(project, scenarios);
  return project.state === "invalid" ? t("workspace.state.invalid") : n > 0 ? t("workspace.state.look", { n: String(n) }) : t("workspace.state.valid");
};

const ORDER = { breaks: 0, diverges: 1, holds: 2 } as const;

function Mark({ state }: { state: "holds" | "diverges" | "breaks" | "missing" }) {
  return <i className={`ck-mark is-${state}`} aria-hidden="true" />;
}

/**
 * Checks (ADR 0151): whether the project can be saved as it stands, in the board's place. Worst first: what it
 * lacks, its scenarios with how each stands, its witness rounds, and the document as it will be saved, read and
 * never edited here. An invalid project shows only why it cannot be played, and the way to its two files of code.
 */
export function Checks({ project, scenarios, actions, onGoto }: { project: Project; scenarios: readonly ScenarioRow[]; actions: CheckActions | null; onGoto(mode: WorkspaceMode): void }) {
  const [copied, setCopied] = useState(false);
  const doc = project.files["puzzle.json"] ?? "";
  if (project.state === "invalid" || !project.composed || !project.document || !actions)
    return (
      <div className="ws-checks st" data-testid="ws-checks" data-state="invalid">
        <section className="ck-sec" data-testid="ws-invalid">
          <h3 className="ck-cap">{t("workspace.checks.invalid")}</h3>
          <ul className="ck-rows">
            {project.invalid.map((line) => (
              <li key={line} className="ck-row">
                <Mark state="breaks" />
                <span className="ck-what">{line}</span>
              </li>
            ))}
          </ul>
          <div className="ck-acts">
            <button type="button" className="btn btn-mini" onClick={() => onGoto("rules")} data-testid="ck-open-rules">
              {t("workspace.checks.open", { mode: t("workspace.mode.rules") })}
            </button>
            <button type="button" className="btn btn-mini" onClick={() => onGoto("board")} data-testid="ck-open-board">
              {t("workspace.checks.open", { mode: t("workspace.mode.board") })}
            </button>
          </div>
        </section>
      </div>
    );
  const composed = project.composed;
  const stood = project.witnesses.map((w) => ({ w, wrong: witnessProblem(composed, w) }));
  const witnessWrong = new Set(stood.map((s) => s.wrong).filter((x): x is string => x !== null));
  const inText = new Set([...textsLack(project.document), ...wordsLack(project.document, project.words)]);
  const missing = project.lacks.filter((line) => !witnessWrong.has(line));
  const rows = [...scenarios].sort((a, b) => ORDER[a.state] - ORDER[b.state]);
  const copy = (): void => {
    void navigator.clipboard
      ?.writeText(doc)
      .then(() => setCopied(true))
      .catch(() => setCopied(false));
  };
  return (
    <div className="ws-checks st" data-testid="ws-checks" data-state="valid" data-look={toLookAt(project, scenarios)}>
      <p className="ck-lead" data-testid="checks-state">
        {t(stateLine(project))}
      </p>
      {missing.length > 0 && (
        <section className="ck-sec">
          <h3 className="ck-cap">
            {t("workspace.checks.missing")} <span>{t("workspace.checks.missing_says")}</span>
          </h3>
          <ul className="ck-rows" data-testid="checks-lacks">
            {missing.map((line) => {
              const to: WorkspaceMode | null = inText.has(line) ? "text" : line.startsWith("its board file") ? "board" : null;
              return (
                <li key={line} className="ck-row">
                  <Mark state="missing" />
                  <span className="ck-what">{line}</span>
                  {to && (
                    <span className="ck-acts">
                      <button type="button" className="btn btn-mini" onClick={() => onGoto(to)}>
                        {t("workspace.checks.open", { mode: t(`workspace.mode.${to}`) })}
                      </button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section className="ck-sec">
        <h3 className="ck-cap">
          {t("workspace.timeline.scenarios")} <span>{t("workspace.checks.scenarios_says", { count: String(rows.length) })}</span>
        </h3>
        {rows.length > 0 && (
          <ul className="ck-rows" data-testid="ck-scenarios">
            {rows.map((s) => (
              <li key={s.name} className="ck-row" data-testid="ck-scenario" data-name={s.name} data-state={s.state}>
                <Mark state={s.state} />
                <span className="ck-what">
                  {s.name}
                  <small>{s.state === "holds" ? t("workspace.checks.holds", { n: String(s.entries) }) : s.state === "diverges" ? t("workspace.checks.diverges", { n: String(s.at) }) : t("workspace.checks.breaks", { n: String(s.at) })}</small>
                </span>
                <span className="ck-acts">
                  {s.state === "diverges" && (
                    <button type="button" className="btn btn-mini is-owed" onClick={() => actions.acceptScenario(s.name)} data-testid="ck-accept">
                      {t("workspace.timeline.accept")}
                    </button>
                  )}
                  <button type="button" className="btn btn-mini" onClick={() => actions.openScenario(s.name)} data-testid="ck-open">
                    {t("workspace.checks.open_take")}
                  </button>
                  {s.state === "holds" ? (
                    <button type="button" className="btn btn-mini" disabled={actions.keptScenario(s.name)} onClick={() => actions.keepScenario(s.name)} data-testid="ck-keep">
                      {actions.keptScenario(s.name) ? t("workspace.checks.kept") : t("workspace.checks.keep")}
                    </button>
                  ) : (
                    <button type="button" className="btn btn-mini" onClick={() => actions.removeScenario(s.name)} data-testid="ck-delete">
                      {t("workspace.checks.delete")}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="ck-sec">
        <h3 className="ck-cap">
          {t("workspace.witnesses")} <span>{t("workspace.checks.witnesses_says")}</span>
        </h3>
        <p className="ck-note" data-testid="witness-count">
          {t("workspace.witness_count", { count: project.witnesses.length })}
        </p>
        {stood.length > 0 && (
          <ul className="ck-rows" data-testid="ck-witnesses">
            {stood.map(({ w, wrong }, i) => (
              <li key={i} className="ck-row" data-testid="ck-witness" data-state={wrong ? "diverges" : "holds"}>
                <Mark state={wrong ? "diverges" : "holds"} />
                <span className="ck-what">
                  {t("workspace.checks.witness", { seed: w.seed, stage: project.words[`stage.${w.stage}`] ?? w.stage, version: w.version })}
                  <small>{wrong ?? t("workspace.checks.witness_holds", { score: String(w.read.score) })}</small>
                </span>
                <span className="ck-acts">
                  <button type="button" className="btn btn-mini" onClick={() => actions.openWitness(w)} data-testid="ck-open-witness">
                    {t("workspace.checks.open_take")}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="ck-acts">
          <button type="button" className="btn btn-mini" onClick={actions.recordWitnesses} data-testid="record-witness">
            {t("workspace.record_witness")}
          </button>
        </div>
      </section>
      <details className="ck-sec ck-doc" data-testid="ck-document">
        <summary className="ck-cap">
          {t("workspace.checks.document")} <span>{t("workspace.checks.document_says")}</span>
        </summary>
        <div className="ck-acts">
          <button type="button" className="btn btn-mini" onClick={copy} data-testid="ck-copy">
            {copied ? t("workspace.checks.copied") : t("workspace.checks.copy")}
          </button>
        </div>
        <pre tabIndex={0} data-testid="ck-document-text">
          {doc}
        </pre>
      </details>
    </div>
  );
}
