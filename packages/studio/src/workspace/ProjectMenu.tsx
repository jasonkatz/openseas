import { useCallback, useEffect, useState } from "react";
import { t } from "@openseas/boards";
import type { Project } from "@openseas/projects";
import type { Document } from "@openseas/puzzle";
import { Link } from "../router.jsx";
import { Caret } from "../studio/icons.jsx";
import { Menu, MenuButton, useMenu } from "../studio/Menu.jsx";
import type { Merged } from "./changed.js";
import { useCanCopy } from "./copies.js";
import { useProjectNames, useSwitchKey, writePicked } from "./names.js";
import { NewProject } from "./NewProject.jsx";
import { docText, type Edit } from "./panels.jsx";
import { versionOwed, withHistoryLine, withMechanic } from "./sheet.js";
import { Switcher } from "./Switcher.jsx";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const Mark = ({ d, size = 15 }: { d: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    <path d={d} {...stroke} />
  </svg>
);
const PENCIL = "M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3";
const COPY = "M9 9h11v11H9zM5 15H4V4h11v1";
const GRID = "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z";
const SWITCH = "M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4";
const ARROW = "M5 12h14M13 6l6 6-6 6";
const FOLD = "M9 6l6 6-6 6";

/** A line or a few of wording, typed in place and written when it is left. */
function Prose({ value, label, placeholder, line = false, focus = false, onChange, onLeave, testId }: { value: string; label: string; placeholder?: string; line?: boolean; focus?: boolean; onChange(text: string): void; onLeave?(): void; testId: string }) {
  const [text, setText] = useState(value);
  const [was, setWas] = useState(value);
  if (value !== was) {
    setWas(value);
    setText(value);
  }
  const leave = (): void => {
    if (text.trim() !== value) onChange(text.trim());
    onLeave?.();
  };
  return line ? (
    <input type="text" className="ws-sheet-input" value={text} aria-label={label} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onBlur={leave} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} data-testid={testId} />
  ) : (
    <textarea className="ws-sheet-input" rows={3} value={text} autoFocus={focus} aria-label={label} onChange={(e) => setText(e.target.value.replace(/\n/g, " "))} onBlur={leave} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} data-testid={testId} />
  );
}

/**
 * The project's own sheet (ADR 0159), read first (ADR 0172): its mechanic as a line of text, typed over by its
 * pencil; its version beside its name, and the version a change owes with the line the history keeps for it only
 * when one is owed; and its history, folded until asked for.
 */
function Sheet({ id, name, doc, merged, edit }: { id: string; name: string; doc: Document; merged: Document | null; edit: Edit }) {
  const owed = versionOwed(merged, doc);
  const [typing, setTyping] = useState(false);
  const [unfolded, setUnfolded] = useState(false);
  const write = (next: Document, summary: string): void => {
    if (next !== doc) edit("puzzle.json", docText(next), summary);
  };
  const rises = owed !== null && (owed.owes || owed.raised);
  return (
    <>
      <div className="ws-sheet-head">
        <h3 className="ch-h">{name}</h3>
        <span className="mono ch-dim">{id}</span>
        {!rises && (
          <span className="ws-sheet-now" title={t("workspace.sheet.version")} data-testid="sheet-version" data-owes="0">
            {owed?.was ?? doc.version}
          </span>
        )}
      </div>
      {typing ? (
        <Prose focus value={doc.mechanic} label={t("workspace.sheet.mechanic")} onChange={(text) => write(withMechanic(doc, text), "mechanic")} onLeave={() => setTyping(false)} testId="sheet-mechanic" />
      ) : (
        <div className="ws-sheet-says">
          <p data-testid="sheet-mechanic-says">{doc.mechanic}</p>
          <button type="button" className="ws-sheet-pen" aria-label={t("workspace.sheet.mechanic_edit")} title={t("workspace.sheet.mechanic_edit")} onClick={() => setTyping(true)} data-testid="sheet-mechanic-edit">
            <Mark d={PENCIL} />
          </button>
        </div>
      )}
      {rises && merged && (
        <div className="ws-sheet-owed">
          <div className="ws-sheet-version" data-testid="sheet-version" data-owes="1">
            <span className="ws-sheet-n">{owed.was}</span>
            <span className="ch-dim ws-sheet-to">
              <Mark d={ARROW} />
            </span>
            <span className="ws-sheet-n is-next">{owed.next}</span>
            <span className="ch-was">{t(owed.raised ? "workspace.sheet.when_merged" : "workspace.sheet.owed")}</span>
          </div>
          <p className="ch-desc">{t("workspace.sheet.minor_says")}</p>
          <Prose line value={owed.line} label={t("workspace.sheet.line", { version: owed.next })} placeholder={t("workspace.sheet.line_says", { version: owed.next })} onChange={(text) => write(withHistoryLine(merged, doc, text), `history ${owed.next}`)} testId="sheet-line" />
        </div>
      )}
      <button type="button" className="ws-sheet-fold" aria-expanded={unfolded} onClick={() => setUnfolded(!unfolded)} data-testid="sheet-history-fold">
        <Mark d={FOLD} size={14} />
        {t("workspace.sheet.history_n", { n: String(doc.history.length) })}
      </button>
      {unfolded && (
        <ol className="ws-sheet-history" data-testid="sheet-history">
          {[...doc.history].reverse().map((h) => (
            <li key={h.version}>
              <span className="ws-sheet-v">{h.version}</span>
              <span>{h.description}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

/**
 * What the project's name in the bar opens (ADR 0172): its sheet as one small card, and under it the three ways out
 * of the project, a copy of it, another project by name, and every project. No project is listed here.
 */
export function ProjectMenu({ id, name, project, merged, edit }: { id: string; name: string; project: Project; merged: Merged; edit: Edit }) {
  const menu = useMenu();
  const can = useCanCopy();
  const names = useProjectNames();
  const [over, setOver] = useState<"copy" | "switch" | null>(null);
  const close = useCallback(() => setOver(null), []);
  useSwitchKey(useCallback(() => setOver("switch"), []));
  // Home opens on the project last worked on.
  useEffect(() => writePicked(id), [id]);
  const leave = (to: "copy" | "switch"): void => {
    menu.setOpen(false);
    setOver(to);
  };
  return (
    <>
      <Menu
        id="project"
        menu={menu}
        trigger={
          <h1 className="top-title">
            <MenuButton id="project" menu={menu} className="top-title-btn">
              <span className="puzzle-title ws-name">{name}</span>
              <Caret />
            </MenuButton>
          </h1>
        }
      >
        <section className="ws-sheet" aria-label={t("workspace.sheet.about")} data-testid="ws-sheet">
          {project.document ? (
            <Sheet id={id} name={name} doc={project.document} merged={merged.document} edit={edit} />
          ) : (
            <div className="ws-sheet-head">
              <h3 className="ch-h">{name}</h3>
              <span className="mono ch-dim">{id}</span>
            </div>
          )}
          <div className="ws-sheet-foot">
            <button type="button" disabled={can !== true} title={can === false ? t("workspace.new_off") : undefined} onClick={() => leave("copy")} data-testid="sheet-duplicate">
              <Mark d={COPY} />
              {t("workspace.duplicate")}
            </button>
            <button type="button" title={t("workspace.switch_key")} onClick={() => leave("switch")} data-testid="sheet-switch">
              <Mark d={SWITCH} />
              {t("workspace.switch_short")}
            </button>
            <Link to="/" onClick={() => menu.setOpen(false)} data-testid="sheet-home">
              <Mark d={GRID} />
              {t("workspace.back")}
            </Link>
          </div>
        </section>
      </Menu>
      {over === "copy" && <NewProject sources={names} from={id} onClose={close} />}
      {over === "switch" && <Switcher current={id} onClose={close} />}
    </>
  );
}
