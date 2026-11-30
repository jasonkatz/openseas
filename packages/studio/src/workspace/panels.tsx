import { useState } from "react";
import { t } from "@openseas/boards";
import { witnessPlayed, type Document, type PayoutDecl, type Setting, type SettingDecl } from "@openseas/puzzle";
import { GROWTHS, SET_TIERS, jsonFile, labelOf, listText, readList, settingProblem, settingSummary, settingsIn, withEvaluation, withPayout, withSetting, withStreak, type PanelMode, type Project } from "@openseas/projects";
import type { WritableFile } from "@openseas/protocol";
import { Tool } from "../studio/icons.jsx";
import type { Merged } from "./changed.js";

/** What a panel changes a project by: a file's whole new text and a line saying what changed. */
export type Edit = (file: WritableFile, text: string, summary: string) => void;

const docText = (doc: Document): string => jsonFile(doc);

/** True when what is typed in the panel's search is in any of these. Nothing typed finds everything. */
const found = (query: string, ...texts: (string | undefined)[]): boolean => query === "" || texts.some((x) => x !== undefined && x.toLowerCase().includes(query));

/** What a setting holds, as a title says it. */
const said = (value: Setting): string => (Array.isArray(value) ? (typeof value[0] === "number" || value.length === 0 ? listText(value as number[]) : String(value.length)) : String(value));

/** The button that puts one thing back as merged, in the row's last column, as on the older page. */
function Back({ name, value, onReset, testId }: { name: string; value: string; onReset(): void; testId: string }) {
  const says = t("studio.reset_one", { key: name, value });
  return (
    <button type="button" className="num-reset" onClick={onReset} aria-label={says} title={says} data-testid={testId}>
      <Tool icon="undo" size={13} />
    </button>
  );
}

function None({ query }: { query: string }) {
  return (
    <p className="panel-empty" data-testid="ws-find-none">
      {t("studio.find_none", { query })}
    </p>
  );
}

/**
 * One setting's control, built from its declaration alone and drawn as the older page draws a number (ADR
 * 0108): its label and unit, its control beside it, its line of description under it, and why a value was
 * refused. A whole number steps by one between its bounds. A value that is not the merged one is marked, and
 * a button puts it back (ADR 0138).
 */
function SettingControl({ s, merged, onChange }: { s: SettingDecl; merged: Setting | undefined; onChange(value: Setting): void }) {
  const changed = merged !== undefined && JSON.stringify(merged) !== JSON.stringify(s.default);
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
  const label = labelOf(s);
  const typed = Number(text);
  const at = text.trim() !== "" && Number.isFinite(typed) ? typed : (s.default as number);
  const step = (by: number): void => take(String(Math.min(s.max ?? Infinity, Math.max(s.min ?? -Infinity, at + by))));
  const bounds = s.min !== undefined && s.max !== undefined ? t("workspace.bounds", { min: s.min, max: s.max }) : null;
  return (
    <div className={`num-row ${s.type === "list" || s.type === "maps" ? "is-block" : ""} ${wrong ? "is-refused" : ""} ${changed ? "is-changed" : ""}`} data-testid={`setting-${s.id}`} data-changed={changed ? "1" : undefined}>
      <label className="num-label" htmlFor={`ws-${s.id}`} title={s.id}>
        <i className="num-dot" aria-hidden="true" />
        <span className="num-name">{label}</span>
        {s.unit && <span className="num-unit">{s.unit}</span>}
      </label>
      <div className="num-ctl">
        {s.type === "flag" ? (
          <input id={`ws-${s.id}`} type="checkbox" role="switch" className="switch" checked={s.default === true} onChange={(e) => onChange(e.target.checked)} data-testid={`input-${s.id}`} />
        ) : s.type === "maps" ? (
          <p className="tune-desc">{t("workspace.maps_note", { count: (s.default as unknown[]).length })}</p>
        ) : s.type === "list" ? (
          <input id={`ws-${s.id}`} type="text" className="mono" inputMode="numeric" value={text} onChange={(e) => take(e.target.value)} aria-invalid={wrong !== null} aria-describedby={`ws-${s.id}-says`} data-testid={`input-${s.id}`} />
        ) : (
          <div className="tune-stepper">
            <button type="button" className="btn btn-mini btn-sq" onClick={() => step(-1)} disabled={s.min !== undefined && at <= s.min} aria-label={t("studio.less", { key: label })} data-testid={`less-${s.id}`}>
              −
            </button>
            <input id={`ws-${s.id}`} type="text" className="tune-number mono" inputMode="numeric" value={text} onChange={(e) => take(e.target.value)} aria-invalid={wrong !== null} aria-describedby={`ws-${s.id}-says`} data-testid={`input-${s.id}`} />
            <button type="button" className="btn btn-mini btn-sq" onClick={() => step(1)} disabled={s.max !== undefined && at >= s.max} aria-label={t("studio.more", { key: label })} data-testid={`more-${s.id}`}>
              +
            </button>
          </div>
        )}
      </div>
      {changed && <Back name={label} value={said(merged)} onReset={() => onChange(merged)} testId={`reset-${s.id}`} />}
      <p id={`ws-${s.id}-says`} className="tune-desc">
        {s.description}
        {bounds && <span className="ws-bounds mono"> {bounds}</span>}
      </p>
      {wrong && (
        <p className="tune-refusal" role="alert" data-testid={`wrong-${s.id}`}>
          {wrong}
        </p>
      )}
    </div>
  );
}

const settingFound = (s: SettingDecl, query: string): boolean => found(query, labelOf(s), s.id, s.description, s.unit);

/** A mode's settings, a section a group, in the order the document declares them: those the search finds. */
function SettingGroups({ project, mode, edit, merged, query }: { project: Project; mode: PanelMode; edit: Edit; merged: Merged; query: string }) {
  const doc = project.document!;
  const settings = settingsIn(doc, mode).filter((s) => settingFound(s, query));
  const groups = [...new Set(settings.map((s) => s.group))];
  return (
    <>
      {groups.map((group) => (
        <section className="panel-sec tune-group" key={group} data-testid={`group-${group}`}>
          <h3 className="panel-cap">{t(`workspace.group.${group}`)}</h3>
          {settings
            .filter((s) => s.group === group)
            .map((s) => (
              <SettingControl key={s.id} s={s} merged={merged.document?.settings?.find((m) => m.id === s.id && m.type === s.type)?.default} onChange={(value) => edit("puzzle.json", docText(withSetting(doc, s.id, value)), settingSummary(doc, s.id, value))} />
            ))}
        </section>
      ))}
    </>
  );
}

/** Setup and Tuning: the settings of the mode's groups, each as its own declaration describes it. */
export function SettingsPanel({ project, mode, edit, merged, query }: { project: Project; mode: PanelMode; edit: Edit; merged: Merged; query: string }) {
  const all = settingsIn(project.document!, mode);
  if (all.length === 0) return <p className="panel-empty">{t(`workspace.none.${mode}`)}</p>;
  if (!all.some((s) => settingFound(s, query))) return <None query={query} />;
  return (
    <div className="tune ws-tune">
      <SettingGroups project={project} mode={mode} edit={edit} merged={merged} query={query} />
    </div>
  );
}

function AmountField({ value, onChange, testId, label }: { value: number | string | undefined; onChange(v: number | null): void; testId: string; label: string }) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  return (
    <input
      type="text"
      className="tune-number mono ws-amount"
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
export function ScoringPanel({ project, edit, merged, query }: { project: Project; edit: Edit; merged: Merged; query: string }) {
  const doc = project.document!;
  const write = (next: Document, summary: string): void => edit("puzzle.json", docText(next), summary);
  const payouts = doc.payouts.filter((p) => found(query, p.id, p.description, t("workspace.payouts")));
  const multipliers = doc.multipliers.filter((m) => found(query, m.id, m.description, t("workspace.multipliers")));
  const streak = doc.streak !== undefined && doc.streak !== null && found(query, t("workspace.streak"), t("workspace.streak_grace"));
  const tiers = found(query, t("workspace.tiers"), t("workspace.pace_window"), ...SET_TIERS.map((tier) => t(`workspace.tier.${tier}`)));
  if (payouts.length === 0 && multipliers.length === 0 && !streak && !tiers && !settingsIn(doc, "scoring").some((s) => settingFound(s, query))) return <None query={query} />;
  return (
    <div className="tune ws-tune">
      <SettingGroups project={project} mode="scoring" edit={edit} merged={merged} query={query} />
      {payouts.length > 0 && (
      <section className="panel-sec tune-group">
        <h3 className="panel-cap">{t("workspace.payouts")}</h3>
        {payouts.map((p) => (
          <div className="num-row is-block" key={p.id} data-testid={`payout-${p.id}`}>
            <div className="num-label">
              <i className="num-dot" aria-hidden="true" />
              <span className="num-name mono">{p.id}</span>
              <span className="num-unit">{t("workspace.pays_on", { events: p.on.join(", ") })}</span>
            </div>
            <div className="num-ctl ws-pay">
              <select value={p.growth} aria-label={t("workspace.growth")} onChange={(e) => write(withPayout(doc, p.id, { growth: e.target.value as PayoutDecl["growth"] }), `payout ${p.id} grows ${e.target.value}`)} data-testid={`growth-${p.id}`}>
                {GROWTHS.map((g) => (
                  <option key={g} value={g}>
                    {t(`workspace.growth.${g}`)}
                  </option>
                ))}
              </select>
              <span className="num-unit">{t("workspace.cap")}</span>
              <AmountField value={p.cap} label={t("workspace.cap")} onChange={(cap) => write(withPayout(doc, p.id, { cap }), `payout ${p.id} cap ${cap ?? "none"}`)} testId={`cap-${p.id}`} />
            </div>
            <p className="tune-desc">{p.description}</p>
          </div>
        ))}
      </section>
      )}
      {multipliers.length > 0 && (
        <section className="panel-sec tune-group">
          <h3 className="panel-cap">{t("workspace.multipliers")}</h3>
          {multipliers.map((m) => (
            <div className="num-row" key={m.id}>
              <div className="num-label">
                <i className="num-dot" aria-hidden="true" />
                <span className="num-name mono">{m.id}</span>
              </div>
              <p className="tune-desc">{m.description}</p>
            </div>
          ))}
        </section>
      )}
      {streak && doc.streak && (
        <section className="panel-sec tune-group" data-testid="streak">
          <h3 className="panel-cap">{t("workspace.streak")}</h3>
          <div className="num-row">
            <div className="num-label">
              <i className="num-dot" aria-hidden="true" />
              <span className="num-name">{t("workspace.streak_grace")}</span>
            </div>
            <div className="num-ctl">
              <AmountField value={doc.streak.grace} label={t("workspace.streak_grace")} onChange={(grace) => grace !== null && write(withStreak(doc, { grace }), `streak grace ${grace}`)} testId="streak-grace" />
            </div>
          </div>
        </section>
      )}
      {tiers && (
      <section className="panel-sec tune-group">
        <h3 className="panel-cap">{t("workspace.tiers")}</h3>
        {doc.evaluation ? (
          <div className="ws-tiers" data-testid="tiers">
            {SET_TIERS.map((tier) => (
              <div className="num-row" key={tier}>
                <div className="num-label">
                  <i className="num-dot" aria-hidden="true" />
                  <span className="num-name">{t(`workspace.tier.${tier}`)}</span>
                </div>
                <div className="num-ctl">
                  <AmountField value={doc.evaluation!.tierStarts[tier]} label={t(`workspace.tier.${tier}`)} onChange={(at) => at !== null && write(withEvaluation(doc, { tier, at }), `${tier} starts at ${at}`)} testId={`tier-${tier}`} />
                </div>
              </div>
            ))}
            <div className="num-row">
              <div className="num-label">
                <i className="num-dot" aria-hidden="true" />
                <span className="num-name">{t("workspace.pace_window")}</span>
              </div>
              <div className="num-ctl">
                <AmountField value={doc.evaluation.paceWindowSeconds} label={t("workspace.pace_window")} onChange={(s) => s !== null && s > 0 && write(withEvaluation(doc, { paceWindowSeconds: s }), `pace window ${s}s`)} testId="pace-window" />
              </div>
            </div>
            <div className="tune-actions">
              <button type="button" className="btn btn-mini btn-quiet" onClick={() => write(withEvaluation(doc, null), "its rounds are no longer judged")} data-testid="unjudge">
                {t("workspace.unjudge")}
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="panel-note">{t("workspace.unjudged")}</p>
            <div className="tune-actions">
              <button type="button" className="btn btn-mini" onClick={() => write(withEvaluation(doc, {}), "its rounds are judged")} data-testid="judge">
                {t("workspace.judge")}
              </button>
            </div>
          </>
        )}
      </section>
      )}
    </div>
  );
}

/** Text: every string the puzzle says, by the keys its document declares. A string that is not the merged one is marked, and a button puts it back. */
export function TextPanel({ project, edit, merged, query }: { project: Project; edit: Edit; merged: Merged; query: string }) {
  const keys = project.document!.texts.map((x) => x.key).filter((key) => found(query, key, project.words[key]));
  if (keys.length === 0) return <None query={query} />;
  const write = (key: string, text: string): void => edit("words.json", jsonFile({ ...project.words, [key]: text }), `text ${key}`);
  return (
    <div className="tune ws-tune ws-texts">
      <section className="panel-sec tune-group">
        {keys.map((key) => {
          const was = merged.words?.[key];
          const changed = merged.words !== null && was !== undefined && was !== (project.words[key] ?? "");
          return (
            <div className={`num-row is-block ${changed ? "is-changed" : ""}`} key={key} data-testid={`text-${key}`} data-changed={changed ? "1" : undefined}>
              <label className="num-label" htmlFor={`ws-text-${key}`}>
                <i className="num-dot" aria-hidden="true" />
                <span className="num-name mono">{key}</span>
              </label>
              <span className="num-ctl">
                <textarea id={`ws-text-${key}`} rows={key === "how_to" ? 4 : 1} value={project.words[key] ?? ""} placeholder={t("workspace.text_missing")} onChange={(e) => write(key, e.target.value)} data-testid={`input-text-${key}`} />
              </span>
              {changed && <Back name={key} value={was} onReset={() => write(key, was)} testId={`reset-text-${key}`} />}
            </div>
          );
        })}
      </section>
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
    <div className="tune">
      <section className="panel-sec">
        <p className={`ws-state-line is-${project.state}`} data-testid="ready-state">
          <i className={`status-dot ${project.state === "invalid" ? "is-refused" : project.state === "valid" ? "is-busy" : ""}`} aria-hidden="true" />
          {t(`workspace.ready.${project.state}`)}
        </p>
        {list.length > 0 && (
          <ul className="ws-lacks" data-testid="ready-lacks">
            {list.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
      </section>
      <section className="panel-sec">
        <h3 className="panel-cap">{t("workspace.witnesses")}</h3>
        <p className="panel-note" data-testid="witness-count">
          {t("workspace.witness_count", { count: project.witnesses.length })}
        </p>
        <div className="tune-actions">
          <button type="button" className="btn btn-mini" disabled={!project.composed} onClick={record} data-testid="record-witness">
            {t("workspace.record_witness")}
          </button>
        </div>
      </section>
    </div>
  );
}
