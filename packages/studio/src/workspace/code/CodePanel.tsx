import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { t } from "@openseas/boards";
import { nameOf, type Project } from "@openseas/projects";
import type { WritableFile } from "@openseas/protocol";
import { CODE_KEY, definedAt, lineOf, starterBoard, type CodeFile, type CodeProblem } from "./files.js";
import { Preview } from "./Preview.jsx";

type Bench = typeof import("./bench.js");

/**
 * The Rules and Board modes of a project's page (ADR 0105, ADR 0109 decision 10, ADR 0135): one of the project's
 * two files of code in the editor, and beside it a preview of what the file makes, as it was last built. What is
 * typed is checked as it is typed, and built and played when the file is saved. A project with no board file is
 * drawn by the stock board, and is offered one to start from.
 */

let bench: Bench | null = null;
let loading: Promise<Bench> | null = null;
/** The editor is large, and loaded apart from the page. */
const loadBench = (): Promise<Bench> => (loading ??= import("./bench.js").then((b) => (bench = b)));

/**
 * Make the editor ready before Code is opened: once the page is idle, it is loaded and given the project's files,
 * so the checker has read them by the time they are shown, and opening Code waits on nothing.
 */
export function useWarmCode(project: Project | null): void {
  const id = project?.id;
  const texts = useRef(project?.files);
  texts.current = project?.files;
  useEffect(() => {
    if (id === undefined) return;
    let alive = true;
    const warm = (): void =>
      void loadBench().then((b) => {
        const files = texts.current;
        if (alive && files) b.load(id, { "parts.ts": files["parts.ts"], "board.ts": files["board.ts"] }, files["puzzle.json"] ?? "");
      });
    // Safari has no idle callback: a short wait stands in for one.
    const idles = "requestIdleCallback" in window;
    const idle = idles ? window.requestIdleCallback(warm, { timeout: 2500 }) : window.setTimeout(warm, 600);
    return () => {
      alive = false;
      if (idles) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, [id]);
}

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const FormatIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
    <path d="M4 6h16M4 12h10M4 18h13" {...stroke} />
  </svg>
);
const RevertIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
    <path d="M4 9h10a5 5 0 0 1 0 10h-3M4 9l4-4M4 9l4 4" {...stroke} />
  </svg>
);
const PreviewIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
    <rect x="3.5" y="5" width="17" height="14" rx="2.5" {...stroke} />
    <path d="M14 5v14" {...stroke} />
  </svg>
);

const PREVIEW_KEY = "openseas.workspace.code-preview";
const kept = (): boolean => {
  try {
    return window.localStorage.getItem(PREVIEW_KEY) !== "off";
  } catch {
    return true;
  }
};
/** Save's keys, as this machine's keyboard has them. */
const SAVE_KEYS = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "\u2318S" : "Ctrl+S";

export interface CodePanelProps {
  readonly project: Project;
  /** The file this mode holds. */
  readonly file: CodeFile;
  /** The project's files with every edit: a moment ahead of the project while what was saved is built. */
  readonly files: Readonly<Record<string, string>>;
  /** The project's files as merged, or null for one that is only a working copy: what Revert puts a file back to. */
  readonly merged: Readonly<Record<string, string>> | null;
  edit(file: WritableFile, text: string, summary: string): void;
  /** Where a link into this file landed: a line, or text whose first line is shown. A new object each press. */
  readonly seek?: { readonly line?: number; readonly find?: string; readonly define?: string } | null;
}

export function CodePanel({ project, file, files, merged, edit, seek = null }: CodePanelProps) {
  const [ready, setReady] = useState<Bench | null>(bench);
  const [problems, setProblems] = useState<readonly CodeProblem[]>(() => bench?.problemsOf(file) ?? []);
  const [unsaved, setUnsaved] = useState(() => bench?.unsaved(file) ?? false);
  const [at, setAt] = useState<{ line: number; column: number } | null>(null);
  const [listed, setListed] = useState(true);
  const [previewed, setPreviewed] = useState(kept);
  const host = useRef<HTMLDivElement>(null);
  const text = files[file];
  const doc = files["puzzle.json"] ?? "";
  const live = useRef({ files, edit });
  live.current = { files, edit };

  useEffect(() => {
    let alive = true;
    if (!ready) void loadBench().then((b) => alive && setReady(b));
    return () => {
      alive = false;
    };
  }, [ready]);

  // The bench hears of every change to the files, and says what was saved and what is wrong.
  useLayoutEffect(() => {
    ready?.load(project.id, { "parts.ts": files["parts.ts"], "board.ts": files["board.ts"] }, doc);
    if (ready) setUnsaved(ready.unsaved(file));
  }, [ready, project.id, files, doc, file]);
  useEffect(() => {
    if (!ready) return;
    setProblems(ready.problemsOf(file));
    setAt(ready.where());
    return ready.listen({
      touched: (f) => f === file && setUnsaved(ready.unsaved(file)),
      saved: (f, saved) => {
        if (f === file) setUnsaved(false);
        if (saved !== live.current.files[f]) live.current.edit(f, saved, `${f} edited in the code editor`);
      },
      marked: (f, found) => f === file && setProblems(found),
      moved: (line, column) => setAt({ line, column }),
    });
  }, [ready, file]);

  // The editor stands in this panel while the file it shows is one the project holds.
  const has = text !== undefined;
  useLayoutEffect(() => {
    if (!ready || !has || !host.current) return;
    ready.show(host.current, file);
    ready.focus();
    return () => ready.hide();
  }, [ready, has, file]);
  // A link that names a place in the file puts the cursor on its line. Declared after the editor is shown, so it runs after it.
  useLayoutEffect(() => {
    if (!ready || !has || !seek) return;
    const text = live.current.files[file] ?? "";
    const found = seek.define !== undefined ? definedAt(text, seek.define) : seek.find === undefined ? -1 : text.split("\n").findIndex((l) => l.includes(seek.find!));
    const line = seek.line ?? (found < 0 ? null : found + 1);
    if (line !== null) ready.reveal(line, 1);
  }, [ready, has, file, seek]);

  // Why each file is not what the board plays, when it is not.
  const partsWhy = project.state === "invalid" ? (project.invalid[0] ?? null) : null;
  const boardWhy = files["board.ts"] === undefined ? null : project.boardProblem;
  useEffect(() => {
    ready?.refused("parts.ts", partsWhy);
    ready?.refused("board.ts", boardWhy);
  }, [ready, partsWhy, boardWhy]);

  const why = file === "parts.ts" ? partsWhy : boardWhy;
  // A refusal that names a line is marked in the file and listed with the rest; one that names none is listed alone.
  const rows: readonly CodeProblem[] = why !== null && lineOf(why) === null ? [{ line: 0, column: 0, message: why }, ...problems] : problems;
  const changed = merged !== null && has && text !== merged[file];
  const key = CODE_KEY[file];
  const building = project.files[file] !== text;
  const build = !has ? null : unsaved ? "unsaved" : building ? "building" : why !== null ? "refused" : "built";
  // Back to what is merged, as one step the editor can undo.
  const revert = (): void => {
    if (merged?.[file] === undefined) return;
    edit(file, merged[file], `${file} put back as merged`);
    ready?.focus();
  };
  const togglePreview = (): void => {
    setPreviewed(!previewed);
    try {
      window.localStorage.setItem(PREVIEW_KEY, previewed ? "off" : "on");
    } catch {
      /* private mode: the choice lasts as long as the page */
    }
  };

  return (
    <div className="ws-coder" data-testid="ws-code" data-file={file} data-ready={ready ? "" : undefined} data-preview={previewed ? "" : undefined}>
      <div className="ws-code-main">
        <div className="ws-code-bar">
          <span className="ws-code-file" data-testid="code-file" data-unsaved={unsaved ? "" : undefined} data-changed={changed ? "" : undefined}>
            <span className="ws-code-name mono">{file}</span>
            {unsaved ? <i className="ws-code-dot" role="img" aria-label={t("workspace.code_unsaved")} title={t("workspace.code_unsaved")} /> : changed && <span className="ws-code-tag">{t("workspace.code_changed")}</span>}
          </span>
          <div className="ws-code-tools">
            {has && changed && merged?.[file] !== undefined && (
              <button type="button" className="btn btn-mini btn-quiet btn-sq" aria-label={t("workspace.code_revert")} title={t("workspace.code_revert")} onClick={revert} data-testid="code-revert">
                <RevertIcon />
              </button>
            )}
            {has && (
              <button type="button" className="btn btn-mini btn-quiet btn-sq" aria-label={t("workspace.code_format")} title={t("workspace.code_format")} disabled={!ready} onClick={() => ready?.format()} data-testid="code-format">
                <FormatIcon />
              </button>
            )}
            <button type="button" className="btn btn-mini btn-quiet btn-sq" aria-pressed={previewed} aria-label={t("workspace.code_preview_toggle")} title={t("workspace.code_preview_toggle")} onClick={togglePreview} data-testid="code-preview-toggle">
              <PreviewIcon />
            </button>
            {has && (
              <button type="button" className={`btn btn-mini ${unsaved ? "btn-brass" : "btn-quiet"} ws-code-save`} disabled={!ready || !unsaved} title={t("workspace.code_save_hint", { keys: SAVE_KEYS })} onClick={() => ready?.save(file)} data-testid="code-save">
                {t("workspace.code_save")}
                <kbd className="mono">{SAVE_KEYS}</kbd>
              </button>
            )}
          </div>
        </div>

        {has ? (
          <div className="ws-code-host" ref={host} data-testid="code-editor">
            {/* Until the editor is here, the file is shown plain, where the editor will show it. */}
            {!ready && <pre className="ws-code-plain mono">{text}</pre>}
          </div>
        ) : (
          <div className="ws-code-none" data-testid="code-no-board">
            <h3>{t("workspace.code_no_board_title", { name: nameOf(project) })}</h3>
            <p>{t("workspace.code_no_board")}</p>
            <button type="button" className="btn btn-brass" onClick={() => edit("board.ts", starterBoard(project.document, nameOf(project)), "board.ts started from the stock board")} data-testid="code-start-board">
              {t("workspace.code_start_board")}
            </button>
          </div>
        )}

        {has && listed && rows.length > 0 && (
          <ul className="ws-code-problems" data-testid="code-problem-list">
            {rows.slice(0, 50).map((m, i) => (
              <li key={`${i}:${m.line}:${m.column}:${m.message}`}>
                {m.line > 0 ? (
                  <button type="button" className="ws-code-problem" onClick={() => ready?.reveal(m.line, m.column)}>
                    <span className="ws-code-where mono">{`${m.line}:${m.column}`}</span>
                    <span>{m.message}</span>
                  </button>
                ) : (
                  <p className="ws-code-problem">
                    <span className="ws-code-where mono">{file}</span>
                    <span>{m.message}</span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}

        {has && (
          <div className="ws-code-foot">
            <button type="button" className={`ws-code-count${rows.length > 0 ? " is-wrong" : ""}`} aria-expanded={rows.length > 0 ? listed : undefined} disabled={rows.length === 0} onClick={() => setListed(!listed)} data-testid="code-problems" data-count={rows.length}>
              <i className={`status-dot ${rows.length > 0 ? "is-refused" : ""}`} aria-hidden="true" />
              {rows.length === 0 ? t("workspace.code_clean") : t("workspace.code_problems", { count: rows.length })}
            </button>
            <span className={`ws-code-build is-${build}`} role="status" data-testid="code-build" data-build={build ?? ""}>
              {build === "unsaved" ? t("workspace.code_unsaved_says", { keys: SAVE_KEYS }) : build === "building" ? t("workspace.code_building") : build === "refused" ? t(`workspace.code_refused.${key}`) : t(`workspace.code_built.${key}`)}
            </span>
            {at && <span className="ws-code-at mono">{t("workspace.code_at", { line: at.line, column: at.column })}</span>}
          </div>
        )}
      </div>
      {previewed && <Preview project={project} file={file} stale={unsaved || building} find={(name) => ready?.find(name)} />}
    </div>
  );
}
