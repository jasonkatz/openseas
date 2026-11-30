import "monaco-editor/esm/vs/editor/editor.all.js";
import * as monaco from "monaco-editor/esm/vs/editor/editor.api.js";
import "monaco-editor/esm/vs/language/typescript/monaco.contribution.js";
import "monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution.js";
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker.js?worker";
import TsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker.js?worker";
import { CODE_FILES, lineOf, type CodeFile, type CodeProblem } from "./files.js";

/**
 * The bench the code editor works at (ADR 0105, ADR 0109 decision 10): one editor for the page, kept for as long
 * as the page lives, with a model for each of a project's code files. The rules file is typed against the puzzle
 * engine and the board file against the board SDK, each as built into this studio. It is large, so it is loaded
 * apart from the page, and made ready before Code is first opened: opening Code only stands the editor in its
 * panel, and each file comes back where it was left. What is typed is checked as it is typed, and built only when
 * the file is saved.
 */

(self as unknown as { MonacoEnvironment: monaco.Environment }).MonacoEnvironment = {
  getWorker: (_id, label) => (label === "typescript" || label === "javascript" ? new TsWorker() : new EditorWorker()),
};

/** The engine's and the SDK's own source, which is their types: a file is checked against exactly what runs it. */
const ENGINE = import.meta.glob<string>("../../../../puzzle/src/**/*.ts", { query: "?raw", import: "default", eager: true });
const SDK = import.meta.glob<string>("../../../../board/src/**/*.ts", { query: "?raw", import: "default", eager: true });

const ts = monaco.languages.typescript;
ts.typescriptDefaults.setCompilerOptions({
  target: ts.ScriptTarget.ES2020,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.NodeJs,
  strict: true,
  noEmit: true,
  allowNonTsExtensions: true,
  // Neither file has a page to reach: the browser's own types are left out, so `window` is an error here too.
  lib: ["es2022"],
});
ts.typescriptDefaults.setDiagnosticsOptions({ noSemanticValidation: false, noSyntaxValidation: false });
// Both files are known to the checker from the start, whichever is shown.
ts.typescriptDefaults.setEagerModelSync(true);
for (const [name, files] of [
  ["puzzle", ENGINE],
  ["board", SDK],
] as const) {
  for (const [path, text] of Object.entries(files)) ts.typescriptDefaults.addExtraLib(text, `file:///node_modules/@openseas/${name}/src/${path.split(`/${name}/src/`)[1]!}`);
  ts.typescriptDefaults.addExtraLib('export * from "./src/index.js";\n', `file:///node_modules/@openseas/${name}/index.ts`);
}

/** The studio's own colours (ADR 0058), read from the page so the editor can never drift from the panel it is in. */
const look = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(`--st-${name}`).trim();
const THEME = "openseas-studio";
/** One colour part of the way to another: a quieter tone of the studio's own, where it has none of its own. */
function toward(from: string, to: string, share: number): string {
  const part = (hex: string, i: number): number => parseInt(hex.replace("#", "").slice(i * 2, i * 2 + 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(part(from, i) + (part(to, i) - part(from, i)) * share).toString(16).padStart(2, "0")).join("")}`;
}
function theme(): void {
  const c = (name: string): string => look(name).replace("#", "");
  const surface = look("surface");
  const raised = look("raised");
  const line = look("line");
  const strong = look("line-strong");
  const accent = look("accent");
  monaco.editor.defineTheme(THEME, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "", foreground: c("fg") },
      { token: "comment", foreground: toward(look("faint"), look("surface"), 0.22).replace("#", "") },
      { token: "keyword", foreground: c("accent-text") },
      { token: "string", foreground: c("mark-text") },
      { token: "number", foreground: c("mark-text") },
      { token: "regexp", foreground: c("mark-text") },
      { token: "type", foreground: c("ok-text") },
      { token: "delimiter", foreground: c("muted") },
    ],
    colors: {
      "editor.background": surface,
      "editor.foreground": look("fg"),
      "editorLineNumber.foreground": `${look("faint")}99`,
      "editorLineNumber.activeForeground": look("fg"),
      "editor.lineHighlightBackground": raised,
      "editor.lineHighlightBorder": "#00000000",
      "editor.selectionBackground": `${look("accent-bg")}99`,
      "editor.inactiveSelectionBackground": `${look("accent-bg")}55`,
      "editor.selectionHighlightBackground": `${look("accent-bg")}44`,
      "editor.wordHighlightBackground": `${strong}66`,
      "editor.wordHighlightStrongBackground": `${strong}99`,
      "editor.findMatchBackground": `${look("mark")}77`,
      "editor.findMatchHighlightBackground": `${look("mark")}33`,
      "editorCursor.foreground": look("accent-text"),
      "editorIndentGuide.background1": line,
      "editorIndentGuide.activeBackground1": strong,
      // Brackets are told apart by where they stand, not by a colour each.
      ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`editorBracketHighlight.foreground${n}`, look("muted")])),
      "editorBracketMatch.background": `${look("accent-bg")}55`,
      "editorBracketMatch.border": "#00000000",
      "editorError.foreground": look("danger"),
      "editorWarning.foreground": look("mark"),
      "editorOverviewRuler.border": "#00000000",
      "editorGutter.background": surface,
      "editorStickyScroll.background": surface,
      "editorStickyScrollHover.background": raised,
      "editorWidget.background": raised,
      "editorWidget.border": strong,
      "editorWidget.foreground": look("fg"),
      "editorSuggestWidget.background": raised,
      "editorSuggestWidget.border": strong,
      "editorSuggestWidget.selectedBackground": look("hover"),
      "editorSuggestWidget.highlightForeground": look("accent-text"),
      "editorSuggestWidget.focusHighlightForeground": look("accent-text"),
      "editorHoverWidget.background": raised,
      "editorHoverWidget.border": strong,
      "input.background": look("well"),
      "input.border": strong,
      "inputOption.activeBackground": look("accent-soft"),
      "inputOption.activeBorder": accent,
      "inputOption.activeForeground": look("accent-text"),
      "list.hoverBackground": look("hover"),
      "list.activeSelectionBackground": look("hover"),
      "list.highlightForeground": look("accent-text"),
      "menu.background": raised,
      "menu.foreground": look("fg"),
      "menu.selectionBackground": look("hover"),
      "menu.separatorBackground": line,
      "scrollbar.shadow": "#00000000",
      "scrollbarSlider.background": `${strong}66`,
      "scrollbarSlider.hoverBackground": `${strong}aa`,
      "scrollbarSlider.activeBackground": `${strong}dd`,
      "textLink.foreground": look("accent-text"),
      focusBorder: accent,
    },
  });
}
theme();

export interface BenchListener {
  /** A file's text changed in the editor: it may no longer be what was last saved. */
  touched?(file: CodeFile): void;
  /** A file was saved: what it holds, to be built and played. */
  saved?(file: CodeFile, text: string): void;
  /** What is wrong in a file changed. */
  marked?(file: CodeFile, problems: readonly CodeProblem[]): void;
  /** The cursor moved. */
  moved?(line: number, column: number): void;
}

const uriOf = (file: CodeFile): monaco.Uri => monaco.Uri.parse(`file:///project/${file}`);
const root = document.createElement("div");
root.className = "ws-code-root";
const models = new Map<CodeFile, monaco.editor.ITextModel>();
const views = new Map<CodeFile, monaco.editor.ICodeEditorViewState | null>();
/** Each file's text as the page last had it from here, or gave it: a change that is neither came from elsewhere. */
const synced = new Map<CodeFile, string | undefined>();
const listeners = new Set<BenchListener>();
let editor: monaco.editor.IStandaloneCodeEditor | null = null;
let shown: CodeFile | null = null;
let project: string | null = null;
let outside = false;
let documentLib: { text: string; lib: monaco.IDisposable } | null = null;

function modelOf(file: CodeFile): monaco.editor.ITextModel {
  let model = models.get(file);
  if (model) return model;
  model = monaco.editor.createModel("", "typescript", uriOf(file));
  model.updateOptions({ tabSize: 2, insertSpaces: true });
  models.set(file, model);
  model.onDidChangeContent(() => {
    if (!outside) for (const l of listeners) l.touched?.(file);
  });
  return model;
}

/** Whether a file holds text that was typed and not yet saved. */
export function unsaved(file: CodeFile): boolean {
  return (models.get(file)?.getValue() ?? "") !== (synced.get(file) ?? "");
}

/**
 * Save a file (ADR 0135): hand over what it holds, to be built and played. Nothing typed reaches the board before
 * this. The keys for it are the ones every editor saves by.
 */
export function save(file: CodeFile): void {
  if (!unsaved(file)) return;
  const text = models.get(file)!.getValue();
  synced.set(file, text);
  for (const l of listeners) l.saved?.(file, text);
}

/** What is wrong in a file, as the checker and the build have marked it, top to bottom. */
export function problemsOf(file: CodeFile): CodeProblem[] {
  return monaco.editor
    .getModelMarkers({ resource: uriOf(file) })
    .filter((m) => m.severity >= monaco.MarkerSeverity.Warning)
    .sort((a, b) => a.startLineNumber - b.startLineNumber || a.startColumn - b.startColumn)
    .map((m) => ({ line: m.startLineNumber, column: m.startColumn, message: m.message.split("\n")[0]! }));
}
monaco.editor.onDidChangeMarkers((uris) => {
  for (const file of CODE_FILES) {
    if (!uris.some((u) => u.toString() === uriOf(file).toString())) continue;
    const problems = problemsOf(file);
    for (const l of listeners) l.marked?.(file, problems);
  }
});

/**
 * Give the bench a project's code files and its document as they stand. Text that was saved from here is left
 * alone, so what is typed since stays. Text from elsewhere (a discard, the agent) replaces what a file shows, as
 * one step that can be undone.
 */
export function load(id: string, texts: Readonly<Record<CodeFile, string | undefined>>, doc: string): void {
  const fresh = project !== id;
  if (fresh) {
    views.clear();
    project = id;
  }
  for (const file of CODE_FILES) {
    const text = texts[file];
    const model = modelOf(file);
    if (!fresh && text === synced.get(file)) continue;
    synced.set(file, text);
    if ((text ?? "") === model.getValue()) continue;
    outside = true;
    if (fresh || model.getValue() === "") model.setValue(text ?? "");
    else model.pushEditOperations([], [{ range: model.getFullModelRange(), text: text ?? "" }], () => null);
    outside = false;
  }
  // The document's import is typed as the document itself: JSON is a type literal as it stands.
  let shape = "object";
  try {
    JSON.parse(doc);
    shape = doc;
  } catch {
    /* a document that is not JSON is typed loosely until it is */
  }
  if (documentLib?.text !== shape) {
    documentLib?.lib.dispose();
    documentLib = { text: shape, lib: ts.typescriptDefaults.addExtraLib(`declare const document: ${shape};\nexport default document;\n`, "file:///project/puzzle.json.d.ts") };
  }
}

function made(): monaco.editor.IStandaloneCodeEditor {
  if (editor) return editor;
  editor = monaco.editor.create(root, {
    model: null,
    theme: THEME,
    fontSize: 12.5,
    lineHeight: 20,
    fontFamily: look("mono"),
    fontLigatures: false,
    padding: { top: 12, bottom: 12 },
    lineNumbersMinChars: 3,
    lineDecorationsWidth: 12,
    glyphMargin: false,
    folding: true,
    showFoldingControls: "mouseover",
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    smoothScrolling: true,
    automaticLayout: true,
    wordWrap: "on",
    wrappingIndent: "indent",
    renderLineHighlight: "line",
    renderLineHighlightOnlyWhenFocus: true,
    overviewRulerBorder: false,
    hideCursorInOverviewRuler: true,
    bracketPairColorization: { enabled: false },
    guides: { indentation: true, bracketPairs: false },
    cursorBlinking: "smooth",
    // Widgets stand over the page, so a hover or a list near the panel's edge is never cut by it.
    fixedOverflowWidgets: true,
    scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
    stickyScroll: { enabled: true, maxLineCount: 3 },
    quickSuggestionsDelay: 60,
    suggest: { showWords: false, preview: false },
    inlayHints: { enabled: "off" },
    unicodeHighlight: { ambiguousCharacters: false },
    links: false,
    contextmenu: true,
  });
  editor.onDidChangeCursorPosition((e) => {
    for (const l of listeners) l.moved?.(e.position.lineNumber, e.position.column);
  });
  // When the list of problems opens under the editor, the line being typed stays in sight.
  let height = 0;
  editor.onDidLayoutChange((e) => {
    const at = editor!.getPosition();
    if (e.height < height && at && editor!.hasTextFocus()) editor!.revealPosition(at);
    height = e.height;
  });
  // Save's keys save the file that is shown. The browser's own dialog never opens.
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => shown && save(shown));
  // The studio's typeface arrives after the page: the editor measures again once it has.
  void document.fonts?.ready.then(() => monaco.editor.remeasureFonts());
  return editor;
}

/** Stand the editor in a panel, on one file, where that file was left. */
export function show(host: HTMLElement, file: CodeFile): void {
  const ed = made();
  if (shown !== file || ed.getModel() !== modelOf(file)) {
    if (shown && ed.getModel()) views.set(shown, ed.saveViewState());
    ed.setModel(modelOf(file));
    const view = views.get(file);
    if (view) ed.restoreViewState(view);
    shown = file;
  }
  if (root.parentElement !== host) host.appendChild(root);
  ed.layout();
  const at = where();
  if (at) for (const l of listeners) l.moved?.(at.line, at.column);
}

/** Take the editor out of its panel. It keeps every file as it was, with what was typed and not saved. */
export function hide(): void {
  if (editor && shown) views.set(shown, editor.saveViewState());
  root.remove();
}

/** Mark where a build stopped, when it names a line: the checker's marks stand beside it. */
export function refused(file: CodeFile, why: string | null): void {
  const model = modelOf(file);
  const line = why === null ? null : lineOf(why);
  const marks: monaco.editor.IMarkerData[] =
    why !== null && line !== null && line <= model.getLineCount()
      ? [{ severity: monaco.MarkerSeverity.Error, message: why, startLineNumber: line, startColumn: model.getLineFirstNonWhitespaceColumn(line) || 1, endLineNumber: line, endColumn: model.getLineMaxColumn(line) }]
      : [];
  monaco.editor.setModelMarkers(model, "openseas-build", marks);
}

/** Go to a place in the file that is shown, and take the keys. */
export function reveal(line: number, column: number): void {
  if (!editor) return;
  editor.setPosition({ lineNumber: line, column });
  editor.revealLineInCenterIfOutsideViewport(line);
  editor.focus();
}

/** Where the cursor is in the file that is shown. */
export function where(): { line: number; column: number } | null {
  const at = editor?.getPosition();
  return at ? { line: at.lineNumber, column: at.column } : null;
}

export function focus(): void {
  editor?.focus();
}

/** Go to the first place the shown file holds a text, when it holds it. */
export function find(text: string): void {
  const at = editor?.getModel()?.findMatches(text, false, false, true, null, false, 1)[0];
  if (!editor || !at) return;
  editor.setSelection(at.range);
  editor.revealRangeInCenterIfOutsideViewport(at.range);
  editor.focus();
}

/** Lay the shown file out the way the checker would. */
export function format(): void {
  void editor?.getAction("editor.action.formatDocument")?.run();
  editor?.focus();
}

export function listen(listener: BenchListener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
