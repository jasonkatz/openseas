import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { t } from "@openseas/boards";
import { nameOf, type Project } from "@openseas/projects";
import type { WritableFile } from "@openseas/protocol";
import { CODE_FILES, CODE_KEY, lineOf, starterBoard, type CodeFile, type CodeProblem } from "./files.js";

type Bench = typeof import("./bench.js");

/**
 * The Code mode of a project's page (ADR 0105, ADR 0109 decision 10): the project's two files of code, the rules
 * and the board, each in a tab of one editor. What is typed is built in the page once the typing rests and played
 * on the board at once. A project with no board file is drawn by the stock board, and is offered one to start from.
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

/** The tab each project was last on, for as long as the page lives. */
const lastFile = new Map<string, CodeFile>();

const WIDTH_KEY = "openseas.workspace.code-width";
const MIN_WIDTH = 380;
/** The board keeps this much beside the editor, whatever is dragged. */
const STAGE_MIN = 340;

/** The edge between the editor and the board: dragged, or moved by the arrow keys, and put back by two presses. */
function Divider({ panel }: { panel: HTMLElement }) {
  const page = panel.closest<HTMLElement>(".ws-studio");
  const set = (width: number | null): void => {
    if (!page) return;
    if (width === null) page.style.removeProperty("--ws-code-w");
    else page.style.setProperty("--ws-code-w", `${Math.round(Math.max(MIN_WIDTH, Math.min(width, page.clientWidth - STAGE_MIN)))}px`);
    try {
      const kept = page.style.getPropertyValue("--ws-code-w");
      if (kept) window.localStorage.setItem(WIDTH_KEY, kept);
      else window.localStorage.removeItem(WIDTH_KEY);
    } catch {
      /* private mode: the width lasts as long as the page */
    }
  };
  useEffect(() => {
    try {
      const kept = window.localStorage.getItem(WIDTH_KEY);
      if (kept && page) page.style.setProperty("--ws-code-w", kept);
    } catch {
      /* the width as the page lays it out */
    }
  }, [page]);
  const drag = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.buttons !== 1 || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    set(e.clientX - panel.getBoundingClientRect().left);
  };
  const keys = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    set(panel.getBoundingClientRect().width + (e.key === "ArrowLeft" ? -32 : 32));
  };
  return (
    <div
      className="ws-code-divider"
      role="separator"
      aria-orientation="vertical"
      aria-label={t("workspace.code_resize")}
      title={t("workspace.code_resize")}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={drag}
      onDoubleClick={() => set(null)}
      onKeyDown={keys}
      data-testid="code-divider"
    />
  );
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

export interface CodePanelProps {
  readonly project: Project;
  /** The project's files with every edit: a moment ahead of the project while what was typed is built. */
  readonly files: Readonly<Record<string, string>>;
  /** The project's files as merged, or null for one that is only a working copy: what Revert puts a file back to. */
  readonly merged: Readonly<Record<string, string>> | null;
  edit(file: WritableFile, text: string, summary: string): void;
}

export function CodePanel({ project, files, merged, edit }: CodePanelProps) {
  const [ready, setReady] = useState<Bench | null>(bench);
  const [file, pick] = useState<CodeFile>(() => lastFile.get(project.id) ?? "parts.ts");
  const [problems, setProblems] = useState<Readonly<Record<CodeFile, readonly CodeProblem[]>>>(() => ({ "parts.ts": bench?.problemsOf("parts.ts") ?? [], "board.ts": bench?.problemsOf("board.ts") ?? [] }));
  const [waiting, setWaiting] = useState<Readonly<Record<CodeFile, boolean>>>({ "parts.ts": false, "board.ts": false });
  const [at, setAt] = useState<{ line: number; column: number } | null>(null);
  const [listed, setListed] = useState(true);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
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

  const setFile = (next: CodeFile): void => {
    lastFile.set(project.id, next);
    pick(next);
  };

  // The bench hears of every change to the files, and says what was typed and what is wrong.
  useLayoutEffect(() => {
    ready?.load(project.id, { "parts.ts": files["parts.ts"], "board.ts": files["board.ts"] }, doc);
  }, [ready, project.id, files, doc]);
  useEffect(() => {
    if (!ready) return;
    setProblems({ "parts.ts": ready.problemsOf("parts.ts"), "board.ts": ready.problemsOf("board.ts") });
    setAt(ready.where());
    return ready.listen({
      touched: (f) => setWaiting((w) => (w[f] ? w : { ...w, [f]: true })),
      typed: (f, typed) => {
        setWaiting((w) => ({ ...w, [f]: false }));
        if (typed !== live.current.files[f]) live.current.edit(f, typed, `${f} edited in the code editor`);
      },
      marked: (f, found) => setProblems((p) => ({ ...p, [f]: found })),
      moved: (line, column) => setAt({ line, column }),
    });
  }, [ready]);

  // The editor stands in this panel while the file it shows is one the project holds.
  const has = text !== undefined;
  useLayoutEffect(() => {
    if (!ready || !has || !host.current) return;
    ready.show(host.current, file);
    ready.focus();
    return () => ready.hide();
  }, [ready, has, file]);

  // Why each file is not what the board plays, when it is not.
  const partsWhy = project.state === "invalid" ? (project.invalid[0] ?? null) : null;
  const boardWhy = files["board.ts"] === undefined ? null : project.boardProblem;
  useEffect(() => {
    ready?.refused("parts.ts", partsWhy);
    ready?.refused("board.ts", boardWhy);
  }, [ready, partsWhy, boardWhy]);

  const why = file === "parts.ts" ? partsWhy : boardWhy;
  const found = problems[file];
  // A refusal that names a line is marked in the file and listed with the rest; one that names none is listed alone.
  const rows: readonly CodeProblem[] = why !== null && lineOf(why) === null ? [{ line: 0, column: 0, message: why }, ...found] : found;
  const count = (f: CodeFile): number => problems[f].length + ((f === "parts.ts" ? partsWhy : boardWhy) !== null && lineOf((f === "parts.ts" ? partsWhy : boardWhy)!) === null ? 1 : 0);
  const changed = (f: CodeFile): boolean => merged !== null && files[f] !== undefined && files[f] !== merged[f];
  const key = CODE_KEY[file];
  // Back to what is merged, as one step the editor can undo.
  const revert = (): void => {
    if (merged?.[file] === undefined) return;
    edit(file, merged[file], `${file} put back as merged`);
    ready?.focus();
  };
  const build = !has ? null : waiting[file] || project.files[file] !== text ? "waiting" : why !== null ? "refused" : "built";

  return (
    <div className="ws-coder" ref={(el) => setPanel(el?.closest<HTMLElement>(".studio-panel") ?? null)} data-testid="ws-code" data-file={file} data-ready={ready ? "" : undefined}>
      <div className="ws-code-bar">
        <div className="ws-code-tabs" role="tablist" aria-label={t("workspace.code_files")}>
          {CODE_FILES.map((f) => (
            <button key={f} type="button" role="tab" className="ws-code-tab" aria-selected={file === f} onClick={() => setFile(f)} data-testid={`code-tab-${CODE_KEY[f]}`} data-changed={changed(f) ? "" : undefined}>
              <span>{t(`workspace.code_file.${CODE_KEY[f]}`)}</span>
              <span className="ws-code-name mono">{f}</span>
              {count(f) > 0 ? (
                <i className="ws-code-badge" aria-label={t("workspace.code_problems", { count: count(f) })}>
                  {count(f)}
                </i>
              ) : (
                changed(f) && <i className="ws-code-dot" role="img" aria-label={t("workspace.code_changed")} title={t("workspace.code_changed")} />
              )}
            </button>
          ))}
        </div>
        {has && (
          <div className="ws-code-tools">
            {changed(file) && merged?.[file] !== undefined && (
              <button type="button" className="btn btn-mini btn-quiet btn-sq" aria-label={t("workspace.code_revert")} title={t("workspace.code_revert")} onClick={revert} data-testid="code-revert">
                <RevertIcon />
              </button>
            )}
            <button type="button" className="btn btn-mini btn-quiet btn-sq" aria-label={t("workspace.code_format")} title={t("workspace.code_format")} disabled={!ready} onClick={() => ready?.format()} data-testid="code-format">
              <FormatIcon />
            </button>
          </div>
        )}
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
            {build === "waiting" ? t("workspace.code_building") : build === "refused" ? t(`workspace.code_refused.${key}`) : t(`workspace.code_built.${key}`)}
          </span>
          {at && <span className="ws-code-at mono">{t("workspace.code_at", { line: at.line, column: at.column })}</span>}
        </div>
      )}
      {panel && createPortal(<Divider panel={panel} />, panel)}
    </div>
  );
}
