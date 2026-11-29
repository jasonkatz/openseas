import { useState } from "react";
import { t } from "@openseas/boards";
import { explain, witnessPlayed, type Document, type PayoutDecl, type Setting, type SettingDecl } from "@openseas/puzzle";
import { GROWTHS, SET_TIERS, jsonFile, labelOf, listText, readList, settingProblem, settingSummary, settingsIn, withEvaluation, withPayout, withSetting, withStreak, type PanelMode, type Project } from "@openseas/projects";
import type { WritableFile } from "@openseas/protocol";

/** What a panel changes a project by: a file's whole new text and a line saying what changed. */
export type Edit = (file: WritableFile, text: string, summary: string) => void;

const docText = (doc: Document): string => jsonFile(doc);

/** One setting's control, built from its declaration alone: its label, its line, its bounds and its unit. */
function SettingControl({ s, onChange }: { s: SettingDecl; onChange(value: Setting): void }) {
  const shown = s.type === "list" ? listText(s.default as number[]) : s.type === "flag" ? "" : s.type === "maps" ? "" : String(s.default);
  const [text, setText] = useState(shown);
  const [wrong, setWrong] = useState<string | null>(null);
  const [was, setWas] = useState(shown);
  // A value changed from elsewhere (another tab's edit, or a working copy arriving) is shown as it now is.
  if (shown !== was) {
    setWas(shown);
    setText(shown);
    setWrong(null);
  }
  const take = (raw: string): void => {
    setText(raw);
    const value: Setting | null = s.type === "list" ? readList(raw) : raw.trim() === "" ? null : Number(raw);
    const problem = value === null ? settingProblem(s, NaN) : settingProblem(s, value);
    setWrong(problem);
    if (!problem && value !== null) onChange(value);
  };
  return (
    <div className="ws-control" data-testid={`setting-${s.id}`}>
      <label className="ws-control-head" htmlFor={`ws-${s.id}`}>
        <span className="ws-control-label">{labelOf(s)}</span>
        <span className="ws-control-id mono">{s.id}</span>
      </label>
      {s.type === "flag" ? (
        <input id={`ws-${s.id}`} type="checkbox" role="switch" className="switch" checked={s.default === true} onChange={(e) => onChange(e.target.checked)} data-testid={`input-${s.id}`} />
      ) : s.type === "maps" ? (
        <p className="ws-note">{t("workspace.maps_note", { count: (s.default as unknown[]).length })}</p>
      ) : (
        <div className="ws-control-field">
          <input id={`ws-${s.id}`} inputMode="numeric" value={text} onChange={(e) => take(e.target.value)} aria-invalid={wrong !== null} aria-describedby={`ws-${s.id}-says`} data-testid={`input-${s.id}`} />
          {s.unit && <span className="ws-unit">{s.unit}</span>}
          {s.min !== undefined && s.max !== undefined && <span className="ws-bounds mono">{t("workspace.bounds", { min: s.min, max: s.max })}</span>}
        </div>
      )}
      <p id={`ws-${s.id}-says`} className={wrong ? "ws-wrong" : "ws-says"} data-testid={wrong ? `wrong-${s.id}` : undefined}>
        {wrong ?? s.description}
      </p>
    </div>
  );
}

/** Setup and Tuning: the settings of the mode's groups, each as its own declaration describes it. */
export function SettingsPanel({ project, mode, edit }: { project: Project; mode: PanelMode; edit: Edit }) {
  const doc = project.document!;
  const settings = settingsIn(doc, mode);
  if (settings.length === 0) return <p className="ws-empty">{t(`workspace.none.${mode}`)}</p>;
  return (
    <div className="ws-controls">
      {settings.map((s) => (
        <SettingControl key={s.id} s={s} onChange={(value) => edit("puzzle.json", docText(withSetting(doc, s.id, value)), settingSummary(doc, s.id, value))} />
      ))}
    </div>
  );
}

function AmountField({ value, onChange, testId, label }: { value: number | string | undefined; onChange(v: number | null): void; testId: string; label: string }) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  return (
    <input
      value={text}
      inputMode="numeric"
      aria-label={label}
      placeholder={t("workspace.none_word")}
      onChange={(e) => {
        setText(e.target.value);
        const raw = e.target.value.trim();
        if (raw === "") onChange(null);
        else if (/^\d+$/.test(raw)) onChange(Number(raw));
      }}
      data-testid={testId}
    />
  );
}

/** Scoring: what pays, its settings, its streak, and where each tier starts. */
export function ScoringPanel({ project, edit }: { project: Project; edit: Edit }) {
  const doc = project.document!;
  const write = (next: Document, summary: string): void => edit("puzzle.json", docText(next), summary);
  return (
    <div className="ws-controls">
      <SettingsPanel project={project} mode="scoring" edit={edit} />
      <h3 className="ws-sub">{t("workspace.payouts")}</h3>
      {doc.payouts.map((p) => (
        <div className="ws-control" key={p.id} data-testid={`payout-${p.id}`}>
          <div className="ws-control-head">
            <span className="ws-control-label">{p.id}</span>
            <span className="ws-control-id mono">{t("workspace.pays_on", { events: p.on.join(", ") })}</span>
          </div>
          <div className="ws-control-field">
            <select value={p.growth} aria-label={t("workspace.growth")} onChange={(e) => write(withPayout(doc, p.id, { growth: e.target.value as PayoutDecl["growth"] }), `payout ${p.id} grows ${e.target.value}`)} data-testid={`growth-${p.id}`}>
              {GROWTHS.map((g) => (
                <option key={g} value={g}>
                  {t(`workspace.growth.${g}`)}
                </option>
              ))}
            </select>
            <span className="ws-unit">{t("workspace.cap")}</span>
            <AmountField value={p.cap} label={t("workspace.cap")} onChange={(cap) => write(withPayout(doc, p.id, { cap }), `payout ${p.id} cap ${cap ?? "none"}`)} testId={`cap-${p.id}`} />
          </div>
          <p className="ws-says">{p.description}</p>
        </div>
      ))}
      {doc.multipliers.length > 0 && <h3 className="ws-sub">{t("workspace.multipliers")}</h3>}
      {doc.multipliers.map((m) => (
        <p className="ws-says" key={m.id}>
          <b>{m.id}</b> {m.description}
        </p>
      ))}
      {doc.streak && (
        <div className="ws-control" data-testid="streak">
          <div className="ws-control-head">
            <span className="ws-control-label">{t("workspace.streak_grace")}</span>
          </div>
          <AmountField value={doc.streak.grace} label={t("workspace.streak_grace")} onChange={(grace) => grace !== null && write(withStreak(doc, { grace }), `streak grace ${grace}`)} testId="streak-grace" />
        </div>
      )}
      <h3 className="ws-sub">{t("workspace.tiers")}</h3>
      {doc.evaluation ? (
        <div data-testid="tiers">
          {SET_TIERS.map((tier) => (
            <div className="ws-control ws-row" key={tier}>
              <span className="ws-control-label">{t(`workspace.tier.${tier}`)}</span>
              <AmountField value={doc.evaluation!.tierStarts[tier]} label={t(`workspace.tier.${tier}`)} onChange={(at) => at !== null && write(withEvaluation(doc, { tier, at }), `${tier} starts at ${at}`)} testId={`tier-${tier}`} />
            </div>
          ))}
          <div className="ws-control ws-row">
            <span className="ws-control-label">{t("workspace.pace_window")}</span>
            <AmountField value={doc.evaluation.paceWindowSeconds} label={t("workspace.pace_window")} onChange={(s) => s !== null && s > 0 && write(withEvaluation(doc, { paceWindowSeconds: s }), `pace window ${s}s`)} testId="pace-window" />
          </div>
          <button type="button" className="btn btn-mini btn-quiet" onClick={() => write(withEvaluation(doc, null), "its rounds are no longer judged")} data-testid="unjudge">
            {t("workspace.unjudge")}
          </button>
        </div>
      ) : (
        <div>
          <p className="ws-says">{t("workspace.unjudged")}</p>
          <button type="button" className="btn btn-mini" onClick={() => write(withEvaluation(doc, {}), "its rounds are judged")} data-testid="judge">
            {t("workspace.judge")}
          </button>
        </div>
      )}
    </div>
  );
}

/** Text: every string the puzzle says, by the keys its document declares. */
export function TextPanel({ project, edit }: { project: Project; edit: Edit }) {
  const keys = project.document!.texts.map((x) => x.key);
  return (
    <div className="ws-controls">
      {keys.map((key) => (
        <label className="ws-control" key={key} data-testid={`text-${key}`}>
          <span className="ws-control-head">
            <span className="ws-control-id mono">{key}</span>
          </span>
          <textarea
            rows={key === "how_to" ? 3 : 1}
            value={project.words[key] ?? ""}
            placeholder={t("workspace.text_missing")}
            onChange={(e) => edit("words.json", jsonFile({ ...project.words, [key]: e.target.value }), `text ${key}`)}
            data-testid={`input-text-${key}`}
          />
        </label>
      ))}
    </div>
  );
}

/** Rules: the parts, which part answers each hook, and the parts file itself, read-only. */
export function RulesPanel({ project }: { project: Project }) {
  const parts = project.composed?.parts ?? [];
  return (
    <div className="ws-controls">
      <p className="ws-says">{t("workspace.rules_note")}</p>
      <h3 className="ws-sub">{t("workspace.parts")}</h3>
      <ul className="ws-parts" data-testid="rules-parts">
        {parts.map((p) => (
          <li key={p.name}>
            <b className="mono">{p.name}</b> {p.rule ?? ""}
          </li>
        ))}
      </ul>
      <h3 className="ws-sub">{t("workspace.hooks")}</h3>
      <pre className="ws-code" data-testid="rules-hooks">
        {project.composed ? explain(project.composed) : ""}
      </pre>
      <h3 className="ws-sub">{t("workspace.parts_file")}</h3>
      <pre className="ws-code" data-testid="rules-source">
        {project.files["parts.ts"] ?? ""}
      </pre>
    </div>
  );
}

/** Ready: what the project still lacks, and a button that records its witness rounds. */
export function ReadyPanel({ project, edit }: { project: Project; edit: Edit }) {
  const record = (): void => {
    if (!project.composed) return;
    const rounds = project.composed.document.ladder.map((s) => witnessPlayed(project.composed!, `witness-${s.stage}`, s.stage));
    edit("witness.json", `[\n${rounds.map((w) => JSON.stringify(w)).join(",\n")}\n]\n`, `record ${rounds.length} witness ${rounds.length === 1 ? "round" : "rounds"}`);
  };
  const list = project.state === "invalid" ? project.invalid : project.lacks;
  return (
    <div className="ws-controls">
      <p className={`ws-state is-${project.state}`} data-testid="ready-state">
        {t(`workspace.ready.${project.state}`)}
      </p>
      {list.length > 0 && (
        <ul className="ws-lacks" data-testid="ready-lacks">
          {list.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <h3 className="ws-sub">{t("workspace.witnesses")}</h3>
      <p className="ws-says" data-testid="witness-count">
        {t("workspace.witness_count", { count: project.witnesses.length })}
      </p>
      <button type="button" className="btn btn-mini" disabled={!project.composed} onClick={record} data-testid="record-witness">
        {t("workspace.record_witness")}
      </button>
    </div>
  );
}
