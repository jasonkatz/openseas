import { useContext, useRef, useState } from "react";
import { t } from "@openseas/boards";
import { witnessPlayed, type Document, type Evaluation, type PayoutDecl, type Setting, type SettingDecl } from "@openseas/puzzle";
import { GROWTHS, SECTIONS, SET_TIERS, asLine, isLine, jsonFile, labelOf, listText, readList, scoringBy, sectionOf, settingProblem, settingSummary, settingsIn, withEvaluation, withPayout, withSetting, withStreak, type PanelMode, type Project } from "@openseas/projects";
import type { WritableFile } from "@openseas/protocol";
import { Tool } from "../studio/icons.jsx";
import { useBox } from "../studio/useBox.js";
import { WidePanel } from "../studio/wide.js";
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

/** One setting's row in a panel, marked against what is merged and written back as a new document. */
function SettingRow({ project, s, edit, merged }: { project: Project; s: SettingDecl; edit: Edit; merged: Merged }) {
  const doc = project.document!;
  return <SettingControl s={s} merged={merged.document?.settings?.find((m) => m.id === s.id && m.type === s.type)?.default} onChange={(value) => edit("puzzle.json", docText(withSetting(doc, s.id, value)), settingSummary(doc, s.id, value))} />;
}

/** A mode's settings, a section a card, in the order the document declares them: those the search finds. */
function SettingGroups({ project, mode, edit, merged, query }: { project: Project; mode: PanelMode; edit: Edit; merged: Merged; query: string }) {
  const doc = project.document!;
  const settings = settingsIn(doc, mode).filter((s) => settingFound(s, query));
  const sections = SECTIONS.filter((section) => settings.some((s) => sectionOf(doc, s) === section));
  return (
    <>
      {sections.map((section) => (
        <section className="panel-sec tune-group" key={section} data-testid={`group-${section}`}>
          <h3 className="panel-cap">{t(`workspace.group.${section}`)}</h3>
          {settings
            .filter((s) => sectionOf(doc, s) === section)
            .map((s) => (
              <SettingRow key={s.id} project={project} s={s} edit={edit} merged={merged} />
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
  const shown = value === undefined ? "" : String(value);
  const [text, setText] = useState(shown);
  const [was, setWas] = useState(shown);
  // A value changed from elsewhere (put back as merged, or a working copy arriving) is shown as it now is.
  if (shown !== was) {
    setWas(shown);
    if (shown !== text.trim()) setText(shown);
  }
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

/** The settings that size one payout, multiplier or streak, each a row under it. */
function Sized({ project, settings, edit, merged }: { project: Project; settings: readonly SettingDecl[]; edit: Edit; merged: Merged }) {
  return (
    <div className="ws-sized">
      {settings.map((s) => (
        <SettingRow key={s.id} project={project} s={s} edit={edit} merged={merged} />
      ))}
    </div>
  );
}

/**
 * Scoring: what pays, a card for each kind of thing that does (ADR 0139). A payout, a multiplier and the streak
 * each stand with the settings that size them under them, so a number is read beside what it pays for; the
 * scoring settings nothing names, such as how long a line must be to clear, are a card of their own. Where a
 * score is judged is Rating's.
 */
export function ScoringPanel({ project, edit, merged, query }: { project: Project; edit: Edit; merged: Merged; query: string }) {
  const doc = project.document!;
  const write = (next: Document, summary: string): void => edit("puzzle.json", docText(next), summary);
  const by = scoringBy(doc);
  const sized = (settings: readonly SettingDecl[]): SettingDecl[] => settings.filter((s) => settingFound(s, query));
  // A thing is shown when the search finds it or any setting under it. Found itself, it shows every setting it has.
  const shown = <T extends { id: string; description: string }>(list: readonly T[], settings: Record<string, SettingDecl[]>, title: string): { it: T; under: SettingDecl[] }[] =>
    list.flatMap((it) => {
      const own = found(query, it.id, it.description, title);
      const under = own ? (settings[it.id] ?? []) : sized(settings[it.id] ?? []);
      return own || under.length > 0 ? [{ it, under }] : [];
    });
  const payouts = shown(doc.payouts, by.payouts, t("workspace.payouts"));
  const multipliers = shown(doc.multipliers, by.multipliers, t("workspace.multipliers"));
  const streakFound = found(query, t("workspace.streak"), t("workspace.streak_grace"));
  const streakUnder = streakFound ? by.streak : sized(by.streak);
  const streak = doc.streak !== undefined && doc.streak !== null && (streakFound || streakUnder.length > 0);
  const rest = sized(by.rest);
  if (payouts.length === 0 && multipliers.length === 0 && !streak && rest.length === 0) return query === "" ? <p className="panel-empty">{t("workspace.none.scoring")}</p> : <None query={query} />;
  return (
    <div className="tune ws-tune">
      {payouts.length > 0 && (
        <section className="panel-sec tune-group" data-testid="group-payouts">
          <h3 className="panel-cap">{t("workspace.payouts")}</h3>
          <p className="panel-note">{t("workspace.payouts_says")}</p>
          {payouts.map(({ it: p, under }) => (
            <div className="ws-pays" key={p.id} data-testid={`payout-${p.id}`}>
              <div className="num-row is-block">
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
                  {/* A cap a setting holds is tuned in that setting's own row, under the payout. */}
                  {typeof p.cap !== "string" && (
                    <>
                      <span className="num-unit">{t("workspace.cap")}</span>
                      <AmountField value={p.cap} label={t("workspace.cap")} onChange={(cap) => write(withPayout(doc, p.id, { cap }), `payout ${p.id} cap ${cap ?? "none"}`)} testId={`cap-${p.id}`} />
                    </>
                  )}
                </div>
                {p.description !== p.id && <p className="tune-desc">{p.description}</p>}
              </div>
              <Sized project={project} settings={under} edit={edit} merged={merged} />
            </div>
          ))}
        </section>
      )}
      {multipliers.length > 0 && (
        <section className="panel-sec tune-group" data-testid="group-multipliers">
          <h3 className="panel-cap">{t("workspace.multipliers")}</h3>
          <p className="panel-note">{t("workspace.multipliers_says")}</p>
          {multipliers.map(({ it: m, under }) => (
            <div className="ws-pays" key={m.id} data-testid={`multiplier-${m.id}`}>
              <div className="num-row is-block">
                <div className="num-label">
                  <i className="num-dot" aria-hidden="true" />
                  <span className="num-name mono">{m.id}</span>
                  <span className="num-unit">{t("workspace.scales", { payouts: m.scales.join(", ") })}</span>
                </div>
                {m.description !== m.id && <p className="tune-desc">{m.description}</p>}
              </div>
              <Sized project={project} settings={under} edit={edit} merged={merged} />
            </div>
          ))}
        </section>
      )}
      {streak && doc.streak && (
        <section className="panel-sec tune-group" data-testid="streak">
          <h3 className="panel-cap">{t("workspace.streak")}</h3>
          <p className="panel-note">{doc.streak.breaksOn.length > 0 ? t("workspace.streak_says", { builds: doc.streak.builds.event, breaks: doc.streak.breaksOn.join(", ") }) : t("workspace.streak_says_unbroken", { builds: doc.streak.builds.event })}</p>
          {typeof doc.streak.grace === "number" && (
            <div className="num-row">
              <div className="num-label">
                <i className="num-dot" aria-hidden="true" />
                <span className="num-name">{t("workspace.streak_grace")}</span>
              </div>
              <div className="num-ctl">
                <AmountField value={doc.streak.grace} label={t("workspace.streak_grace")} onChange={(grace) => grace !== null && write(withStreak(doc, { grace }), `streak grace ${grace}`)} testId="streak-grace" />
              </div>
              <p className="tune-desc">{t("workspace.streak_grace_says")}</p>
            </div>
          )}
          <Sized project={project} settings={streakUnder} edit={edit} merged={merged} />
        </section>
      )}
      {rest.length > 0 && (
        <section className="panel-sec tune-group" data-testid="group-scoring">
          <h3 className="panel-cap">{t("workspace.group.scoring")}</h3>
          {rest.map((s) => (
            <SettingRow key={s.id} project={project} s={s} edit={edit} merged={merged} />
          ))}
        </section>
      )}
    </div>
  );
}

const SCALE_W = 440;
const SCALE_H = 96;

/**
 * Where each tier starts as a scale, in a panel opened wide, as the older page draws its thresholds (ADR 0068):
 * each start marked on one line with its tier, a merged start that was moved left as a ghost, and the rounds
 * finished on the page as dots along it, so the owner sees where play lands against what the tiers ask.
 */
function TierScale({ starts, merged, scores }: { starts: Evaluation["tierStarts"]; merged: Evaluation["tierStarts"] | undefined; scores: readonly number[] }) {
  const room = useRef<HTMLDivElement>(null);
  const measured = useBox(room).width;
  const width = measured > 0 ? Math.round(measured) : SCALE_W;
  const top = Math.max(1, ...SET_TIERS.map((tier) => starts[tier]), ...SET_TIERS.map((tier) => merged?.[tier] ?? 0), ...scores) * 1.1;
  const x = (score: number): number => 20 + (Math.max(0, score) / top) * (width - 40);
  const line = 52;
  return (
    <div ref={room} className="rating-room">
      <svg viewBox={`0 0 ${width} ${SCALE_H}`} width={width} height={SCALE_H} className="rating-scale" role="img" aria-label={t("workspace.tier_scale")} data-testid="tier-scale">
        <line x1={x(0)} x2={x(top)} y1={line} y2={line} className="chart-axis" />
        {SET_TIERS.map((tier) => (merged && merged[tier] !== starts[tier] ? <line key={`was-${tier}`} x1={x(merged[tier])} x2={x(merged[tier])} y1={line - 6} y2={line + 6} className="scale-ghost" /> : null))}
        {SET_TIERS.map((tier, i) => (
          <g key={tier} className={`scale-mark ${merged && merged[tier] !== starts[tier] ? "is-changed" : ""}`}>
            <line x1={x(starts[tier])} x2={x(starts[tier])} y1={line - 8} y2={line + 8} />
            {/* Neighbouring tiers take turns above the line, so close starts do not print over each other. */}
            <text x={x(starts[tier])} y={line - (i % 2 === 0 ? 14 : 30)} textAnchor="middle">
              {t(`workspace.tier.${tier}`)}
            </text>
            <text x={x(starts[tier])} y={line + (i % 2 === 0 ? 22 : 36)} textAnchor="middle" className="scale-score">
              {starts[tier]}
            </text>
          </g>
        ))}
        {scores.map((score, i) => (
          <circle key={i} cx={x(score)} cy={line} r={4} className="scale-round is-draft" data-testid="scale-round">
            <title>{String(score)}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}

/**
 * Rating: where each tier starts, and the stretch of play the live tier reads, a mode of its own as on the older
 * page (ADR 0069, ADR 0139). A puzzle that says neither is scored and never judged, and is given both from here.
 * `scores` are the rounds finished on the page, drawn on the scale when the panel is open wide.
 */
export function RatingPanel({ project, edit, merged, query, scores }: { project: Project; edit: Edit; merged: Merged; query: string; scores: readonly number[] }) {
  const doc = project.document!;
  const wide = useContext(WidePanel);
  const write = (next: Document, summary: string): void => edit("puzzle.json", docText(next), summary);
  const judged = doc.evaluation;
  const was = merged.document?.evaluation;
  if (!judged)
    return (
      <div className="tune ws-tune">
        <section className="panel-sec tune-group">
          <h3 className="panel-cap">{t("workspace.tiers")}</h3>
          <p className="panel-note" data-testid="unjudged">
            {t("workspace.unjudged")}
          </p>
          <div className="tune-actions">
            <button type="button" className="btn btn-mini" onClick={() => write(withEvaluation(doc, {}), "its rounds are judged")} data-testid="judge">
              {t("workspace.judge")}
            </button>
          </div>
        </section>
      </div>
    );
  const tiers = SET_TIERS.filter((tier) => found(query, t("workspace.tiers"), t(`workspace.tier.${tier}`)));
  const pace = found(query, t("workspace.pace"), t("workspace.pace_window"), t("workspace.pace_window_says"));
  if (tiers.length === 0 && !pace) return <None query={query} />;
  return (
    <div className="tune ws-tune">
      {tiers.length > 0 && (
        <section className="panel-sec tune-group" data-testid="tiers">
          <h3 className="panel-cap">{t("workspace.tiers")}</h3>
          {wide && <TierScale starts={judged.tierStarts} merged={was?.tierStarts} scores={scores} />}
          <p className="panel-note">{t("workspace.tiers_says")}</p>
          <div className="ws-tiers">
            {tiers.map((tier) => {
              const changed = was !== undefined && was.tierStarts[tier] !== judged.tierStarts[tier];
              return (
                <div className={`num-row ${changed ? "is-changed" : ""}`} key={tier} data-testid={`tier-row-${tier}`} data-changed={changed ? "1" : undefined}>
                  <div className="num-label">
                    <i className="num-dot" aria-hidden="true" />
                    <span className="num-name">{t(`workspace.tier.${tier}`)}</span>
                    <span className="num-unit">{t("workspace.points")}</span>
                  </div>
                  <div className="num-ctl">
                    <AmountField value={judged.tierStarts[tier]} label={t(`workspace.tier.${tier}`)} onChange={(at) => at !== null && write(withEvaluation(doc, { tier, at }), `${tier} starts at ${at}`)} testId={`tier-${tier}`} />
                  </div>
                  {changed && <Back name={t(`workspace.tier.${tier}`)} value={String(was.tierStarts[tier])} onReset={() => write(withEvaluation(doc, { tier, at: was.tierStarts[tier] }), `${tier} starts at ${was.tierStarts[tier]}`)} testId={`reset-tier-${tier}`} />}
                </div>
              );
            })}
          </div>
        </section>
      )}
      {pace && (
        <section className="panel-sec tune-group" data-testid="pace">
          <h3 className="panel-cap">{t("workspace.pace")}</h3>
          <div className={`num-row ${was !== undefined && was.paceWindowSeconds !== judged.paceWindowSeconds ? "is-changed" : ""}`} data-testid="pace-row">
            <div className="num-label">
              <i className="num-dot" aria-hidden="true" />
              <span className="num-name">{t("workspace.pace_window")}</span>
              <span className="num-unit">{t("workspace.seconds")}</span>
            </div>
            <div className="num-ctl">
              <AmountField value={judged.paceWindowSeconds} label={t("workspace.pace_window")} onChange={(s) => s !== null && s > 0 && write(withEvaluation(doc, { paceWindowSeconds: s }), `pace window ${s}s`)} testId="pace-window" />
            </div>
            {was !== undefined && was.paceWindowSeconds !== judged.paceWindowSeconds && <Back name={t("workspace.pace_window")} value={String(was.paceWindowSeconds)} onReset={() => write(withEvaluation(doc, { paceWindowSeconds: was.paceWindowSeconds }), `pace window ${was.paceWindowSeconds}s`)} testId="reset-pace-window" />}
            <p className="tune-desc">{t("workspace.pace_window_says")}</p>
          </div>
        </section>
      )}
      {query === "" && (
        <div className="tune-actions">
          <button type="button" className="btn btn-mini btn-quiet" onClick={() => write(withEvaluation(doc, null), "its rounds are no longer judged")} data-testid="unjudge">
            {t("workspace.unjudge")}
          </button>
        </div>
      )}
    </div>
  );
}

/** The kinds of text key every puzzle shares, in the order Text shows them: a key's kind is what stands before its dot. */
const TEXT_KINDS = ["puzzle", "stage", "piece", "callout", "reason", "stat", "gauge", "control", "other"] as const;
type TextKind = (typeof TEXT_KINDS)[number];
function textKind(key: string): TextKind {
  if (!key.includes(".")) return key === "name" || key === "how_to" ? "puzzle" : "other";
  const kind = key.slice(0, key.indexOf("."));
  if (kind === "event") return "callout";
  return (TEXT_KINDS as readonly string[]).includes(kind) && kind !== "puzzle" && kind !== "other" ? (kind as TextKind) : "other";
}

/**
 * Text: every string the puzzle says, by the keys its document declares, a card for each kind of key (ADR 0140).
 * Each key says what its text is and where a player reads it. A key that is a line is typed on one line and can
 * hold no line break; only prose, such as how to play, has room for more. A text that is not the merged one is
 * marked, and a button puts it back.
 */
export function TextPanel({ project, edit, merged, query }: { project: Project; edit: Edit; merged: Merged; query: string }) {
  const texts = project.document!.texts.filter((x) => found(query, x.key, x.description, project.words[x.key]));
  if (texts.length === 0) return <None query={query} />;
  const write = (key: string, text: string): void => edit("words.json", jsonFile({ ...project.words, [key]: text }), `text ${key}`);
  const kinds = TEXT_KINDS.filter((kind) => texts.some((x) => textKind(x.key) === kind));
  return (
    <div className="tune ws-tune ws-texts">
      {kinds.map((kind) => (
        <section className="panel-sec tune-group" key={kind} data-testid={`texts-${kind}`}>
          <h3 className="panel-cap">{t(`workspace.texts.${kind}`)}</h3>
          {texts
            .filter((x) => textKind(x.key) === kind)
            .map((x) => {
              const key = x.key;
              const line = isLine(x);
              const text = project.words[key] ?? "";
              const was = merged.words?.[key];
              const changed = merged.words !== null && was !== undefined && was !== text;
              const shows = x.placeholders && x.placeholders.length > 0 ? t("workspace.text_shows", { values: x.placeholders.map((name) => `{${name}}`).join(", ") }) : null;
              const field = { id: `ws-text-${key}`, value: text, placeholder: t("workspace.text_missing"), "aria-describedby": `ws-text-${key}-says`, "data-testid": `input-text-${key}` };
              return (
                <div className={`num-row is-block ${changed ? "is-changed" : ""}`} key={key} data-testid={`text-${key}`} data-form={line ? "line" : "prose"} data-changed={changed ? "1" : undefined}>
                  <label className="num-label" htmlFor={`ws-text-${key}`}>
                    <i className="num-dot" aria-hidden="true" />
                    <span className="num-name mono">{key}</span>
                    {!line && <span className="num-unit">{t("workspace.text_prose")}</span>}
                  </label>
                  <span className="num-ctl">
                    {/* A line is typed on one line: a break pasted into it is a space. */}
                    {line ? <input type="text" {...field} onChange={(e) => write(key, asLine(e.target.value))} /> : <textarea rows={4} {...field} onChange={(e) => write(key, e.target.value)} />}
                  </span>
                  {changed && <Back name={key} value={was} onReset={() => write(key, was)} testId={`reset-text-${key}`} />}
                  <p id={`ws-text-${key}-says`} className="tune-desc" data-testid={`says-text-${key}`}>
                    {x.description}
                    {shows && <span className="ws-bounds mono"> {shows}</span>}
                  </p>
                </div>
              );
            })}
        </section>
      ))}
    </div>
  );
}

/** The line that says where a project stands: it cannot be played, it plays and is missing something, or it plays. */
export const stateLine = (project: Pick<Project, "state" | "lacks">): string => (project.state === "invalid" ? "workspace.checks.invalid" : project.lacks.length > 0 ? "workspace.checks.lacking" : "workspace.checks.valid");

/** Checks: why the project cannot be played, or what it is missing, and a button that records its witness rounds (ADR 0142). */
export function ChecksPanel({ project, edit }: { project: Project; edit: Edit }) {
  const record = (): void => {
    if (!project.composed) return;
    const rounds = project.composed.document.ladder.map((s) => witnessPlayed(project.composed!, `witness-${s.stage}`, s.stage));
    edit("witness.json", `[\n${rounds.map((w) => JSON.stringify(w)).join(",\n")}\n]\n`, `record ${rounds.length} witness ${rounds.length === 1 ? "round" : "rounds"}`);
  };
  const list = project.state === "invalid" ? project.invalid : project.lacks;
  return (
    <div className="tune">
      <section className="panel-sec">
        <p className={`ws-state-line is-${project.state}`} data-testid="checks-state">
          <i className={`status-dot ${project.state === "invalid" ? "is-refused" : project.lacks.length > 0 ? "is-busy" : ""}`} aria-hidden="true" />
          {t(stateLine(project))}
        </p>
        {list.length > 0 && (
          <ul className="ws-lacks" data-testid="checks-lacks">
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
