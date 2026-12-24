import { useState, type ReactNode } from "react";
import { t } from "@openseas/boards";
import { GROWTHS, withPayout, type Project } from "@openseas/projects";
import { relationProblem, whenProblem, type Document, type SettingDecl } from "@openseas/puzzle";
import { placed } from "./placed.js";
import { BYS, byOf, byProblem, indexable, momentAdded, momentRemoved, sizable, sizes, streakAdded, streakReadBy, streakRemoved, withGrace, withMoment, withScaleRead, withScaledBy, type By, boundAdded, cappable, freeKey, keyProblem, listSettings, placeless, relationAdded, relationAs, relationRestored, seenByOf, withBound, withControl, withRelation, withSignal, withZone, countable, eventsIn, fieldReadBy, paying, withCheck, withCounts, withCovered, withDraw, withGauge, withMultiplierOn, withPaidOn, withScaled, withStreakOf, withTask, withTaskEnd, withTaskGraded, withTaskRead, taskProblem, givers, TASK_ENDS, TASK_GRADED, type TaskEnd, type TaskGraded, wholeSettings, withChange, withDescription, withEnding, withEndingSetting, withField, withGesture, withGrid, withLogLimit, withMark, withShape, withStates, withTeaching, withTempo, withTick, withVerb, wholeFrom, wasNamed } from "./docEdit.js";
import { Adder, EditDecl, Plus, Fields, Line, Links, ListFoot, Many, Name, Pick, Reads, Remove, States, Toggles, useListEdits } from "./edits.jsx";
import { FULL, MEASURES, staged, stageHolds, stageProblem, stageRemoved, stageRenamed, stageRestored, stageTexts, taughtAt, untaught, withAdvance, withLayerAt, withRule, withStage, type GoneStage } from "./ladder.js";
import { Tool } from "../studio/icons.jsx";
import type { Merged } from "./changed.js";
import { Glyph, type GlyphGroup } from "./glyphs.js";
import type { DocumentChapter, Place } from "./modes.js";
import { AmountField, Back, None, RatingPanel, SettingRow, docText, found, settingFound, type Edit } from "./panels.jsx";

/**
 * The five chapters built from the document (ADR 0146 decision 2, ADR 0156): Round, Board, Deal, Scoring and
 * Judgement. Each is sections under headings, a section a list the document holds, and each declaration stands with
 * the numbers it reads under it. Nothing here draws the puzzle: a fixed choice of the document's shape is its glyph,
 * the same for any project, and a project's own ids and settings are a form. What a declaration fixes by itself is
 * changed here (ADR 0157): a closed choice, a flag, and a whole number the document holds. Round's moves, events and
 * endings and Board's terrain and pieces are added, renamed and removed in their lists (ADR 0158, `edits.tsx`).
 */

interface Ctx {
  readonly project: Project;
  readonly doc: Document;
  readonly edit: Edit;
  readonly merged: Merged;
  /** What is typed in the chapter's search, lower case. */
  readonly q: string;
  /** Opens another place on the page: what still names a declaration is a link to where. */
  readonly onGoto: (place: Place) => void;
}

/** A section of a chapter: a heading, how many it holds, a line on what it is, and its declarations. */
function Sec({ id, title, count, says, tool, children }: { id: string; title: string; count?: number | string; says?: string; tool?: ReactNode; children?: ReactNode }) {
  return (
    <section className="ch-sec" data-testid={`sec-${id}`}>
      <h3 className="ch-h">
        {title}
        {count !== undefined && <span className="ch-n">{count}</span>}
        {tool}
      </h3>
      {says && <p className="ch-says">{says}</p>}
      {children}
    </section>
  );
}

/** A list the document holds and this project leaves empty: still drawn, one line saying so. */
function Empty({ id, title, says, children }: { id: string; title: string; says: string; children?: ReactNode }) {
  return (
    <section className="ch-sec is-none" data-testid={`sec-${id}`}>
      <h3 className="ch-h">{title}</h3>
      <p className="ch-says">{says}</p>
      <span className="ch-none">{t("workspace.chapter.nothing")}</span>
      {children}
    </section>
  );
}

/** One declaration: its id as the document spells it, a gloss beside it, its line of description, then what it holds. */
function Decl({ id, gloss, says, testId, children }: { id: string; gloss?: ReactNode; says?: string; testId?: string; children?: ReactNode }) {
  return (
    <div className="ch-decl" data-testid={testId}>
      <div className="ch-decl-head">
        <span className="ch-id mono">{id}</span>
        {gloss && <span className="ch-gloss">{gloss}</span>}
      </div>
      {says && says !== id && <p className="ch-desc">{says}</p>}
      {children}
    </div>
  );
}

/** A labelled row of a declaration. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ch-field">
      <span className="ch-label">{label}</span>
      <span className="ch-value">{children}</span>
    </div>
  );
}

/** A small mark in a row: a link to a setting, a field with its type's glyph, a state, or what breaks or costs. */
function Chip({ children, tone, glyph }: { children: ReactNode; tone?: "link" | "bad" | "on" | undefined; glyph?: { group: GlyphGroup; value: string } }) {
  return (
    <span className={`ch-chip${tone ? ` is-${tone}` : ""}`}>
      {glyph && <Glyph group={glyph.group} value={glyph.value} size={13} />}
      {children}
    </span>
  );
}

/**
 * A closed choice of the document's shape: every value it may take as its glyph, the one the project holds pressed.
 * With words, each glyph has its value beside it; without, its value is its tip. A choice the page cannot change yet
 * is read and takes no press.
 */
function Choice({
  group,
  values,
  value,
  words = false,
  ids = false,
  glyphOf,
  label,
  onChange,
  testId,
}: {
  group: GlyphGroup;
  values: readonly string[];
  value: string;
  words?: boolean;
  /** The values are the project's own ids: each is spelled beside its glyph as the document spells it. */
  ids?: boolean;
  /** The glyph a value is drawn with, where it is not the value's own. */
  glyphOf?: (value: string) => string;
  label: string;
  onChange?: (value: string) => void;
  testId?: string;
}) {
  return (
    <span className={`ch-choice${onChange ? "" : " is-read"}`} role="radiogroup" aria-label={label} aria-disabled={onChange ? undefined : true} data-testid={testId} data-value={value}>
      {values.map((v) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} aria-label={v} data-tip={words || ids ? undefined : v} className={`ch-opt${words || ids ? "" : " tip"}`} tabIndex={onChange ? 0 : -1} onClick={onChange && v !== value ? () => onChange(v) : undefined} data-testid={testId ? `${testId}-${v}` : undefined}>
          <Glyph group={group} value={glyphOf ? glyphOf(v) : v} />
          {ids ? <span className="mono">{v}</span> : words && <span>{v.charAt(0).toUpperCase() + v.slice(1)}</span>}
        </button>
      ))}
    </span>
  );
}

/** A whole number the document holds itself, typed or stepped, never less than one. */
function Whole({ value, label, unit, onChange, testId }: { value: number; label: string; unit?: string; onChange(v: number): void; testId: string }) {
  const shown = String(value);
  const [text, setText] = useState(shown);
  const [was, setWas] = useState(shown);
  // A value changed from elsewhere (put back as merged, or a working copy arriving) is shown as it now is.
  if (shown !== was) {
    setWas(shown);
    if (shown !== text.trim()) setText(shown);
  }
  const wrong = wholeFrom(text) === null;
  return (
    <span className="ch-whole">
      <span className="tune-stepper">
        <button type="button" className="btn btn-mini btn-sq" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label={t("studio.less", { key: label })} data-testid={`less-${testId}`}>
          −
        </button>
        <input
          type="text"
          className="tune-number mono"
          inputMode="numeric"
          value={text}
          aria-label={label}
          aria-invalid={wrong}
          onChange={(e) => {
            setText(e.target.value);
            const n = wholeFrom(e.target.value);
            if (n !== null && n !== value) onChange(n);
          }}
          data-testid={`input-${testId}`}
        />
        <button type="button" className="btn btn-mini btn-sq" onClick={() => onChange(value + 1)} aria-label={t("studio.more", { key: label })} data-testid={`more-${testId}`}>
          +
        </button>
      </span>
      {unit && <span className="ch-dim">{unit}</span>}
      {wrong && (
        <span className="ch-refused" role="alert" data-testid={`wrong-${testId}`}>
          {t("workspace.edit.whole_wrong", { value: shown })}
        </span>
      )}
    </span>
  );
}

/** A flag of the document, a switch. */
function Flag({ on, label, onChange, testId }: { on: boolean; label: string; onChange(on: boolean): void; testId: string }) {
  return <input type="checkbox" role="switch" className="switch" checked={on} aria-label={label} onChange={(e) => onChange(e.target.checked)} data-testid={testId} />;
}

/** What a changed value was when merged, with the button that puts it back. Nothing where it is as merged. */
function Was({ now, merged, name, onReset, testId }: { now: unknown; merged: unknown; name: string; onReset(): void; testId: string }) {
  if (merged === undefined || JSON.stringify(now) === JSON.stringify(merged)) return null;
  const value = String(merged);
  return (
    <span className="ch-was" data-testid={`was-${testId}`}>
      {t("workspace.was", { value })}
      <Back name={name} value={value} onReset={onReset} testId={`reset-${testId}`} />
    </span>
  );
}

/** The settings that stand under one declaration, each a row. */
function Under({ c, settings }: { c: Ctx; settings: readonly SettingDecl[] }) {
  if (settings.length === 0) return null;
  return (
    <div className="ws-sized">
      {settings.map((s) => (
        <SettingRow key={s.id} project={c.project} s={s} edit={c.edit} merged={c.merged} />
      ))}
    </div>
  );
}

/** A number the document holds itself, or the setting that holds it. */
function Amount({ value }: { value: number | string | undefined }) {
  if (value === undefined) return <span className="ch-dim">{t("workspace.none_word")}</span>;
  return typeof value === "string" ? <Chip tone="link">{value}</Chip> : <span className="mono">{value}</span>;
}

/**
 * What the search leaves of a list: a thing is shown when the search finds it or any setting under it. Found itself,
 * it shows every setting it has.
 */
function shown<T>(c: Ctx, list: readonly T[], texts: (it: T) => (string | undefined)[], under: (it: T) => readonly SettingDecl[] = () => []): { it: T; under: readonly SettingDecl[] }[] {
  return list.flatMap((it) => {
    const own = found(c.q, ...texts(it));
    const u = own ? under(it) : under(it).filter((s) => settingFound(s, c.q));
    return own || u.length > 0 ? [{ it, under: u }] : [];
  });
}
const some = (c: Ctx, settings: readonly SettingDecl[], ...texts: (string | undefined)[]): readonly SettingDecl[] | null => {
  const own = found(c.q, ...texts);
  const u = own ? settings : settings.filter((s) => settingFound(s, c.q));
  return own || u.length > 0 ? u : null;
};

/** The sections a chapter has left after the search, or that nothing was found. */
function Sections({ c, children }: { c: Ctx; children: (ReactNode | false | null)[] }) {
  const kept = children.filter((x) => x !== false && x !== null);
  if (kept.length === 0) return <None query={c.q} />;
  return <div className="tune ws-tune ws-chapter">{kept}</div>;
}

/** The events a multiplier or the streak is read on: each a switch, at least one on, and the condition the document holds after them. */
function Named({ text, events, label, onToggle, testId }: { text: string; events: readonly string[]; label: string; onToggle(event: string, on: boolean): void; testId: string }) {
  const named = eventsIn(text);
  return (
    <>
      <Many what={t("workspace.kind.event")} label={label} options={events} on={named.events} refuse={(_e, on) => (!on && named.events.length === 1 ? t("workspace.scoring.named_one") : null)} onToggle={onToggle} testId={testId} />
      {named.every && <span className="ch-dim">{t("workspace.scoring.named_every")}</span>}
      {named.when !== null && <span className="ch-dim mono">{t("workspace.scoring.named_when", { when: named.when })}</span>}
    </>
  );
}


/** The one button of a section a puzzle has one of or none: it adds it, and pressed where it cannot, says what is missing. It is never greyed out. */
function AddOne({ what, missing, onAdd, testId }: { what: string; missing: string | null; onAdd(): void; testId: string }) {
  const [refused, setRefused] = useState(false);
  return (
    <div className="ch-foot">
      <button type="button" className="ch-add" onClick={() => (missing === null ? onAdd() : setRefused(true))} data-testid={`add-${testId}`}>
        <Plus />
        {what}
      </button>
      {refused && missing !== null && (
        <p className="ch-refused" role="alert" data-testid={`add-${testId}-refused`}>
          {missing}
        </p>
      )}
    </div>
  );
}

/** A number the document holds itself or the whole setting that holds it: a switch between the two, then the number or the setting's chip. The setting's own row stands under the declaration. */
function NumberOrSetting({ doc, value, label, least, onChange, testId }: { doc: Document; value: number | string; label: string; least: number; onChange(v: number | string): void; testId: string }) {
  const settings = wholeSettings(doc);
  const [refused, setRefused] = useState(false);
  const kind = typeof value === "string" ? "setting" : "number";
  return (
    <>
      <span className="ch-choice" role="radiogroup" aria-label={label} data-testid={`${testId}-holds`} data-value={kind}>
        {(["number", "setting"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={k === kind}
            className="ch-opt"
            onClick={() => {
              if (k === kind) return;
              setRefused(k === "setting" && settings.length === 0);
              if (k === "number") onChange(least);
              else if (settings[0] !== undefined) onChange(settings[0]);
            }}
            data-testid={`${testId}-holds-${k}`}
          >
            <span>{t(`workspace.scoring.holds.${k}`)}</span>
          </button>
        ))}
      </span>
      {typeof value === "string" ? <Reads doc={doc} value={value} options={settings} onChange={onChange} testId={`${testId}-setting`} /> : <AmountField value={value} label={label} onChange={(v) => v !== null && v >= least && onChange(v)} testId={testId} />}
      {refused && (
        <span className="ch-refused" role="alert" data-testid={`${testId}-refused`}>
          {t("workspace.edit.no_whole_any")}
        </span>
      )}
    </>
  );
}

/** What a multiplier scales by: the four kinds as a switch, the setting it reads, and by a field, the field. A kind the document cannot hold says why when pressed. */
function ScalesBy({ doc, m, write }: { doc: Document; m: Document["multipliers"][number]; write(next: Document, summary: string): void }) {
  const [refused, setRefused] = useState<string | null>(null);
  const by = byOf(m);
  const setting = "percent" in m.by ? m.by.percent : m.by.table;
  return (
    <>
      <Field label={t("workspace.scoring.by")}>
        <Choice
          group="multipliers.by"
          values={BYS}
          value={by}
          glyphOf={(v) => (v === "percent" ? v : `table.${v}`)}
          label={t("workspace.scoring.by")}
          onChange={(v) => {
            const why = byProblem(doc, m.id, v as By);
            setRefused(why === null ? null : t(`workspace.scoring.by.${why}`));
            if (why === null) write(withScaledBy(doc, m.id, v as By), `multiplier ${m.id}: by ${v}`);
          }}
          testId={`scales-by-${m.id}`}
        />
        <span className="ch-dim">{t(`workspace.scoring.by.${by === "percent" ? by : `table.${by}`}`)}</span>
        {"field" in m.by && <Pick value={m.by.field} what={t("workspace.kind.field")} label={t("workspace.scoring.by_field")} options={indexable(doc, m)} onChange={(f) => f !== null && write(withScaleRead(doc, m.id, { field: f }), `multiplier ${m.id}: by the field ${f}`)} testId={`by-field-${m.id}`} />}
        {refused && (
          <span className="ch-refused" role="alert" data-testid={`scales-by-${m.id}-refused`}>
            {refused}
          </span>
        )}
      </Field>
      <Field label={t(by === "percent" ? "workspace.scoring.percent" : "workspace.scoring.table")}>
        <Reads doc={doc} value={setting} options={by === "percent" ? wholeSettings(doc) : listSettings(doc)} onChange={(id) => write(withScaleRead(doc, m.id, { setting: id }), `multiplier ${m.id}: reads ${id}`)} testId={`reads-${m.id}`} />
      </Field>
    </>
  );
}

const END_KEY: Readonly<Record<TaskEnd, string>> = { "done": "done", "given-up": "given_up", "out-of-time": "out_of_time" };

/**
 * How a task ends and what it is graded against (ADR 0176). The three endings are switches, any number on and one at
 * least: given up reads a control and out of time a whole setting, each a chip that picks. Graded is one of three,
 * and a graded task reads the list setting that holds what each grade takes. A press the document cannot hold
 * changes nothing and says what is missing.
 */
function TaskEnding({ doc, k, write }: { doc: Document; k: Document["tasks"][number]; write(next: Document, summary: string): void }) {
  const [refused, setRefused] = useState<{ at: "ends" | "graded"; why: string } | null>(null);
  const says = (at: "ends" | "graded") =>
    refused?.at === at && (
      <span className="ch-refused" role="alert" data-testid={`task-${at}-${k.id}-refused`}>
        {refused.why}
      </span>
    );
  return (
    <>
      <Field label={t("workspace.scoring.ends")}>
        <span className="ch-fields" role="group" aria-label={t("workspace.scoring.ends")} data-testid={`task-ends-${k.id}`} data-value={k.ends.join(" ")}>
          {TASK_ENDS.map((end) => {
            const on = k.ends.includes(end);
            return (
              <button
                key={end}
                type="button"
                className={`ch-chip ch-link ch-many${on ? " is-link" : ""}`}
                aria-pressed={on}
                onClick={() => {
                  const why = taskProblem(doc, k.id, { end, on: !on });
                  setRefused(why === null ? null : { at: "ends", why: t(`workspace.scoring.task.${why}`, { id: k.id }) });
                  if (why === null) write(withTaskEnd(doc, k.id, end, !on), `task ${k.id}: ${on ? "no longer ends" : "ends"} ${end}`);
                }}
                data-testid={`task-ends-${k.id}-${end}`}
              >
                <Glyph group="tasks.ends" value={end} size={14} />
                {t(`workspace.scoring.end.${END_KEY[end]}`)}
              </button>
            );
          })}
        </span>
        {k.control !== undefined && <Pick value={k.control} what={t("workspace.kind.control")} label={t("workspace.scoring.given_up_with")} options={givers(doc, k.id)} onChange={(id) => id !== null && write(withTaskRead(doc, k.id, { control: id }), `task ${k.id}: given up with ${id}`)} testId={`task-control-${k.id}`} />}
        {k.setting !== undefined && <Reads doc={doc} value={k.setting} options={wholeSettings(doc)} onChange={(id) => write(withTaskRead(doc, k.id, { setting: id }), `task ${k.id}: timed by ${id}`)} testId={`task-setting-${k.id}`} />}
        {says("ends")}
      </Field>
      <Field label={t("workspace.scoring.graded")}>
        <Choice
          group="tasks.graded"
          values={TASK_GRADED}
          value={k.graded}
          label={t("workspace.scoring.graded")}
          onChange={(v) => {
            const why = taskProblem(doc, k.id, { graded: v as TaskGraded });
            setRefused(why === null ? null : { at: "graded", why: t(`workspace.scoring.task.${why}`, { id: k.id }) });
            if (why === null) write(withTaskGraded(doc, k.id, v as TaskGraded), `task ${k.id}: graded by ${v}`);
          }}
          testId={`task-graded-${k.id}`}
        />
        <span className="ch-dim">{t(`workspace.scoring.graded.${k.graded}`)}</span>
        {k.steps !== undefined && <Reads doc={doc} value={k.steps} options={listSettings(doc)} onChange={(id) => write(withTaskRead(doc, k.id, { steps: id }), `task ${k.id}: grades read ${id}`)} testId={`task-steps-${k.id}`} />}
        {says("graded")}
      </Field>
    </>
  );
}

const COMPARES = [">", ">=", "==", "!=", "<=", "<"] as const;
const COMPARE_WORD: Readonly<Record<string, string>> = { ">": "above", ">=": "at_least", "==": "is", "!=": "is_not", "<=": "at_most", "<": "below" };
const CONDITION = /^\s*(\S+)\s*(>=|<=|==|!=|>|<)\s*(\S+)\s*$/;

/**
 * The moment's condition: one comparison of a field of its event against a whole number, a setting or another
 * field. A button until there is one; then the field, how it compares and the value, with the cross that drops it.
 * A value that names nothing is kept as typed and said in red, and the document is not changed.
 */
function Condition({ doc, event, when, first, onChange }: { doc: Document; event: string; when: string | undefined; first: string; onChange(when: string | null): void }) {
  const fields = Object.keys(doc.events.find((e) => e.id === event)?.fields ?? {});
  const settings = doc.settings.map((s) => s.id);
  const m = when === undefined ? null : CONDITION.exec(when);
  const [text, setText] = useState(m?.[3] ?? "");
  const [was, setWas] = useState(m?.[3] ?? "");
  if (m && m[3] !== was) {
    setWas(m[3]!);
    setText(m[3]!);
  }
  if (when === undefined)
    return (
      <button type="button" className="ch-add" onClick={() => onChange(`${first} > 0`)} data-testid="moment-when-add">
        <Plus />
        {t("workspace.scoring.condition")}
      </button>
    );
  // A condition written some other way is shown as written, and may be dropped.
  if (!m)
    return (
      <>
        <span className="ch-dim mono">{when}</span>
        <Remove what={t("workspace.scoring.the_condition")} onPress={() => onChange(null)} testId="moment-when-remove" />
      </>
    );
  const [, left, op, right] = m as unknown as [string, string, string, string];
  const wrong = text.trim() === "" || whenProblem(`${left} ${op} ${text.trim()}`, fields, settings) !== null;
  return (
    <>
      <Pick value={left} what={t("workspace.kind.field")} label={t("workspace.scoring.when")} options={fields.includes(left.replace(/\.length$/, "")) ? fields.map((f) => (f === left.replace(/\.length$/, "") ? left : f)) : [left, ...fields]} onChange={(f) => f !== null && onChange(`${f} ${op} ${right}`)} testId="moment-when-field" />
      <Pick value={op} what="" label={t("workspace.scoring.compares")} options={COMPARES} hint={(o) => t(`workspace.scoring.compare.${COMPARE_WORD[o]}`)} onChange={(o) => o !== null && onChange(`${left} ${o} ${right}`)} testId="moment-when-op" />
      <input
        type="text"
        className="tune-number mono ws-amount"
        value={text}
        aria-label={t("workspace.scoring.when_value")}
        aria-invalid={wrong}
        onChange={(e) => {
          setText(e.target.value);
          const next = `${left} ${op} ${e.target.value.trim()}`;
          if (e.target.value.trim() !== "" && whenProblem(next, fields, settings) === null) onChange(next);
        }}
        data-testid="moment-when-value"
      />
      <Remove what={t("workspace.scoring.the_condition")} onPress={() => onChange(null)} testId="moment-when-remove" />
      {wrong && (
        <span className="ch-refused" role="alert" data-testid="moment-when-wrong">
          {t("workspace.scoring.when_wrong")}
        </span>
      )}
    </>
  );
}

const MOVE_FIELDS = ["place", "places", "direction", "number", "flag"] as const;
const EVENT_FIELDS = [...MOVE_FIELDS, "points"] as const;
type Relation = Document["relations"][number];
const RELATIONS = ["at-most", "below", "ascending", "fits"] as const;

/** What a relation holds between, drawn from only the values it names: bars for two numbers, a count of the board's cells, a list's entries as steps. */
function RelationPicture({ doc, r }: { doc: Document; r: Relation }) {
  const of = (id: string): unknown => doc.settings.find((x) => x.id === id)?.default;
  const a = of(r.a);
  if (r.is === "ascending") {
    const list = Array.isArray(a) ? a.filter((n): n is number => typeof n === "number") : [];
    const most = Math.max(1, ...list);
    return (
      <div className="rl-steps" aria-hidden="true">
        {list.map((n, i) => (
          <span key={i} className={i > 0 && n < list[i - 1]! ? "is-bad" : ""}>
            <i style={{ height: `${Math.max(6, (n / most) * 100)}%` }} />
            <b className="mono">{n}</b>
          </span>
        ))}
      </div>
    );
  }
  if (typeof a !== "number") return null;
  if (r.is === "fits") {
    const sides = doc.board.shape === "grid" ? [of(doc.board.width), of(doc.board.height)] : [of(doc.board.rings), of(doc.board.sectors)];
    const cells = typeof sides[0] === "number" && typeof sides[1] === "number" ? sides[0] * sides[1] : null;
    return cells === null ? null : (
      <p className="rl-count">
        <span className="rl-bar">
          <i className={a > cells ? "is-bad" : ""} style={{ width: `${Math.min(100, (a / cells) * 100)}%` }} />
        </span>
        {t("workspace.relations.cells", { n: String(a), cells: String(cells) })}
      </p>
    );
  }
  const b = of(r.b);
  if (typeof b !== "number") return null;
  const most = Math.max(1, a, b);
  return (
    <div className="rl-bars" aria-hidden="true">
      {(
        [
          [r.a, a, "is-a"],
          [r.b, b, "is-b"],
        ] as const
      ).map(([id, n, tone]) => (
        <p key={id}>
          <span className="mono">{id}</span>
          <span className="rl-bar">
            <i className={tone} style={{ width: `${(n / most) * 100}%` }} />
          </span>
          <b className="mono">{n}</b>
        </p>
      ))}
    </div>
  );
}

/** Deal's relations (ADR 0165, ADR 0166): each the setting it holds for, its kind as a glyph, and what it is held against, red where the working copy breaks it. */
function Relations({ c, write }: { c: Ctx; write(next: Document, summary: string): void }) {
  const { doc } = c;
  const [gone, setGone] = useState<{ r: Relation; index: number } | null>(null);
  const whole = wholeSettings(doc);
  const lists = listSettings(doc);
  const foot = (
    <div className="ch-foot">
      {gone && (
        <div className="ch-gone" data-testid="gone-relation">
          <span className="mono">{gone.r.a}</span>
          <span>{t("workspace.edit.removed")}</span>
          <button
            type="button"
            className="ch-add"
            onClick={() => {
              write(relationRestored(doc, gone.r, gone.index), `relation on ${gone.r.a}: put back`);
              setGone(null);
            }}
            data-testid="back-relation"
          >
            <Tool icon="undo" size={12} />
            {t("workspace.edit.put_back")}
          </button>
        </div>
      )}
      {relationAdded(doc) === null ? (
        <p className="ch-desc">{t("workspace.relations.cannot")}</p>
      ) : (
        <button type="button" className="ch-add" onClick={() => write(relationAdded(doc)!, "relation: added")} data-testid="add-relation">
          <Plus size={12} />
          {t("workspace.relations.add")}
        </button>
      )}
    </div>
  );
  if (doc.relations.length === 0)
    return c.q === "" ? (
      <Empty id="relations" title={t("workspace.sec.relations")} says={t("workspace.sec.relations_says")}>
        {foot}
      </Empty>
    ) : null;
  return (
    <Sec id="relations" title={t("workspace.sec.relations")} count={doc.relations.length} says={t("workspace.sec.relations_says")}>
      {doc.relations.map((r, i) => {
        const broke = relationProblem({ ...doc, relations: [r] });
        return (
          <div key={i} className={`ch-decl rl-row${broke ? " is-bad" : ""}`} data-testid={`relation-${i}`} data-is={r.is} data-broken={broke ? "1" : "0"}>
            <div className="ch-decl-head is-edit rl-head">
              <Pick value={r.a} what={t("workspace.edit.setting")} label={t("workspace.relations.a")} options={r.is === "ascending" ? lists : whole.filter((x) => !("b" in r) || x !== r.b)} onChange={(a) => a && write(withRelation(doc, i, { ...r, a } as Relation), `relation: holds for ${a}`)} testId={`relation-a-${i}`} />
              <Choice
                group="relations.is"
                values={RELATIONS.filter((is) => relationAs(doc, is, r) !== null)}
                value={r.is}
                label={t("workspace.relations.is")}
                onChange={(is) => {
                  const to = relationAs(doc, is as Relation["is"], r);
                  if (to) write(withRelation(doc, i, to), `relation on ${to.a}: ${is}`);
                }}
                testId={`relation-is-${i}`}
              />
              {r.is === "fits" ? (
                <Chip glyph={{ group: "board.shape", value: doc.board.shape }}>{t("workspace.relations.board")}</Chip>
              ) : (
                "b" in r && <Pick value={r.b} what={t("workspace.edit.setting")} label={t("workspace.relations.b")} options={whole.filter((x) => x !== r.a)} onChange={(b) => b && write(withRelation(doc, i, { ...r, b } as Relation), `relation on ${r.a}: against ${b}`)} testId={`relation-b-${i}`} />
              )}
              <Remove
                what={t("workspace.relations.one", { a: r.a })}
                onPress={() => {
                  setGone({ r, index: i });
                  write(withRelation(doc, i, null), `relation on ${r.a}: removed`);
                }}
                testId={`remove-relation-${i}`}
              />
            </div>
            <RelationPicture doc={doc} r={r} />
            <p className={broke ? "ch-refused" : "ch-reads"} role={broke ? "alert" : undefined} data-testid={`relation-says-${i}`}>
              {broke ? t("workspace.relations.broken", { why: broke }) : t(`workspace.relations.says.${r.is.replace("-", "_")}`, { a: r.a, b: "b" in r && r.is !== "fits" ? r.b : "" })}
            </p>
          </div>
        );
      })}
      {c.q === "" && foot}
    </Sec>
  );
}

/** Deal's bounds (ADR 0165, ADR 0166): a setting and the draw it caps. */
function Bounds({ c, write }: { c: Ctx; write(next: Document, summary: string): void }) {
  const { doc } = c;
  const whole = wholeSettings(doc);
  const foot =
    boundAdded(doc) === null ? (
      <p className="ch-desc">{t("workspace.bounds.cannot")}</p>
    ) : (
      <div className="ch-foot">
        <button type="button" className="ch-add" onClick={() => write(boundAdded(doc)!, "bound: added")} data-testid="add-bound">
          <Plus size={12} />
          {t("workspace.bounds.add")}
        </button>
      </div>
    );
  if (doc.deal.bounds.length === 0)
    return c.q === "" ? (
      <Empty id="bounds" title={t("workspace.sec.bounds")} says={t("workspace.sec.bounds_says")}>
        {foot}
      </Empty>
    ) : null;
  return (
    <Sec id="bounds" title={t("workspace.sec.bounds")} count={doc.deal.bounds.length} says={t("workspace.sec.bounds_says")}>
      {doc.deal.bounds.map((b, i) => {
        const value = doc.settings.find((x) => x.id === b.setting)?.default;
        return (
          <div key={i} className="ch-decl" data-testid={`bound-${i}`}>
            <div className="ch-decl-head is-edit rl-head">
              <Pick value={b.setting} what={t("workspace.edit.setting")} label={t("workspace.bounds.setting")} options={whole} onChange={(setting) => setting && write(withBound(doc, i, { setting }), `bound: ${setting} caps ${b.caps}`)} testId={`bound-setting-${i}`} />
              <span className="ch-gloss">{t("workspace.bounds.caps")}</span>
              <Pick value={b.caps} what={t("workspace.kind.draw")} label={t("workspace.bounds.draw")} options={cappable(doc)} onChange={(caps) => caps && write(withBound(doc, i, { caps }), `bound: ${b.setting} caps ${caps}`)} testId={`bound-caps-${i}`} />
              <Remove what={t("workspace.bounds.one", { setting: b.setting })} onPress={() => write(withBound(doc, i, null), `bound ${b.setting}: removed`)} testId={`remove-bound-${i}`} />
            </div>
            <p className="ch-reads">{t("workspace.bounds.says", { setting: b.setting, draw: b.caps, value: typeof value === "number" ? String(value) : "" })}</p>
          </div>
        );
      })}
      {c.q === "" && foot}
    </Sec>
  );
}

const SIGNAL_TYPES = ["number", "flag"] as const;
const SIGNAL_WHENS = ["on-change", "sampled", "at-end"] as const;

/** One way of Round's signals (ADR 0166): in or out, each signal what it carries, when it flows, and a number's least and most. */
function Signals({ c, way, L, write }: { c: Ctx; way: "in" | "out"; L: ReturnType<typeof useListEdits>; write(next: Document, summary: string): void }) {
  const { doc } = c;
  const kind = way === "in" ? "signal" : "signal_out";
  const list = shown(c, doc.signals[way], (x) => [x.id, x.description, t("workspace.sec.signals")]);
  if (list.length === 0 && c.q !== "") return null;
  return (
    <div className="sg-way" data-testid={`signals-${way}`}>
      <h4 className="ch-label sg-way-h">
        <Glyph group="signals" value={way} size={14} />
        {t(`workspace.signals.${way}`)}
        <span className="ch-n">{doc.signals[way].length}</span>
      </h4>
      {list.map(({ it: x }) => (
        <EditDecl key={x.id} L={L} kind={kind} id={x.id} testId={`signal-${x.id}`} says={x.description} onSays={(text) => write(withDescription(doc, kind, x.id, text), `signal ${x.id}: described`)}>
          <Field label={t("workspace.signals.carries")}>
            <Choice group="signals.type" values={SIGNAL_TYPES} value={x.type} words label={t("workspace.signals.carries")} onChange={(type) => write(withSignal(doc, way, x.id, { type: type as "number" | "flag" }), `signal ${x.id}: a ${type}`)} testId={`signal-type-${x.id}`} />
          </Field>
          <Field label={t("workspace.signals.when")}>
            <Choice group="signals.when" values={SIGNAL_WHENS} value={x.when} label={t("workspace.signals.when")} onChange={(when) => write(withSignal(doc, way, x.id, { when: when as (typeof SIGNAL_WHENS)[number] }), `signal ${x.id}: ${when}`)} testId={`signal-when-${x.id}`} />
          </Field>
          {x.type === "number" && (
            <Field label={t("workspace.signals.bounds")}>
              <span className="sg-bounds">
                <Bound value={x.min} label={t("workspace.signals.least")} onChange={(min) => write(withSignal(doc, way, x.id, { min }), `signal ${x.id}: least ${min ?? "none"}`)} testId={`signal-min-${x.id}`} />
                <span>{t("workspace.signals.to")}</span>
                <Bound value={typeof x.max === "number" ? x.max : undefined} label={t("workspace.signals.most")} onChange={(max) => write(withSignal(doc, way, x.id, { max }), `signal ${x.id}: most ${max ?? "none"}`)} testId={`signal-max-${x.id}`} />
                {typeof x.max === "string" && <Chip tone="link">{x.max}</Chip>}
              </span>
            </Field>
          )}
        </EditDecl>
      ))}
      {c.q === "" && <ListFoot L={L} kind={kind} />}
    </div>
  );
}

/** A number a signal may be held to, typed: nothing typed is no bound. */
function Bound({ value, label, onChange, testId }: { value: number | undefined; label: string; onChange(v: number | null): void; testId: string }) {
  const shown = value === undefined ? "" : String(value);
  const [text, setText] = useState(shown);
  const [was, setWas] = useState(shown);
  if (shown !== was) {
    setWas(shown);
    setText(shown);
  }
  const commit = (): void => {
    const trimmed = text.trim();
    if (trimmed === shown) return;
    if (trimmed === "") onChange(null);
    else if (Number.isFinite(Number(trimmed))) onChange(Number(trimmed));
    else setText(shown);
  };
  return <input className="tune-number mono sg-num" inputMode="decimal" value={text} placeholder={t("workspace.signals.none")} aria-label={label} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} data-testid={testId} />;
}

/** A control's letter, typed: one letter the shared scheme does not keep and no other control has. */
function KeyOf({ doc, id, value, onChange }: { doc: Document; id: string; value: string; onChange(key: string): void }) {
  const [text, setText] = useState(value);
  const [was, setWas] = useState(value);
  if (value !== was) {
    setWas(value);
    setText(value);
  }
  const wrong = text.toUpperCase() === value.toUpperCase() ? null : keyProblem(doc, id, text);
  return (
    <>
      <input
        className={`tune-number mono ct-key${wrong ? " is-bad" : ""}`}
        value={text}
        maxLength={1}
        aria-label={t("workspace.controls.key")}
        aria-invalid={wrong !== null}
        onChange={(e) => {
          const next = e.target.value.toUpperCase();
          setText(next);
          if (keyProblem(doc, id, next) === null) onChange(next);
        }}
        onBlur={() => wrong && setText(value)}
        data-testid={`control-key-${id}`}
      />
      {wrong && (
        <span className="ch-refused" role="alert" data-testid={`control-key-wrong-${id}`}>
          {t(`workspace.controls.key_${wrong}`, { key: text })}
        </span>
      )}
    </>
  );
}

const PLAYERS = ["watches", "takes"] as const;
const EACH = ["round", "seat", "side"] as const;

const CHANGES = ["arrive", "leave", "travel", "change"] as const;
const MARKS = ["step", "mistake"] as const;

const GESTURES = ["tap", "long-press", "draw", "drag", "swipe", "slice", "turn", "hold"] as const;

function RoundChapter({ c }: { c: Ctx }) {
  const { doc } = c;
  const at = placed(doc);
  const tempo = doc.round.tempo;
  const was = c.merged.document;
  const write = (next: Document, summary: string): void => {
    if (next !== doc) c.edit("puzzle.json", docText(next), summary);
  };
  const L = useListEdits(doc, c.project.files, c.edit, c.onGoto, c.merged.document);
  const whole = wholeSettings(doc);
  const answers = c.project.composed ? Boolean(c.project.composed.rules.hint || c.project.composed.rules.listMoves) : true;
  const pace = some(c, at.tempo, t("workspace.sec.tempo"), tempo.kind);
  const endings = shown(c, doc.round.ends, (e) => [e.id, e.by, t("workspace.sec.endings")], (e) => at.endings[e.id] ?? []);
  const log = found(c.q, t("workspace.round.log_cap"), t("workspace.sec.endings"));
  const moves = shown(c, doc.moves, (m) => [m.id, m.description, m.gesture, t("workspace.sec.moves")]);
  const events = shown(c, doc.events, (e) => [e.id, e.description, t("workspace.sec.events")]);
  const signals = shown(c, [...doc.signals.in, ...doc.signals.out], (s) => [s.id, s.description, t("workspace.sec.signals")]);
  const teaching = found(c.q, t("workspace.sec.teaching"), t("workspace.round.preview"), t("workspace.round.hint"));
  const reads = (id: string): string[] => [
    ...doc.payouts.filter((p) => p.on.includes(id)).map((p) => t("workspace.reads.payout", { id: p.id })),
    ...doc.multipliers.filter((m) => m.on === id).map((m) => t("workspace.reads.multiplier", { id: m.id })),
    ...(doc.streak && (doc.streak.builds.event === id || doc.streak.breaksOn.includes(id)) ? [t("workspace.reads.streak")] : []),
    ...(doc.moment?.event === id ? [t("workspace.reads.moment")] : []),
  ];
  return (
    <Sections c={c}>
      {pace !== null && (
        <Sec key="tempo" id="tempo" title={t("workspace.sec.tempo")} says={tempo.kind === "ticking" ? t("workspace.round.ticking", { ms: String(tempo.tickMs) }) : t("workspace.round.still")}>
          <div className="ch-line">
            <Choice group="round.tempo.kind" values={["still", "ticking"]} value={tempo.kind} words label={t("workspace.sec.tempo")} onChange={(k) => write(withTempo(doc, k as typeof tempo.kind), `tempo ${k}`)} testId="tempo-kind" />
            <Was now={tempo.kind} merged={was?.round.tempo.kind} name={t("workspace.sec.tempo")} onReset={() => was && write({ ...doc, round: { ...doc.round, tempo: was.round.tempo } }, `tempo ${was.round.tempo.kind}`)} testId="tempo-kind" />
          </div>
          {tempo.kind === "ticking" && (
            <Field label={t("workspace.round.tick")}>
              <Whole value={tempo.tickMs} label={t("workspace.round.tick")} unit={t("workspace.round.ms")} onChange={(ms) => write(withTick(doc, ms), `tick ${ms} ms`)} testId="tick" />
              {was?.round.tempo.kind === "ticking" && <Was now={tempo.tickMs} merged={was.round.tempo.tickMs} name={t("workspace.round.tick")} onReset={() => was.round.tempo.kind === "ticking" && write(withTick(doc, was.round.tempo.tickMs), `tick ${was.round.tempo.tickMs} ms`)} testId="tick" />}
            </Field>
          )}
          <Under c={c} settings={pace} />
        </Sec>
      )}
      {(endings.length > 0 || log) && (
        <Sec key="endings" id="endings" title={t("workspace.sec.endings")} count={doc.round.ends.length} says={t("workspace.sec.endings_says")}>
          {endings.map(({ it: e, under }) => (
            <EditDecl key={e.id} L={L} kind="ending" id={e.id} testId={`ending-${e.id}`}>
              <Field label={t("workspace.round.counts")}>
                <Choice group="round.ends.by" values={["budget", "clock", "stock"]} value={e.by} words label={t("workspace.round.counts")} onChange={(by) => write(withEnding(doc, e.id, by as typeof e.by), `ending ${e.id} by ${by}`)} testId={`ends-${e.id}`} />
                {(() => {
                  const m = was?.round.ends.find((x) => x.id === e.id);
                  return m ? <Was now={e.by} merged={m.by} name={e.id} onReset={() => write(withEnding(doc, e.id, m.by), `ending ${e.id} by ${m.by}`)} testId={`ends-${e.id}`} /> : null;
                })()}
              </Field>
              <Field label={t("workspace.round.reads")}>
                <Reads doc={doc} value={e.setting} options={whole} onChange={(s) => write(withEndingSetting(doc, e.id, s), `ending ${e.id} reads ${s}`)} testId={`reads-${e.id}`} />
              </Field>
              <Under c={c} settings={under} />
            </EditDecl>
          ))}
          {c.q === "" && <ListFoot L={L} kind="ending" disabled={whole.length === 0 ? t("workspace.edit.no_whole") : undefined} />}
          {log && (
            <div className="ch-decl" data-testid="log-cap">
              <Field label={t("workspace.round.log_cap")}>
                <Whole value={doc.round.logLimit} label={t("workspace.round.log_cap")} unit={t("workspace.round.entries")} onChange={(n) => write(withLogLimit(doc, n), `log cap ${n}`)} testId="log-cap" />
                <Was now={doc.round.logLimit} merged={was?.round.logLimit} name={t("workspace.round.log_cap")} onReset={() => was && write(withLogLimit(doc, was.round.logLimit), `log cap ${was.round.logLimit}`)} testId="log-cap" />
              </Field>
              <p className="ch-desc">{t("workspace.round.log_cap_says")}</p>
              {was && was.round.logLimit !== doc.round.logLimit && (
                <p className="ch-desc is-owed" data-testid="log-cap-major">
                  {t("workspace.round.log_cap_major", { was: String(was.round.logLimit) })}
                </p>
              )}
            </div>
          )}
        </Sec>
      )}
      {moves.length > 0 && (
        <Sec key="moves" id="moves" title={t("workspace.sec.moves")} count={doc.moves.length} says={t("workspace.sec.moves_says")}>
          {c.q === "" && (
            <div className="ch-decl" data-testid="verb">
              <Field label={t("workspace.round.verb")}>
                <Choice group="moves.gesture" values={doc.moves.map((m) => m.id)} value={doc.verb} ids glyphOf={(id) => doc.moves.find((m) => m.id === id)?.gesture ?? "tap"} label={t("workspace.round.verb")} onChange={(id) => write(withVerb(doc, id), `verb ${id}`)} testId="verb-is" />
                {/* A verb that only followed its move's new id is not a change to the verb: the move's own row says what it was. */}
                {wasNamed(doc, was, "move", doc.verb) !== was?.verb && <Was now={doc.verb} merged={was?.verb} name={t("workspace.round.verb")} onReset={() => was && write(withVerb(doc, was.verb), `verb ${was.verb}`)} testId="verb" />}
              </Field>
              <p className="ch-desc">{t("workspace.round.verb_says")}</p>
            </div>
          )}
          {moves.map(({ it: m }) => (
            <EditDecl key={m.id} L={L} kind="move" id={m.id} testId={`move-${m.id}`} says={m.description} onSays={(text) => write(withDescription(doc, "move", m.id, text), `move ${m.id}: described`)}>
              <Field label={t("workspace.round.gesture")}>
                <Choice group="moves.gesture" values={GESTURES} value={m.gesture} label={t("workspace.round.gesture")} onChange={(g) => write(withGesture(doc, m.id, g as typeof m.gesture), `move ${m.id} by ${g}`)} testId={`gesture-${m.id}`} />
                {(() => {
                  const w = was?.moves.find((x) => x.id === m.id);
                  return w ? <Was now={m.gesture} merged={w.gesture} name={m.id} onReset={() => write(withGesture(doc, m.id, w.gesture), `move ${m.id} by ${w.gesture}`)} testId={`gesture-${m.id}`} /> : null;
                })()}
              </Field>
              <Field label={t("workspace.round.carries")}>
                <Fields fields={m.fields} types={MOVE_FIELDS} onField={(name, to) => write(withField(doc, "move", m.id, name, to as Parameters<typeof withField>[4]), `move ${m.id}: field ${name}`)} testId={`fields-move-${m.id}`} />
              </Field>
            </EditDecl>
          ))}
          {c.q === "" && <ListFoot L={L} kind="move" />}
        </Sec>
      )}
      {doc.controls.length > 0 ? (
        <Sec key="controls" id="controls" title={t("workspace.sec.controls")} count={doc.controls.length} says={t("workspace.sec.controls_says")}>
          {shown(c, doc.controls, (k) => [k.id, k.move, k.key, t("workspace.sec.controls")]).map(({ it: k }) => (
            <EditDecl key={k.id} L={L} kind="control" id={k.id} testId={`control-${k.id}`} gloss={t(k.move === "none" ? "workspace.controls.switch" : "workspace.controls.makes", { move: k.move })}>
              <Field label={t("workspace.controls.does")}>
                <Pick value={k.move === "none" ? null : k.move} what={t("workspace.kind.move")} label={t("workspace.controls.does")} options={placeless(doc)} none={t("workspace.controls.none")} onChange={(move) => write(withControl(doc, k.id, { move }), `control ${k.id}: ${move ?? "a switch"}`)} testId={`control-move-${k.id}`} />
              </Field>
              <Field label={t("workspace.controls.key")}>
                <KeyOf doc={doc} id={k.id} value={k.key} onChange={(key) => write(withControl(doc, k.id, { key }), `control ${k.id}: key ${key}`)} />
              </Field>
            </EditDecl>
          ))}
          {c.q === "" && <ListFoot L={L} kind="control" disabled={freeKey(doc) !== null ? undefined : t("workspace.controls.no_key")} />}
        </Sec>
      ) : (
        c.q === "" && (
          <Empty key="controls" id="controls" title={t("workspace.sec.controls")} says={t("workspace.sec.controls_says")}>
            <ListFoot L={L} kind="control" />
          </Empty>
        )
      )}
      {events.length > 0 ? (
        <Sec key="events" id="events" title={t("workspace.sec.events")} count={doc.events.length} says={t("workspace.sec.events_says")}>
          {events.map(({ it: e }) => {
            const by = reads(e.id);
            return (
              <EditDecl key={e.id} L={L} kind="event" id={e.id} testId={`event-${e.id}`} says={e.description} onSays={(text) => write(withDescription(doc, "event", e.id, text), `event ${e.id}: described`)}>
                <Field label={t("workspace.round.carries")}>
                  <Fields fields={e.fields} types={EVENT_FIELDS} readBy={(name) => fieldReadBy(doc, e.id, name)} onField={(name, to) => write(withField(doc, "event", e.id, name, to as Parameters<typeof withField>[4]), `event ${e.id}: field ${name}`)} testId={`fields-event-${e.id}`} />
                </Field>
                <Field label={t("workspace.round.on_board")}>
                  <Toggles group="events.changes" values={CHANGES} on={e.changes ?? []} label={t("workspace.round.on_board")} onToggle={(k, on) => write(withChange(doc, e.id, k as (typeof CHANGES)[number], on), `event ${e.id}: ${k} ${on ? "on" : "off"}`)} testId={`changes-${e.id}`} />
                  <Toggles
                    group="events.marks"
                    values={MARKS}
                    on={MARKS.filter((k) => e[k])}
                    label={t("workspace.round.marks")}
                    says={(k) => t(`workspace.round.${k}`)}
                    onToggle={(k, on) => write(withMark(doc, e.id, k as (typeof MARKS)[number], on), `event ${e.id}: ${k} ${on ? "on" : "off"}`)}
                    testId={`marks-${e.id}`}
                  />
                </Field>
                {by.length > 0 && (
                  <Field label={t("workspace.round.read_by")}>
                    {by.map((x) => (
                      <Chip key={x}>{x}</Chip>
                    ))}
                  </Field>
                )}
              </EditDecl>
            );
          })}
          {c.q === "" && <ListFoot L={L} kind="event" />}
        </Sec>
      ) : (
        c.q === "" && (
          <Empty key="events" id="events" title={t("workspace.sec.events")} says={t("workspace.sec.events_says")}>
            <ListFoot L={L} kind="event" />
          </Empty>
        )
      )}
      {(c.q === "" || signals.length > 0) && (
        <Sec key="signals" id="signals" title={t("workspace.sec.signals")} count={doc.signals.in.length + doc.signals.out.length} says={t("workspace.sec.signals_says")}>
          <Signals c={c} way="in" L={L} write={write} />
          <Signals c={c} way="out" L={L} write={write} />
        </Sec>
      )}
      {teaching && (
        <Sec key="teaching" id="teaching" title={t("workspace.sec.teaching")} says={t("workspace.sec.teaching_says")}>
          {(["preview", "hint"] as const).map((k) => (
            <div key={k} className="ch-decl ch-teach" data-testid={`teaching-${k}`} data-changed={was && was.teaching[k] !== doc.teaching[k] ? "1" : undefined}>
              <div className="ch-teach-head">
                <span className="ch-teach-name">{t(`workspace.round.${k}`)}</span>
                {was && was.teaching[k] !== doc.teaching[k] && <Back name={t(`workspace.round.${k}`)} value={t(was.teaching[k] ? "workspace.on" : "workspace.off")} onReset={() => write(withTeaching(doc, { [k]: was.teaching[k] }), `${k} ${was.teaching[k] ? "on" : "off"}`)} testId={`reset-teaching-${k}`} />}
                <Flag on={doc.teaching[k]} label={t(`workspace.round.${k}`)} onChange={(on) => write(withTeaching(doc, { [k]: on }), `${k} ${on ? "on" : "off"}`)} testId={`flag-${k}`} />
              </div>
              <p className="ch-desc">{t(`workspace.round.${k}_says`)}</p>
              {k === "hint" && doc.teaching.hint && !answers && (
                <p className="ch-desc is-owed" data-testid="hint-unanswered">
                  {t("workspace.round.hint_unanswered")}
                </p>
              )}
            </div>
          ))}
        </Sec>
      )}
    </Sections>
  );
}

/** A number a board's shape names: its value now, whichever setting holds it. */
const sized = (doc: Document, amount: string): number | null => {
  const v = doc.settings.find((s) => s.id === amount)?.default;
  return typeof v === "number" ? v : null;
};

/** The board's shape drawn as itself, no puzzle on it: its cells, and the ones a cell touches. */
function Schematic({ doc }: { doc: Document }) {
  const b = doc.board;
  if (b.shape === "rings") {
    const rings = Math.min(6, sized(doc, b.rings) ?? 3);
    const sectors = Math.min(16, sized(doc, b.sectors) ?? 8);
    return (
      <svg className="ch-schematic" viewBox="0 0 100 100" role="img" aria-label={t("workspace.board.schematic")} data-testid="board-schematic">
        {Array.from({ length: rings }, (_, i) => (
          <circle key={i} cx="50" cy="50" r={((i + 1) * 44) / rings} />
        ))}
        {Array.from({ length: sectors }, (_, i) => {
          const a = (i / sectors) * Math.PI * 2;
          return <line key={i} x1={50 + (Math.cos(a) * 44) / rings} y1={50 + (Math.sin(a) * 44) / rings} x2={50 + Math.cos(a) * 44} y2={50 + Math.sin(a) * 44} />;
        })}
      </svg>
    );
  }
  const w = Math.min(12, Math.max(1, sized(doc, b.width) ?? 6));
  const h = Math.min(12, Math.max(1, sized(doc, b.height) ?? 6));
  const cell = 88 / Math.max(w, h);
  const x0 = 50 - (w * cell) / 2;
  const y0 = 50 - (h * cell) / 2;
  const cx = Math.floor((w - 1) / 2);
  const cy = Math.floor((h - 1) / 2);
  const near: [number, number][] = b.touch === 8 ? [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] : [[0, -1], [-1, 0], [1, 0], [0, 1]];
  const box = (x: number, y: number, cls: string, key: string): ReactNode => (x < 0 || y < 0 || x >= w || y >= h ? null : <rect key={key} className={cls} x={x0 + x * cell + cell * 0.14} y={y0 + y * cell + cell * 0.14} width={cell * 0.72} height={cell * 0.72} rx={cell * 0.1} />);
  return (
    <svg className="ch-schematic" viewBox="0 0 100 100" role="img" aria-label={t("workspace.board.schematic")} data-testid="board-schematic" data-cells={`${w}x${h}`}>
      <rect x={x0} y={y0} width={w * cell} height={h * cell} rx="2.5" className={b.rim ? "is-rim" : ""} />
      {Array.from({ length: w - 1 }, (_, i) => (
        <line key={`v${i}`} x1={x0 + (i + 1) * cell} x2={x0 + (i + 1) * cell} y1={y0} y2={y0 + h * cell} />
      ))}
      {Array.from({ length: h - 1 }, (_, i) => (
        <line key={`h${i}`} y1={y0 + (i + 1) * cell} y2={y0 + (i + 1) * cell} x1={x0} x2={x0 + w * cell} />
      ))}
      {box(cx, cy, "is-at", "at")}
      {near.map(([dx, dy]) => box(cx + dx, cy + dy, "is-near", `${dx},${dy}`))}
    </svg>
  );
}

function BoardChapter({ c }: { c: Ctx }) {
  const { doc } = c;
  const at = placed(doc);
  const b = doc.board;
  const was = c.merged.document;
  const wasGrid = was?.board.shape === "grid" ? was.board : null;
  const write = (next: Document, summary: string): void => {
    if (next !== doc) c.edit("puzzle.json", docText(next), summary);
  };
  const L = useListEdits(doc, c.project.files, c.edit, c.onGoto, c.merged.document);
  const shape = some(c, at.shape, t("workspace.sec.shape"), b.shape);
  const terrain = shown(c, doc.terrain, (x) => [x.id, ...(x.states ?? []), t("workspace.sec.terrain")]);
  const pieces = shown(c, doc.pieces, (p) => [p.id, p.family, p.of, t("workspace.sec.pieces")], (p) => at.pieces[p.id] ?? []);
  return (
    <Sections c={c}>
      {shape !== null && (
        <Sec
          key="shape"
          id="shape"
          title={t("workspace.sec.shape")}
          says={b.shape === "grid" ? t("workspace.board.grid_says", { width: String(sized(doc, b.width) ?? b.width), height: String(sized(doc, b.height) ?? b.height), touch: String(b.touch) }) : t("workspace.board.rings_says", { rings: String(sized(doc, b.rings) ?? b.rings), sectors: String(sized(doc, b.sectors) ?? b.sectors) })}
        >
          <div className="ch-shape">
            <Schematic doc={doc} />
            <div className="ch-shape-rows">
              <Field label={t("workspace.sec.shape")}>
                <Choice group="board.shape" values={["grid", "rings"]} value={b.shape} words label={t("workspace.sec.shape")} onChange={(x) => write(withShape(doc, x as typeof b.shape), `board ${x}`)} testId="board-shape" />
                <Was now={b.shape} merged={was?.board.shape} name={t("workspace.sec.shape")} onReset={() => was && write({ ...doc, board: was.board }, `board ${was.board.shape}`)} testId="board-shape" />
              </Field>
              {b.shape === "grid" ? (
                <>
                  <Field label={t("workspace.board.width")}>
                    <Chip tone="link">{b.width}</Chip>
                  </Field>
                  <Field label={t("workspace.board.height")}>
                    <Chip tone="link">{b.height}</Chip>
                  </Field>
                  <Field label={t("workspace.board.touch")}>
                    <Choice group="board.touch" values={["4", "8"]} value={String(b.touch)} words label={t("workspace.board.touch")} onChange={(n) => write(withGrid(doc, { touch: n === "8" ? 8 : 4 }), `touch ${n}`)} testId="board-touch" />
                    <Was now={b.touch} merged={wasGrid?.touch} name={t("workspace.board.touch")} onReset={() => wasGrid && write(withGrid(doc, { touch: wasGrid.touch }), `touch ${wasGrid.touch}`)} testId="board-touch" />
                  </Field>
                  <Field label={t("workspace.board.rim")}>
                    <Flag on={b.rim} label={t("workspace.board.rim")} onChange={(rim) => write(withGrid(doc, { rim }), `rim ${rim ? "on" : "off"}`)} testId="board-rim" />
                    {wasGrid && wasGrid.rim !== b.rim && <Back name={t("workspace.board.rim")} value={t(wasGrid.rim ? "workspace.on" : "workspace.off")} onReset={() => write(withGrid(doc, { rim: wasGrid.rim }), `rim ${wasGrid.rim ? "on" : "off"}`)} testId="reset-board-rim" />}
                  </Field>
                </>
              ) : (
                <>
                  <Field label={t("workspace.board.rings")}>
                    <Chip tone="link">{b.rings}</Chip>
                  </Field>
                  <Field label={t("workspace.board.sectors")}>
                    <Chip tone="link">{b.sectors}</Chip>
                  </Field>
                </>
              )}
            </div>
          </div>
          {was && was.board.shape !== b.shape && (
            <p className="ch-desc is-owed" data-testid="board-shape-owed">
              {t("workspace.board.shape_owed")}
            </p>
          )}
          <Under c={c} settings={shape} />
        </Sec>
      )}
      {terrain.length > 0 ? (
        <Sec key="terrain" id="terrain" title={t("workspace.sec.terrain")} count={doc.terrain.length} says={t("workspace.sec.terrain_says")}>
          {terrain.map(({ it: x }) => (
            <EditDecl key={x.id} L={L} kind="terrain" id={x.id} testId={`terrain-${x.id}`}>
              <Field label={t("workspace.board.states")}>
                <States states={x.states ?? []} onChange={(next, summary) => write(withStates(doc, "terrain", x.id, next), `terrain ${x.id}: ${summary}`)} testId={`states-terrain-${x.id}`} />
              </Field>
            </EditDecl>
          ))}
          {c.q === "" && <ListFoot L={L} kind="terrain" />}
        </Sec>
      ) : (
        c.q === "" && (
          <Empty key="terrain" id="terrain" title={t("workspace.sec.terrain")} says={t("workspace.sec.terrain_says")}>
            <ListFoot L={L} kind="terrain" />
          </Empty>
        )
      )}
      {doc.zones.length > 0 ? (
        <Sec key="zones" id="zones" title={t("workspace.sec.zones")} count={doc.zones.length} says={t("workspace.sec.zones_says")}>
          {shown(c, doc.zones, (z) => [z.id, z.player, t("workspace.sec.zones")]).map(({ it: z }) => {
            const each = z.each ?? "round";
            const holds = typeof z.holds === "number" ? z.holds : null;
            return (
              <EditDecl key={z.id} L={L} kind="zone" id={z.id} testId={`zone-${z.id}`}>
                <Field label={t("workspace.zones.holds")}>
                  {holds === null ? (
                    <Chip tone="link">{z.holds}</Chip>
                  ) : (
                    <>
                      <Whole value={holds} label={t("workspace.zones.holds")} onChange={(n) => write(withZone(doc, z.id, { holds: n }), `zone ${z.id}: holds ${n}`)} testId={`zone-holds-${z.id}`} />
                      <span className="zn-spots" aria-hidden="true">
                        {Array.from({ length: Math.min(holds, 6) }, (_, i) => (
                          <i key={i} />
                        ))}
                        {holds > 6 && <small>{t("workspace.zones.more", { n: String(holds - 6) })}</small>}
                      </span>
                    </>
                  )}
                </Field>
                <Field label={t("workspace.zones.player")}>
                  <Choice group="zones.player" values={PLAYERS} value={z.player} words label={t("workspace.zones.player")} onChange={(player) => write(withZone(doc, z.id, { player: player as (typeof PLAYERS)[number] }), `zone ${z.id}: a player ${player}`)} testId={`zone-player-${z.id}`} />
                </Field>
                <Field label={t("workspace.zones.each")}>
                  <Choice group="zones.each" values={EACH} value={each} words label={t("workspace.zones.each")} onChange={(v) => write(withZone(doc, z.id, { each: v as (typeof EACH)[number] }), `zone ${z.id}: one a ${v}`)} testId={`zone-each-${z.id}`} />
                </Field>
                <Field label={t("workspace.zones.seen_by")}>
                  <Choice group="zones.seenBy" values={seenByOf(each)} value={z.seenBy ?? "everyone"} label={t("workspace.zones.seen_by")} onChange={(v) => write(withZone(doc, z.id, { seenBy: v as ReturnType<typeof seenByOf>[number] }), `zone ${z.id}: seen by ${v}`)} testId={`zone-seen-${z.id}`} />
                </Field>
                <p className="ch-reads">{t("workspace.zones.says", { holds: String(z.holds), player: t(`workspace.zones.player_${z.player}`), each: t(`workspace.zones.each_${each}`), seen: t(`workspace.zones.seen_${z.seenBy ?? "everyone"}`) })}</p>
              </EditDecl>
            );
          })}
          {c.q === "" && <ListFoot L={L} kind="zone" />}
        </Sec>
      ) : (
        c.q === "" && (
          <Empty key="zones" id="zones" title={t("workspace.sec.zones")} says={t("workspace.sec.zones_says")}>
            <ListFoot L={L} kind="zone" />
          </Empty>
        )
      )}
      {pieces.length > 0 ? (
        <Sec key="pieces" id="pieces" title={t("workspace.sec.pieces")} count={doc.pieces.length} says={t("workspace.sec.pieces_says")}>
          {pieces.map(({ it: p, under }) => (
            <EditDecl key={p.id} L={L} kind="piece" id={p.id} testId={`piece-${p.id}`} gloss={[p.family && t("workspace.board.family", { family: p.family }), p.of && t("workspace.board.of", { of: p.of })].filter(Boolean).join(", ") || undefined}>
              <Field label={t("workspace.board.states")}>
                {/* States a setting counts are that setting's row, under the piece. */}
                {p.states !== undefined && !Array.isArray(p.states) ? <Amount value={p.states.count} /> : <States states={p.states ?? []} onChange={(next, summary) => write(withStates(doc, "piece", p.id, next), `piece ${p.id}: ${summary}`)} testId={`states-piece-${p.id}`} />}
              </Field>
              <Under c={c} settings={under} />
            </EditDecl>
          ))}
          {c.q === "" && <ListFoot L={L} kind="piece" />}
        </Sec>
      ) : (
        c.q === "" && (
          <Empty key="pieces" id="pieces" title={t("workspace.sec.pieces")} says={t("workspace.sec.pieces_says")}>
            <ListFoot L={L} kind="piece" />
          </Empty>
        )
      )}
    </Sections>
  );
}

const WHENS = ["start", "refill", "task", "tick", "every"] as const;

function DealChapter({ c }: { c: Ctx }) {
  const { doc } = c;
  const at = placed(doc);
  const L = useListEdits(doc, c.project.files, c.edit, c.onGoto, c.merged.document);
  const whole = wholeSettings(doc);
  const write = (next: Document, summary: string): void => {
    if (next !== doc) c.edit("puzzle.json", docText(next), summary);
  };
  const draws = shown(c, doc.deal.draws, (d) => [d.id, d.description, d.gives, d.by, t("workspace.sec.draws")], (d) => at.draws[d.id] ?? []);
  const checks = shown(c, doc.deal.checks, (k) => [k.id, k.description, t("workspace.sec.checks")]);
  const rest = some(c, at.deal, t("workspace.sec.deal_rest"));
  const ids = new Set(doc.settings.map((s) => s.id));
  return (
    <Sections c={c}>
      {draws.length > 0 ? (
        <Sec key="draws" id="draws" title={t("workspace.sec.draws")} count={doc.deal.draws.length} says={t("workspace.sec.draws_says")}>
          {draws.map(({ it: d, under }) => {
            const when = typeof d.when === "string" ? d.when : "every";
            const other = d.reads.filter((r) => !ids.has(r));
            return (
              <EditDecl key={d.id} L={L} kind="draw" id={d.id} testId={`draw-${d.id}`} says={d.description} onSays={(text) => write(withDescription(doc, "draw", d.id, text), `draw ${d.id}: described`)}>
                <Field label={t("workspace.deal.gives")}>
                  <Choice group="deal.draws.gives" values={["kind", "piece", "place", "map", "number"]} value={d.gives} label={t("workspace.deal.gives")} onChange={(gives) => write(withDraw(doc, d.id, { gives: gives as typeof d.gives }), `draw ${d.id} gives ${gives}`)} testId={`gives-${d.id}`} />
                </Field>
                <Field label={t("workspace.deal.by")}>
                  <Choice group="deal.draws.by" values={["even", "weighted", "bag", "pick"]} value={d.by} label={t("workspace.deal.by")} onChange={(by) => write(withDraw(doc, d.id, { by: by as typeof d.by }), `draw ${d.id} by ${by}`)} testId={`by-${d.id}`} />
                </Field>
                <Field label={t("workspace.deal.when")}>
                  {/* Drawn every so often, a draw reads a whole setting: with none, that choice takes no press. */}
                  <Choice group="deal.draws.when" values={whole.length > 0 || when === "every" ? WHENS : WHENS.filter((w) => w !== "every")} value={when} label={t("workspace.deal.when")} onChange={(w) => write(withDraw(doc, d.id, { when: w as (typeof WHENS)[number] }), `draw ${d.id} at ${w}`)} testId={`when-${d.id}`} />
                  {typeof d.when !== "string" && <Reads doc={doc} value={d.when.every} options={whole} onChange={(every) => write(withDraw(doc, d.id, { every }), `draw ${d.id} every ${every}`)} testId={`every-${d.id}`} />}
                </Field>
                <p className="ch-reads">{t("workspace.deal.draw_says", { gives: t(`workspace.deal.gives.${d.gives}`), by: t(`workspace.deal.by.${d.by}`), when: typeof d.when === "string" ? t(`workspace.deal.when.${d.when}`) : t("workspace.deal.when.every", { setting: d.when.every }) })}</p>
                {other.length > 0 && (
                  <Field label={t("workspace.deal.reads")}>
                    {other.map((r) => (
                      <Chip key={r}>
                        <span className="mono">{r}</span>
                      </Chip>
                    ))}
                  </Field>
                )}
                <Under c={c} settings={under} />
              </EditDecl>
            );
          })}
          {c.q === "" && <ListFoot L={L} kind="draw" />}
        </Sec>
      ) : (
        c.q === "" && (
          <Empty key="draws" id="draws" title={t("workspace.sec.draws")} says={t("workspace.sec.draws_says")}>
            <ListFoot L={L} kind="draw" />
          </Empty>
        )
      )}
      {checks.length > 0 ? (
        <Sec key="checks" id="checks" title={t("workspace.sec.checks")} count={doc.deal.checks.length} says={t("workspace.sec.checks_says")}>
          {checks.map(({ it: k }) => (
            <EditDecl key={k.id} L={L} kind="check" id={k.id} testId={`check-${k.id}`} says={k.description} onSays={(text) => write(withDescription(doc, "check", k.id, text), `check ${k.id}: described`)}>
              <Field label={t("workspace.deal.holds")}>
                <Many what={t("workspace.kind.draw")} label={t("workspace.deal.holds")} options={doc.deal.draws.map((d) => d.id)} on={k.draws} onToggle={(d, on) => write(withCovered(doc, k.id, d, on), `check ${k.id}: ${d} ${on ? "covered" : "not covered"}`)} testId={`covers-${k.id}`} />
              </Field>
              <Field label={t("workspace.deal.settled")}>
                <Flag on={k.needs === "settled"} label={t("workspace.deal.settled")} onChange={(settled) => write(withCheck(doc, k.id, { settled }), `check ${k.id}: ${settled ? "settled" : "a move"}`)} testId={`settled-${k.id}`} />
              </Field>
              <Field label={t("workspace.deal.tries")}>
                <Whole value={k.tries} label={t("workspace.deal.tries")} onChange={(tries) => write(withCheck(doc, k.id, { tries }), `check ${k.id}: ${tries} tries`)} testId={`tries-${k.id}`} />
              </Field>
              <Field label={t("workspace.deal.fallback")}>
                <Line value={k.fallback} label={t("workspace.deal.fallback")} placeholder={t("workspace.deal.fallback_none")} onChange={(fallback) => write(withCheck(doc, k.id, { fallback }), `check ${k.id}: fallback`)} testId={`fallback-${k.id}`} />
              </Field>
              <Field label={t("workspace.deal.during")}>
                <Pick value={k.during ?? null} what={t("workspace.kind.event")} label={t("workspace.deal.during")} options={doc.events.map((e) => e.id)} none={t("workspace.deal.during_none")} onChange={(during) => write(withCheck(doc, k.id, { during }), `check ${k.id}: again on ${during ?? "nothing"}`)} testId={`during-${k.id}`} />
              </Field>
              <p className="ch-reads">{k.fallback === "" ? t("workspace.deal.check_says_bare", { tries: String(k.tries) }) : t(k.needs ? "workspace.deal.check_says_settled" : "workspace.deal.check_says", { tries: String(k.tries), fallback: k.fallback })}</p>
            </EditDecl>
          ))}
          {c.q === "" && <ListFoot L={L} kind="check" />}
        </Sec>
      ) : (
        c.q === "" && (
          <Empty key="checks" id="checks" title={t("workspace.sec.checks")} says={t("workspace.sec.checks_says")}>
            <ListFoot L={L} kind="check" />
          </Empty>
        )
      )}
      <Bounds key="bounds" c={c} write={write} />
      <Relations key="relations" c={c} write={write} />
      {rest !== null && rest.length > 0 && (
        <Sec key="rest" id="deal-rest" title={t("workspace.sec.deal_rest")} count={at.deal.length} says={t("workspace.sec.deal_rest_says")}>
          <Under c={c} settings={rest} />
        </Sec>
      )}
    </Sections>
  );
}

function ScoringChapter({ c }: { c: Ctx }) {
  const { doc } = c;
  const at = placed(doc);
  const L = useListEdits(doc, c.project.files, c.edit, c.onGoto, c.merged.document);
  const write = (next: Document, summary: string): void => {
    if (next !== doc) c.edit("puzzle.json", docText(next), summary);
  };
  const events = doc.events.map((e) => e.id);
  const pays = paying(doc);
  // The streak stays while a multiplier scales by it: its cross, pressed, says which.
  const [pressed, setPressed] = useState(false);
  const scaledByStreak = streakReadBy(doc);
  const held = pressed && scaledByStreak.length > 0;
  const payouts = shown(c, doc.payouts, (p) => [p.id, p.description, t("workspace.payouts")], (p) => at.payouts[p.id] ?? []);
  const multipliers = shown(c, doc.multipliers, (m) => [m.id, m.description, t("workspace.multipliers")], (m) => at.multipliers[m.id] ?? []);
  const streak = doc.streak ? some(c, at.streak, t("workspace.streak"), t("workspace.streak_grace")) : null;
  const tasks = shown(c, doc.tasks, (k) => [k.id, k.description, t("workspace.sec.tasks")], (k) => at.tasks[k.id] ?? []);
  const moment = doc.moment ? some(c, at.moment, t("workspace.sec.moment"), doc.moment.event) : null;
  const gauges = shown(c, doc.gauges, (g) => [g.id, g.description, t("workspace.sec.gauges")], (g) => at.gauges[g.id] ?? []);
  const stats = shown(c, doc.stats, (s) => [s.id, s.description, t("workspace.sec.stats")]);
  const rest = some(c, at.scoring, t("workspace.group.scoring"));
  return (
    <Sections c={c}>
      {payouts.length > 0 ? (
        <Sec key="payouts" id="payouts" title={t("workspace.payouts")} count={doc.payouts.length} says={t("workspace.payouts_says")}>
          {payouts.map(({ it: p, under }) => (
            <EditDecl key={p.id} L={L} kind="payout" id={p.id} testId={`payout-${p.id}`} says={p.description} onSays={(text) => write(withDescription(doc, "payout", p.id, text), `payout ${p.id}: described`)}>
              <Field label={t("workspace.scoring.pays_on")}>
                <Many
                  what={t("workspace.kind.event")}
                  label={t("workspace.scoring.pays_on")}
                  options={pays}
                  on={p.on}
                  refuse={(e, on) => (on ? null : p.on.length === 1 ? t("workspace.scoring.pays_one", { id: p.id }) : doc.multipliers.some((m) => eventsIn(m.on).events.includes(e) && m.scales.includes(p.id)) ? t("workspace.scoring.pays_scaled", { event: e }) : null)}
                  onToggle={(e, on) => write(withPaidOn(doc, p.id, e, on), `payout ${p.id}: ${on ? "on" : "not on"} ${e}`)}
                  testId={`pays-${p.id}`}
                />
              </Field>
              <Field label={t("workspace.scoring.growth")}>
                <Choice group="payouts.growth" values={GROWTHS} value={p.growth} label={t("workspace.growth")} onChange={(g) => write(withPayout(doc, p.id, { growth: g as (typeof GROWTHS)[number] }), `payout ${p.id} grows ${g}`)} testId={`growth-${p.id}`} />
              </Field>
              <Field label={t("workspace.scoring.counts")}>
                <Pick value={p.counts ?? null} what={t("workspace.kind.field")} label={t("workspace.scoring.counts")} options={countable(doc, p)} {...(p.growth === "flat" ? { none: t("workspace.scoring.counts_none") } : {})} onChange={(f) => write(withCounts(doc, p.id, f), `payout ${p.id}: counts ${f ?? "nothing"}`)} testId={`counts-${p.id}`} />
              </Field>
              {/* A cap a setting holds is tuned in that setting's own row, under the payout. */}
              {typeof p.cap !== "string" && (
                <Field label={t("workspace.cap")}>
                  <AmountField value={p.cap} label={t("workspace.cap")} onChange={(cap) => write(withPayout(doc, p.id, { cap }), `payout ${p.id} cap ${cap ?? "none"}`)} testId={`cap-${p.id}`} />
                </Field>
              )}
              <Under c={c} settings={under} />
            </EditDecl>
          ))}
          {c.q === "" && <ListFoot L={L} kind="payout" disabled={pays.length === 0 ? t("workspace.edit.no_points") : undefined} />}
        </Sec>
      ) : (
        c.q === "" && (
          <Empty key="payouts" id="payouts" title={t("workspace.payouts")} says={t("workspace.none.scoring")}>
            <ListFoot L={L} kind="payout" disabled={pays.length === 0 ? t("workspace.edit.no_points") : undefined} />
          </Empty>
        )
      )}
      {multipliers.length > 0 ? (
        <Sec key="multipliers" id="multipliers" title={t("workspace.multipliers")} count={doc.multipliers.length} says={t("workspace.multipliers_says")}>
          {multipliers.map(({ it: m, under }) => {
            return (
              <EditDecl key={m.id} L={L} kind="multiplier" id={m.id} testId={`multiplier-${m.id}`} says={m.description} onSays={(text) => write(withDescription(doc, "multiplier", m.id, text), `multiplier ${m.id}: described`)}>
                <Field label={t("workspace.scoring.scales")}>
                  <Many
                    what={t("workspace.kind.payout")}
                    label={t("workspace.scoring.scales")}
                    options={doc.payouts.map((p) => p.id)}
                    on={m.scales}
                    refuse={(_p, on) => (!on && m.scales.length === 1 ? t("workspace.scoring.scales_one", { id: m.id }) : null)}
                    onToggle={(p, on) => write(withScaled(doc, m.id, p, on), `multiplier ${m.id}: ${on ? "scales" : "does not scale"} ${p}`)}
                    testId={`scales-${m.id}`}
                  />
                </Field>
                <Field label={t("workspace.scoring.read_on")}>
                  <Named text={m.on} events={events} label={t("workspace.scoring.read_on")} onToggle={(e, on) => write(withMultiplierOn(doc, m.id, e, on), `multiplier ${m.id}: ${on ? "on" : "not on"} ${e}`)} testId={`on-${m.id}`} />
                </Field>
                <ScalesBy doc={doc} m={m} write={write} />
                <Under c={c} settings={under} />
              </EditDecl>
            );
          })}
          {c.q === "" && <ListFoot L={L} kind="multiplier" disabled={doc.payouts.length === 0 || wholeSettings(doc).length === 0 ? t("workspace.edit.no_scaled") : undefined} />}
        </Sec>
      ) : (
        c.q === "" && (
          <Empty key="multipliers" id="multipliers" title={t("workspace.multipliers")} says={t("workspace.multipliers_says")}>
            <ListFoot L={L} kind="multiplier" disabled={doc.payouts.length === 0 || wholeSettings(doc).length === 0 ? t("workspace.edit.no_scaled") : undefined} />
          </Empty>
        )
      )}
      {doc.streak ? (
        streak !== null && (
          <Sec key="streak" id="streak" title={t("workspace.streak")} tool={
              <Remove
                what={t("workspace.scoring.the_streak")}
                refused={held}
                onPress={() => {
                  setPressed(scaledByStreak.length > 0);
                  if (scaledByStreak.length === 0) write(streakRemoved(doc), "streak removed");
                }}
                testId="remove-streak"
              />
            } says={doc.streak.breaksOn.length > 0 ? t("workspace.streak_says", { builds: doc.streak.builds.event, breaks: doc.streak.breaksOn.join(", ") }) : t("workspace.streak_says_unbroken", { builds: doc.streak.builds.event })}>
            {held && (
              <div className="ch-held" role="alert" data-testid="held-streak">
                <p className="ch-refused">{t("workspace.scoring.streak_stays")}</p>
                <Links refs={scaledByStreak.map((name) => ({ file: "puzzle.json", what: t("workspace.kind.multiplier"), name, place: { chapter: "scoring" } }))} onGoto={c.onGoto} tone="bad" testId="held-links-streak" />
              </div>
            )}
            <div className="ch-decl" data-testid="streak">
              <Field label={t("workspace.scoring.builds")}>
                <Named text={doc.streak.builds.event} events={events} label={t("workspace.scoring.builds")} onToggle={(e, on) => write(withStreakOf(doc, { builds: { event: e, on } }), `streak ${on ? "builds" : "does not build"} on ${e}`)} testId="streak-builds" />
              </Field>
              <Field label={t("workspace.scoring.breaks")}>
                <Many what={t("workspace.kind.event")} label={t("workspace.scoring.breaks")} options={events} on={doc.streak.breaksOn} onToggle={(e, on) => write(withStreakOf(doc, { breaks: { event: e, on } }), `streak ${on ? "breaks" : "does not break"} on ${e}`)} testId="streak-breaks" />
              </Field>
              <Field label={t("workspace.scoring.counts")}>
                <Choice group="streak.counts" values={["moves", "events"]} value={doc.streak.counts ?? "moves"} words label={t("workspace.scoring.counts")} onChange={(counts) => write(withStreakOf(doc, { counts: counts as "moves" | "events" }), `streak counts ${counts}`)} testId="streak-counts" />
              </Field>
              {/* A streak that counts events has no misses, and so no grace. */}
              {doc.streak.counts !== "events" && (
                <>
                  <Field label={t("workspace.streak_grace")}>
                    <NumberOrSetting doc={doc} value={doc.streak.grace} label={t("workspace.streak_grace")} least={0} onChange={(grace) => write(withGrace(doc, grace), `streak grace ${grace}`)} testId="streak-grace" />
                  </Field>
                  <p className="ch-desc">{t("workspace.streak_grace_says")}</p>
                </>
              )}
              <Under c={c} settings={streak} />
            </div>
          </Sec>
        )
      ) : (
        c.q === "" && (
          <Empty key="streak" id="streak" title={t("workspace.streak")} says={t("workspace.sec.streak_says")}>
            <AddOne what={t("workspace.streak")} missing={doc.events.length === 0 ? t("workspace.scoring.streak_no_event") : null} onAdd={() => write(streakAdded(doc) ?? doc, "streak added")} testId="streak" />
          </Empty>
        )
      )}
      {tasks.length > 0 ? (
        <Sec key="tasks" id="tasks" title={t("workspace.sec.tasks")} count={doc.tasks.length} says={t("workspace.sec.tasks_says")}>
          {tasks.map(({ it: k, under }) => (
            <EditDecl key={k.id} L={L} kind="task" id={k.id} testId={`task-${k.id}`} says={k.description} onSays={(text) => write(withDescription(doc, "task", k.id, text), `task ${k.id}: described`)}>
              <Field label={t("workspace.scoring.open")}>
                <Whole value={k.open} label={t("workspace.scoring.open")} unit={t("workspace.scoring.at_once")} onChange={(open) => write(withTask(doc, k.id, { open }), `task ${k.id}: ${open} open`)} testId={`open-${k.id}`} />
              </Field>
              <TaskEnding doc={doc} k={k} write={write} />
              <Field label={t("workspace.scoring.grades")}>
                <States states={k.grades} first={t("workspace.scoring.best_first")} onChange={(grades, summary) => write(withTask(doc, k.id, { grades }), `task ${k.id}: ${summary}`)} testId={`grades-${k.id}`} />
                {k.graded !== "none" && <span className="ch-dim">{t(`workspace.scoring.steps.${k.graded}`, { n: String(Math.max(0, k.grades.length - (k.graded === "par" ? 2 : 1))) })}</span>}
              </Field>
              <Under c={c} settings={under} />
            </EditDecl>
          ))}
          {c.q === "" && <ListFoot L={L} kind="task" />}
        </Sec>
      ) : (
        c.q === "" && (
          <Empty key="tasks" id="tasks" title={t("workspace.sec.tasks")} says={t("workspace.sec.tasks_says")}>
            <ListFoot L={L} kind="task" />
          </Empty>
        )
      )}
      {doc.moment ? (
        moment !== null && (
          <Sec key="moment" id="moment" title={t("workspace.sec.moment")} tool={<Remove what={t("workspace.scoring.the_moment")} onPress={() => write(momentRemoved(doc), "moment removed")} testId="remove-moment" />} says={t("workspace.sec.moment_says")}>
            <div className="ch-decl" data-testid="moment">
              <Field label={t("workspace.scoring.moment_event")}>
                <Pick value={doc.moment.event} what={t("workspace.kind.event")} label={t("workspace.scoring.moment_event")} options={sizable(doc)} hint={(e) => sizes(doc, e).join(", ")} onChange={(e) => e !== null && write(withMoment(doc, { event: e }), `moment on ${e}`)} testId="moment-event" />
              </Field>
              <Field label={t("workspace.scoring.when")}>
                <Condition doc={doc} event={doc.moment.event} when={doc.moment.when} first={doc.moment.size} onChange={(when) => write(withMoment(doc, { when }), when === null ? "moment: no condition" : `moment when ${when}`)} />
              </Field>
              <Field label={t("workspace.scoring.moment_size")}>
                <Pick value={doc.moment.size} what={t("workspace.kind.field")} label={t("workspace.scoring.moment_size")} options={sizes(doc, doc.moment.event)} onChange={(f) => f !== null && write(withMoment(doc, { size: f }), `moment sized by ${f}`)} testId="moment-size" />
                <span className="ch-dim">{t("workspace.scoring.moment_size_says")}</span>
              </Field>
              <Field label={t("workspace.scoring.most")}>
                <NumberOrSetting doc={doc} value={doc.moment.most} label={t("workspace.scoring.most")} least={1} onChange={(most) => write(withMoment(doc, { most }), `moment most ${most}`)} testId="moment-most" />
              </Field>
              <Under c={c} settings={moment} />
            </div>
          </Sec>
        )
      ) : (
        c.q === "" && (
          <Empty key="moment" id="moment" title={t("workspace.sec.moment")} says={t("workspace.sec.moment_says")}>
            <AddOne what={t("workspace.scoring.moment")} missing={sizable(doc).length === 0 ? t("workspace.scoring.moment_no_size") : null} onAdd={() => write(momentAdded(doc) ?? doc, "moment added")} testId="moment" />
          </Empty>
        )
      )}
      {gauges.length > 0 ? (
        <Sec key="gauges" id="gauges" title={t("workspace.sec.gauges")} count={doc.gauges.length} says={t("workspace.sec.gauges_says")}>
          {gauges.map(({ it: g, under }) => (
            <EditDecl key={g.id} L={L} kind="gauge" id={g.id} testId={`gauge-${g.id}`} says={g.description} onSays={(text) => write(withDescription(doc, "gauge", g.id, text), `gauge ${g.id}: described`)}>
              {(["most", "danger"] as const).map((key) => (
                <Field key={key} label={t(`workspace.scoring.${key}`)}>
                  {/* An amount a setting holds is tuned in that setting's own row, under the gauge. */}
                  {typeof g[key] === "string" ? <Amount value={g[key]} /> : <AmountField value={g[key]} label={t(`workspace.scoring.${key}`)} onChange={(v) => write(withGauge(doc, g.id, key, v), `gauge ${g.id}: ${key} ${v ?? "none"}`)} testId={`${key}-${g.id}`} />}
                </Field>
              ))}
              <Under c={c} settings={under} />
            </EditDecl>
          ))}
          {c.q === "" && <ListFoot L={L} kind="gauge" />}
        </Sec>
      ) : (
        c.q === "" && (
          <Empty key="gauges" id="gauges" title={t("workspace.sec.gauges")} says={t("workspace.sec.gauges_says")}>
            <ListFoot L={L} kind="gauge" />
          </Empty>
        )
      )}
      {stats.length > 0 ? (
        <Sec key="stats" id="stats" title={t("workspace.sec.stats")} count={doc.stats.length} says={t("workspace.sec.stats_says")}>
          {stats.map(({ it: s }) => (
            <EditDecl key={s.id} L={L} kind="stat" id={s.id} testId={`stat-${s.id}`} says={s.description} onSays={(text) => write(withDescription(doc, "stat", s.id, text), `stat ${s.id}: described`)} />
          ))}
          {c.q === "" && <ListFoot L={L} kind="stat" />}
        </Sec>
      ) : (
        c.q === "" && (
          <Empty key="stats" id="stats" title={t("workspace.sec.stats")} says={t("workspace.sec.stats_says")}>
            <ListFoot L={L} kind="stat" />
          </Empty>
        )
      )}
      {rest !== null && rest.length > 0 && (
        <Sec key="rest" id="scoring-rest" title={t("workspace.group.scoring")} count={at.scoring.length} says={t("workspace.sec.scoring_rest_says")}>
          <Under c={c} settings={rest} />
        </Sec>
      )}
    </Sections>
  );
}

/** How many of each thing a layer brings, in the order the document lists them. */
// The document names each list in the plural: one of a thing drops the s.
const counted = (n: number, list: string): string => t("workspace.judgement.brings", { n: String(n), list: n === 1 ? list.replace(/s$/, "") : list });
const brings = (of: Readonly<Record<string, readonly string[]>>): string[] => Object.entries(of).flatMap(([list, ids]) => (ids.length > 0 ? [counted(ids.length, list)] : []));

const LayerMark = () => (
  <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4" />
  </svg>
);

/** What a layer is and where it is taught: its rule, typed in place, what it brings, its part in Code, and the stages as a choice. */
function LayerBody({ c, layer, write }: { c: Ctx; layer: Document["layers"][number]; write(next: Document, summary: string): void }) {
  const { doc } = c;
  const at = taughtAt(doc, layer.id);
  const part = doc.layers.length > 1 || (c.project.files["parts.ts"] ?? "").includes(`"${layer.id}"`);
  return (
    <div className="ch-layer" data-testid={`layer-${layer.id}`}>
      {doc.layers.length > 1 && (
        <div className="ch-decl-head">
          <span className="ch-id mono">{layer.id}</span>
          {part && (
            <button type="button" className="ch-chip ch-link is-link" onClick={() => c.onGoto({ chapter: "code", file: "parts.ts", define: layer.id })} title={t("workspace.judgement.part_open")} data-testid={`layer-part-${layer.id}`}>
              <span className="ch-link-what">parts.ts</span>
              {layer.id}
            </button>
          )}
        </div>
      )}
      <Line wraps value={layer.rule} label={t("workspace.judgement.rule", { id: layer.id })} placeholder={t("workspace.judgement.rule_none")} onChange={(rule) => write(withRule(doc, layer.id, rule), `layer ${layer.id}: rule worded`)} testId={`rule-${layer.id}`} />
      <p className="ch-brings">
        {brings(layer.brings).map((x) => (
          <span key={x}>{x}</span>
        ))}
      </p>
      {doc.ladder.length > 1 && (
        <Field label={t("workspace.judgement.taught_at")}>
          <span className="ch-choice is-wraps" role="radiogroup" aria-label={t("workspace.judgement.taught_at")} data-testid={`taught-${layer.id}`} data-value={at ?? ""}>
            {doc.ladder.map((s) => (
              <button key={s.stage} type="button" role="radio" aria-checked={s.stage === at} className="ch-opt" onClick={s.stage === at ? undefined : () => write(withLayerAt(doc, layer.id, s.stage), `layer ${layer.id}: taught at ${s.stage}`)} data-testid={`taught-${layer.id}-${s.stage}`}>
                <span className="mono">{s.stage}</span>
              </button>
            ))}
          </span>
        </Field>
      )}
    </div>
  );
}

function JudgementChapter({ c, scores }: { c: Ctx; scores: readonly number[] }) {
  const { doc, project } = c;
  const [open, setOpen] = useState<string | null>(null);
  const [refusing, setRefusing] = useState<string | null>(null);
  const [gone, setGone] = useState<readonly GoneStage[]>([]);
  const [was, setWas] = useState<Readonly<Record<string, string>>>({});
  const layers = found(c.q, t("workspace.sec.ladder"), ...doc.layers.flatMap((l) => [l.id, l.rule]), ...doc.ladder.map((s) => s.stage));
  const write = (next: Document, summary: string): void => {
    if (next !== doc) c.edit("puzzle.json", docText(next), summary);
  };
  const files: Readonly<Record<string, string>> = { ...project.files, "puzzle.json": docText(doc) };
  const what = t("workspace.kind.stage");
  const many = doc.layers.length > 1;
  const rename = (id: string, to: string): void => {
    const next = stageRenamed(files, id, to);
    if (next === files) return;
    for (const [file, text] of Object.entries(next)) if (text !== files[file]) c.edit(file as Parameters<Edit>[0], text, `stage ${id}: renamed ${to}`);
    setWas(({ [id]: first, ...rest }) => ({ ...rest, ...((first ?? id) === to ? {} : { [to]: first ?? id }) }));
    setRefusing(null);
  };
  const remove = (id: string): void => {
    const next = stageRemoved(doc, id);
    if (!next) return setRefusing(id);
    write(next.doc, `stage ${id}: removed`);
    setGone((g) => [...g, next.gone]);
    setRefusing(null);
  };
  const loose = untaught(doc);
  const shownLayer = many ? doc.layers.find((l) => l.id === open) : undefined;
  return (
    <>
      {layers && (
        <div className="tune ws-tune ws-chapter">
          <Sec id="ladder" title={t("workspace.sec.ladder")} count={t("workspace.judgement.count", { layers: counted(doc.layers.length, "layers"), stages: counted(doc.ladder.length, "stages") })} says={t("workspace.sec.ladder_says")}>
            <ol className="ch-ladder">
              {doc.ladder.map((s, i) => {
                const last = s.stage === FULL || i === doc.ladder.length - 1;
                const name = project.words[stageTexts(s.stage)[0]];
                const owed = stageTexts(s.stage).filter((k) => project.words[k] === undefined || project.words[k] === "");
                const merged = c.merged.document?.ladder.find((x) => x.stage === s.stage)?.advance;
                const inside = shownLayer && s.adds.includes(shownLayer.id) ? shownLayer : undefined;
                return (
                  <li key={s.stage} className="ch-stage" data-testid={`stage-${s.stage}`}>
                    <span className="ch-step">{i + 1}</span>
                    <div className="ch-stage-body">
                      <div className="ch-decl-head is-edit">
                        {last ? <span className="ch-id mono">{s.stage}</span> : <Name value={s.stage} what={what} check={(to) => stageProblem(doc, to)} onRename={(to) => rename(s.stage, to)} testId={`id-stage-${s.stage}`} />}
                        {was[s.stage] !== undefined && <span className="ch-was">{t("workspace.was", { value: was[s.stage]! })}</span>}
                        <span className="ch-gloss">{name ?? (owed.length > 0 ? t("workspace.judgement.no_name") : "")}</span>
                        {!last && <Remove what={s.stage} refused={refusing === s.stage} onPress={() => remove(s.stage)} testId={`remove-stage-${s.stage}`} />}
                      </div>
                      {many ? (
                        <Field label={t("workspace.judgement.teaches")}>
                          <span className="ch-fields" data-testid={`teaches-${s.stage}`}>
                            {s.adds.length === 0 && <span className="ch-dim">{t("workspace.none_word")}</span>}
                            {s.adds.map((id) => (
                              <button key={id} type="button" className={`ch-chip ch-name${id === open ? " is-on" : ""}`} aria-expanded={id === open} onClick={() => setOpen(id === open ? null : id)} data-testid={`layer-chip-${id}`}>
                                <LayerMark />
                                <span className="mono">{id}</span>
                              </button>
                            ))}
                          </span>
                        </Field>
                      ) : (
                        s.adds.map((id) => {
                          const layer = doc.layers.find((l) => l.id === id);
                          return layer && <LayerBody key={id} c={c} layer={layer} write={write} />;
                        })
                      )}
                      {inside && (
                        <div className="ch-open">
                          <LayerBody c={c} layer={inside} write={write} />
                        </div>
                      )}
                      {!last && (
                        <Field label={t("workspace.judgement.passed_by")}>
                          <Choice group="ladder.measure" values={MEASURES} value={s.advance?.measure ?? "best-round"} label={t("workspace.judgement.measure")} onChange={(measure) => write(withAdvance(doc, s.stage, { measure: measure as (typeof MEASURES)[number] }), `stage ${s.stage}: passed by ${measure}`)} testId={`measure-${s.stage}`} />
                          <Whole value={s.advance?.threshold ?? 1} label={t("workspace.judgement.threshold")} onChange={(threshold) => write(withAdvance(doc, s.stage, { threshold }), `stage ${s.stage}: passed at ${threshold}`)} testId={`bar-${s.stage}`} />
                          <Was now={s.advance?.threshold} merged={merged?.threshold} name={s.stage} onReset={() => write(withAdvance(doc, s.stage, { threshold: merged!.threshold }), `stage ${s.stage}: bar as merged`)} testId={`bar-${s.stage}`} />
                        </Field>
                      )}
                      <p className="ch-reads">{last ? (doc.ladder.length > 1 ? t("workspace.judgement.last") : t("workspace.judgement.only")) : t(`workspace.judgement.passed.${(s.advance?.measure ?? "best-round").replace("-", "_")}`, { threshold: String(s.advance?.threshold ?? 1) })}</p>
                      {many && !last && s.adds.length === 0 && (
                        <p className="ch-desc is-owed" data-testid={`teaches-nothing-${s.stage}`}>
                          {t("workspace.judgement.teaches_nothing")}
                        </p>
                      )}
                      {owed.length > 0 && doc.texts.some((x) => x.key === owed[0]) && (
                        <div className="ch-held" data-testid={`owes-${s.stage}`}>
                          <p className="ch-desc is-owed">{t("workspace.judgement.owes_texts")}</p>
                          <Links refs={owed.map((k) => ({ file: "words.json", what: "words", name: k, place: { chapter: "skin", part: "words", key: k } }))} onGoto={c.onGoto} testId={`owes-links-${s.stage}`} />
                        </div>
                      )}
                      {refusing === s.stage && (
                        <div className="ch-held" role="alert" data-testid={`held-stage-${s.stage}`}>
                          <p className="ch-refused">{t("workspace.judgement.stays", { id: s.stage })}</p>
                          <Links refs={stageHolds(doc, s.stage)} onGoto={() => setOpen(s.adds[0] ?? null)} tone="bad" testId={`held-links-stage-${s.stage}`} />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            {loose.length > 0 && (
              <div className="ch-held" data-testid="untaught">
                <p className="ch-desc is-owed">{t("workspace.judgement.untaught")}</p>
                {loose.map((id) => {
                  const layer = doc.layers.find((l) => l.id === id)!;
                  return <LayerBody key={id} c={c} layer={layer} write={write} />;
                })}
              </div>
            )}
            {c.q === "" && (
              <div className="ch-foot">
                {gone.map((g) => (
                  <div key={g.stage.stage} className="ch-gone" data-testid={`gone-stage-${g.stage.stage}`}>
                    <span className="mono">{g.stage.stage}</span>
                    <span>{t("workspace.edit.removed")}</span>
                    <button
                      type="button"
                      className="ch-add"
                      onClick={() => {
                        write(stageRestored(doc, g), `stage ${g.stage.stage}: put back`);
                        setGone((all) => all.filter((x) => x !== g));
                      }}
                      data-testid={`back-stage-${g.stage.stage}`}
                    >
                      <Tool icon="undo" size={12} />
                      {t("workspace.edit.put_back")}
                    </button>
                  </div>
                ))}
                {staged(doc) ? <Adder what={what.charAt(0).toUpperCase() + what.slice(1)} check={(id) => stageProblem(doc, id)} onAdd={(id) => write(withStage(doc, id), `stage ${id}: added`)} testId="stage" /> : <p className="ch-desc">{t("workspace.judgement.one_layer")}</p>}
              </div>
            )}
          </Sec>
        </div>
      )}
      <RatingPanel project={project} edit={c.edit} merged={c.merged} query={c.q} scores={scores} quiet={layers} />
    </>
  );
}

/** One of the five chapters the document makes. */
export function DocumentChapterBody({ chapter, project, edit, merged, query, scores, onGoto }: { chapter: DocumentChapter; project: Project; edit: Edit; merged: Merged; query: string; scores: readonly number[]; onGoto(place: Place): void }) {
  const c: Ctx = { project, doc: project.document!, edit, merged, q: query, onGoto };
  if (chapter === "round") return <RoundChapter c={c} />;
  if (chapter === "board") return <BoardChapter c={c} />;
  if (chapter === "deal") return <DealChapter c={c} />;
  if (chapter === "scoring") return <ScoringChapter c={c} />;
  return <JudgementChapter c={c} scores={scores} />;
}
