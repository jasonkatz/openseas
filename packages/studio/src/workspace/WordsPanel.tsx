import { useRef, useState } from "react";
import { t } from "@openseas/boards";
import { asLine, isLine, jsonFile, type Project } from "@openseas/projects";
import type { Merged } from "./changed.js";
import { Glyph } from "./glyphs.js";
import { None, found, type Edit } from "./panels.jsx";
import { Tool } from "../studio/icons.jsx";
import { TEXT_KINDS, changedRuns, strays, textKind } from "./words.js";

/**
 * Words, a part of Skin, laid out as the studio's design canvas draws it (ADR 0140, ADR 0162): every text key the
 * document declares in a list by its kind, each with its text, and one of them picked. The picked text is typed as a
 * player reads it, a line on one line and prose with room to wrap, with what it is for, what it shows, and what it was
 * when merged beside it. What was added since the merge is marked where it is typed, and what was taken out is struck
 * through in the text as merged (ADR 0174).
 */

const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={back ? "M14.5 6l-6 6 6 6" : "M9.5 6l6 6-6 6"} />
  </svg>
);
const Tick = () => (
  <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

export function WordsPanel({ project, edit, merged, query, focus = null }: { project: Project; edit: Edit; merged: Merged; query: string; focus?: { readonly key: string } | null }) {
  const [picked, setPicked] = useState<string | null>(focus?.key ?? null);
  // A link that names a text opens it: each press is a new object, so the same link lands again after another text was picked.
  const [landed, setLanded] = useState(focus);
  if (focus !== landed) {
    setLanded(focus);
    if (focus) setPicked(focus.key);
  }
  const texts = project.document!.texts.filter((x) => found(query, x.key, x.description, project.words[x.key]));
  if (texts.length === 0) return <None query={query} />;
  const write = (key: string, text: string): void => edit("words.json", jsonFile({ ...project.words, [key]: text }), `text ${key}`);
  const kinds = TEXT_KINDS.filter((kind) => texts.some((x) => textKind(x.key) === kind));
  // The list's own order, kind by kind: what the two arrows step through.
  const ordered = kinds.flatMap((kind) => texts.filter((x) => textKind(x.key) === kind));
  const at = Math.max(0, ordered.findIndex((x) => x.key === picked));
  const one = ordered[at]!;
  const key = one.key;
  const line = isLine(one);
  const text = project.words[key];
  const was = merged.words?.[key];
  const changedOf = (k: string): boolean => merged.words !== null && merged.words?.[k] !== undefined && merged.words[k] !== (project.words[k] ?? "");
  const changed = changedOf(key);
  const stray = strays(text ?? "", one.placeholders);
  // What changed inside the text, word by word: the marks lie under the field, set as it is, and follow it as it scrolls.
  const runs = changed && was !== undefined ? changedRuns(was, text ?? "") : [];
  const added = runs.filter((r) => r.is === "added" && r.text.trim() !== "").length;
  const gone = runs.filter((r) => r.is === "gone" && r.text.trim() !== "").length;
  const marks = useRef<HTMLDivElement>(null);
  const follow = (el: HTMLElement): void => {
    if (marks.current) [marks.current.scrollTop, marks.current.scrollLeft] = [el.scrollTop, el.scrollLeft];
  };
  const field = { id: `ws-text-${key}`, value: text ?? "", placeholder: t("workspace.text_missing"), "aria-describedby": `ws-text-${key}-says`, "aria-invalid": stray.length > 0, "data-testid": `input-text-${key}` };
  return (
    <div className="ws-words st" data-testid="words">
      <div className="wd-detail" data-testid="wd-detail" data-key={key} data-form={line ? "line" : "prose"}>
        <div className="wd-head">
          <button type="button" className="btn btn-mini btn-sq btn-quiet" disabled={at === 0} onClick={() => setPicked(ordered[at - 1]!.key)} aria-label={t("workspace.words.before")} title={t("workspace.words.before")} data-testid="wd-before">
            <Arrow back />
          </button>
          <label className="wd-key" htmlFor={`ws-text-${key}`}>
            <Glyph group="texts.form" value={line ? "line" : "prose"} size={14} />
            <span className="mono">{key}</span>
            {changed && <i className="ch-changed" title={t("workspace.chapter.changed")} />}
          </label>
          <button type="button" className="btn btn-mini btn-sq btn-quiet" disabled={at === ordered.length - 1} onClick={() => setPicked(ordered[at + 1]!.key)} aria-label={t("workspace.words.after")} title={t("workspace.words.after")} data-testid="wd-after">
            <Arrow />
          </button>
        </div>
        <p className="ch-says">{t("workspace.words.type")}</p>
        <div className={`wd-edit${line ? "" : " is-prose"}`}>
          {added > 0 && (
            <div ref={marks} className="wd-marks" aria-hidden="true" data-testid="wd-marks">
              <span>
                {runs.map((r, i) => (r.is === "gone" ? null : r.is === "added" ? <mark key={i}>{r.text}</mark> : <span key={i}>{r.text}</span>))}
                {/* A last break has a line of its own in the field, so it has one here. */}
                {"\u200b"}
              </span>
            </div>
          )}
          {/* A line is typed on one line: a break pasted into it is a space. */}
          {line ? (
            <input key={key} type="text" className="wd-box" {...field} onChange={(e) => write(key, asLine(e.target.value))} onScroll={(e) => follow(e.currentTarget)} onSelect={(e) => follow(e.currentTarget)} />
          ) : (
            <textarea key={key} rows={4} className="wd-box is-prose" {...field} onChange={(e) => write(key, e.target.value)} onScroll={(e) => follow(e.currentTarget)} />
          )}
        </div>
        <p className="wd-foot">
          <span className="wd-form">
            <Glyph group="texts.form" value={line ? "line" : "prose"} size={13} />
            {t(line ? "workspace.words.line" : "workspace.text_prose")}
          </span>
          <span data-testid="wd-count">{t("workspace.words.characters", { n: String((text ?? "").length) })}</span>
          {changed && (
            <span className="wd-changed" data-testid="wd-changed">
              {t("workspace.words.changed")}
            </span>
          )}
        </p>
        {text === undefined && (
          <p className="ch-desc is-owed" data-testid="wd-missing">
            {t("workspace.words.missing")}
          </p>
        )}
        {stray.length > 0 && (
          <p className="ch-refused" role="alert" data-testid="wd-stray">
            {t("workspace.words.stray", { values: stray.map((name) => `{${name}}`).join(", ") })}
          </p>
        )}
        <section className="ch-sec">
          <h3 className="ch-h">{t("workspace.words.where")}</h3>
          <p id={`ws-text-${key}-says`} className="wd-says" data-testid={`says-text-${key}`}>
            {one.description}
          </p>
          <p className="wd-rule">
            <Tick />
            {t(line ? "workspace.words.rule_line" : "workspace.words.rule_prose")}
          </p>
          {one.placeholders && one.placeholders.length > 0 && (
            <p className="wd-rule" data-testid="wd-shows">
              <Tick />
              {t("workspace.text_shows", { values: one.placeholders.map((name) => `{${name}}`).join(", ") })}
            </p>
          )}
        </section>
        {changed && was !== undefined && (
          <section className="ch-sec" data-testid="wd-merged">
            <div className="wd-merged-head">
              <h3 className="ch-h">{t("workspace.words.as_merged")}</h3>
              <button type="button" className="ch-add" onClick={() => write(key, was)} data-testid={`reset-text-${key}`}>
                <Tool icon="undo" size={12} />
                {t("workspace.edit.put_back")}
              </button>
            </div>
            <p className="wd-was" data-testid="wd-was">
              {runs.map((r, i) => (r.is === "added" ? null : r.is === "gone" ? <del key={i}>{r.text}</del> : <span key={i}>{r.text}</span>))}
            </p>
            {(added > 0 || gone > 0) && (
              <p className="wd-marked" data-testid="wd-marked">
                {[added > 0 ? t("workspace.words.added") : "", gone > 0 ? t("workspace.words.gone") : ""].filter(Boolean).join(" ")}
              </p>
            )}
          </section>
        )}
      </div>
      <div className="wd-list" data-testid="wd-list">
        {kinds.map((kind) => {
          const of = texts.filter((x) => textKind(x.key) === kind);
          return (
            <section className="ch-sec" key={kind} data-testid={`texts-${kind}`}>
              <h3 className="ch-h">
                {t(`workspace.texts.${kind}`)}
                <span className="ch-n">{of.length}</span>
              </h3>
              <div className="wd-rows">
                {of.map((x) => {
                  const value = project.words[x.key];
                  return (
                    <button key={x.key} type="button" className={`wd-row${x.key === key ? " is-on" : ""}`} aria-pressed={x.key === key} onClick={() => setPicked(x.key)} data-testid={`text-${x.key}`} data-form={isLine(x) ? "line" : "prose"} data-changed={changedOf(x.key) ? "1" : undefined}>
                      <Glyph group="texts.form" value={isLine(x) ? "line" : "prose"} size={14} />
                      <span className="wd-row-key">
                        <span className="mono">{x.key}</span>
                        {changedOf(x.key) && <i className="ch-changed" />}
                      </span>
                      <span className={`wd-row-text${value === undefined || value === "" ? " is-owed" : ""}`}>{value === undefined || value === "" ? t("workspace.text_missing") : value}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
