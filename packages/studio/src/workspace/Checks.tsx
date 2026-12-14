import { useState, type ReactNode } from "react";
import { t } from "@openseas/boards";
import { textsLack, wordsLack, type Project } from "@openseas/projects";
import { witnessProblem, type Witness } from "@openseas/puzzle";
import type { ScenarioRow } from "./Timeline.jsx";
import { WorkspaceIcon, type WorkspaceMark } from "./icons.jsx";
import type { Place } from "./modes.js";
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

/** How many of a kind hold, as a tile says it. */
const tally = (hold: number, all: number): string => (all === 0 ? t("workspace.checks.tile_none") : t("workspace.checks.tile_hold", { n: String(hold), all: String(all) }));

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** What a row's buttons wear in place of words (ADR 0151 decision 9): each says what it does on hover and to a reader. */
const ICONS = {
  accept: <path d="M5 12.5l4.5 4.5L19 7.5" {...stroke} />,
  // Onto the timeline: a track with a playhead.
  open: <path d="M4 17h16M4 17v-3M9 17v-3M14 17v-3M12 4v7M9 8l3 3 3-3" {...stroke} />,
  delete: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" {...stroke} />,
  // Frozen: a snowflake.
  keep: <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" {...stroke} />,
  record: (
    <>
      <circle cx="12" cy="12" r="8" {...stroke} />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </>
  ),
  copy: <path d="M9 9h10v11H9zM5 15V4h10" {...stroke} />,
} as const satisfies Record<string, ReactNode>;

/** A button that is an icon: its words are its label and its tip. */
function Act({ icon, says, onClick, owed = false, disabled = false, testId }: { icon: keyof typeof ICONS | WorkspaceMark; says: string; onClick(): void; owed?: boolean; disabled?: boolean; testId?: string }) {
  return (
    <button type="button" className={`tp-btn ck-act${owed ? " is-owed" : ""}`} aria-label={says} data-tip={says} disabled={disabled} onClick={onClick} data-testid={testId}>
      {icon in ICONS ? (
        <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true">
          {ICONS[icon as keyof typeof ICONS]}
        </svg>
      ) : (
        <WorkspaceIcon mark={icon as WorkspaceMark} />
      )}
    </button>
  );
}

function Mark({ state }: { state: "holds" | "diverges" | "breaks" | "missing" }) {
  return <i className={`ck-mark is-${state}`} aria-hidden="true" />;
}

/**
 * Checks (ADR 0151): whether the project can be saved as it stands, in the board's place. Three tiles say it at a
 * glance (ADR 0152): the project, its scenarios and its witness rounds, each with the mark of the worst in it. Under
 * them, worst first, a line each: what it lacks, its scenarios with how each stands, its witness rounds, and the
 * document as it will be saved, folded, read and never edited here. What a line leaves out is its tip. An invalid project shows only why it cannot be played, and the way to its two files of code.
 */
export function Checks({ project, scenarios, actions, onGoto }: { project: Project; scenarios: readonly ScenarioRow[]; actions: CheckActions | null; onGoto(place: Place): void }) {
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
            <Act icon="parts.ts" says={t("workspace.checks.open", { mode: "parts.ts" })} onClick={() => onGoto({ chapter: "code", file: "parts.ts" })} testId="ck-open-rules" />
            <Act icon="board.ts" says={t("workspace.checks.open", { mode: "board.ts" })} onClick={() => onGoto({ chapter: "code", file: "board.ts" })} testId="ck-open-board" />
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
      <div className="ck-tiles" data-testid="ck-tiles">
        <span className="ck-tile" title={t(stateLine(project))} data-testid="checks-state">
          <span className="ck-cap">{t("workspace.checks.tile_project")}</span>
          <b>
            <Mark state={missing.length > 0 ? "missing" : "holds"} />
            {missing.length > 0 ? t("workspace.checks.tile_missing", { n: String(missing.length) }) : t("workspace.state.valid")}
          </b>
        </span>
        <span className="ck-tile" title={t("workspace.checks.scenarios_says", { count: String(rows.length) })} data-testid="ck-tile-scenarios">
          <span className="ck-cap">{t("workspace.timeline.scenarios")}</span>
          <b>
            <Mark state={rows[0]?.state ?? "holds"} />
            {tally(rows.filter((r) => r.state === "holds").length, rows.length)}
          </b>
        </span>
        <span className="ck-tile" title={t("workspace.checks.witnesses_says")} data-testid="witness-count">
          <span className="ck-cap">{t("workspace.witnesses")}</span>
          <b>
            <Mark state={stood.some((x) => x.wrong) ? "diverges" : "holds"} />
            {tally(stood.filter((x) => !x.wrong).length, stood.length)}
          </b>
        </span>
      </div>
      {/* The tiles stand; the lines scroll under them (ADR 0154). */}
      <div className="ck-scroll" data-testid="ck-scroll">
      {missing.length > 0 && (
        <section className="ck-sec">
          <h3 className="ck-cap" title={t("workspace.checks.missing_says")}>
            {t("workspace.checks.missing")}
          </h3>
          <ul className="ck-rows" data-testid="checks-lacks">
            {missing.map((line) => {
              const to: Place | null = inText.has(line) ? { chapter: "skin", part: "words" } : line.startsWith("its board file") ? { chapter: "code", file: "board.ts" } : null;
              return (
                <li key={line} className="ck-row">
                  <Mark state="missing" />
                  <span className="ck-what">{line}</span>
                  {to && (
                    <span className="ck-acts">
                      <Act icon={to.part ?? to.file ?? to.chapter} says={t("workspace.checks.open", { mode: to.file ?? t(`workspace.part.${to.part ?? "words"}`) })} onClick={() => onGoto(to)} />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {rows.length > 0 && (
        <section className="ck-sec">
          <h3 className="ck-cap">{t("workspace.timeline.scenarios")}</h3>
          <ul className="ck-rows" data-testid="ck-scenarios">
            {rows.map((s) => (
              <li key={s.name} className="ck-row" data-testid="ck-scenario" data-name={s.name} data-state={s.state}>
                <Mark state={s.state} />
                <span className="ck-what">{s.name}</span>
                <small className={`ck-how is-${s.state}`}>{s.state === "holds" ? t("workspace.checks.holds", { n: String(s.entries) }) : s.state === "diverges" ? t("workspace.checks.diverges", { n: String(s.at) }) : t("workspace.checks.breaks", { n: String(s.at) })}</small>
                <span className="ck-acts">
                  {s.state === "diverges" && <Act icon="accept" says={t("workspace.checks.accept")} owed onClick={() => actions.acceptScenario(s.name)} testId="ck-accept" />}
                  <Act icon="open" says={t("workspace.checks.open_take")} onClick={() => actions.openScenario(s.name)} testId="ck-open" />
                  {s.state === "holds" ? (
                    <Act icon="keep" says={actions.keptScenario(s.name) ? t("workspace.checks.kept") : t("workspace.checks.keep")} disabled={actions.keptScenario(s.name)} onClick={() => actions.keepScenario(s.name)} testId="ck-keep" />
                  ) : (
                    <Act icon="delete" says={t("workspace.checks.delete")} onClick={() => actions.removeScenario(s.name)} testId="ck-delete" />
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="ck-sec">
        <div className="ck-head">
          <h3 className="ck-cap">{t("workspace.witnesses")}</h3>
          <button type="button" className="btn btn-mini tip ck-record" data-tip={t("workspace.record_witness_says")} onClick={actions.recordWitnesses} data-testid="record-witness">
            <svg viewBox="0 0 24 24" width={14} height={14} aria-hidden="true">
              {ICONS.record}
            </svg>
            {t("workspace.record_witness")}
          </button>
        </div>
        {stood.length > 0 && (
          <ul className="ck-rows" data-testid="ck-witnesses">
            {stood.map(({ w, wrong }, i) => (
              <li key={i} className="ck-row" data-testid="ck-witness" data-state={wrong ? "diverges" : "holds"} title={t("workspace.checks.witness", { seed: w.seed, stage: project.words[`stage.${w.stage}`] ?? w.stage, version: w.version })}>
                <Mark state={wrong ? "diverges" : "holds"} />
                <span className="ck-what">{project.document!.ladder.length > 1 ? `${w.seed} · ${project.words[`stage.${w.stage}`] ?? w.stage}` : w.seed}</span>
                <small className={`ck-how${wrong ? " is-diverges" : " is-score"}`} title={wrong ?? t("workspace.checks.witness_holds", { score: String(w.read.score) })}>
                  {wrong ? t("workspace.checks.witness_wrong") : String(w.read.score)}
                </small>
                <span className="ck-acts">
                  <Act icon="open" says={t("workspace.checks.open_take")} onClick={() => actions.openWitness(w)} testId="ck-open-witness" />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <details className="ck-sec ck-doc" data-testid="ck-document">
        <summary className="ck-file" title={t("workspace.checks.document_says")}>
          puzzle.json
        </summary>
        <div className="ck-acts">
          <Act icon={copied ? "accept" : "copy"} says={copied ? t("workspace.checks.copied") : t("workspace.checks.copy")} onClick={copy} testId="ck-copy" />
        </div>
        <pre tabIndex={0} data-testid="ck-document-text">
          {doc}
        </pre>
      </details>
      </div>
    </div>
  );
}
