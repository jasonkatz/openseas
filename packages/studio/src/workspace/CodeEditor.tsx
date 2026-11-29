import { useEffect, useRef, useState } from "react";
import * as monaco from "monaco-editor/esm/vs/editor/editor.api.js";
import "monaco-editor/esm/vs/language/typescript/monaco.contribution.js";
import "monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution.js";
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker.js?worker";
import TsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker.js?worker";
import { t } from "@openseas/boards";

/**
 * The code editor (ADR 0105): one file, a project's parts file, typed against the puzzle engine as it is
 * built into this studio. What it types is sent as an edit once the typing settles, built in the page, and
 * played at once. It is loaded only when the Code mode is opened.
 */

(self as unknown as { MonacoEnvironment: monaco.Environment }).MonacoEnvironment = {
  getWorker: (_id, label) => (label === "typescript" || label === "javascript" ? new TsWorker() : new EditorWorker()),
};

/** The puzzle engine's own source, which is its types: a parts file is checked against exactly what runs it. */
const ENGINE = import.meta.glob<string>("../../../puzzle/src/**/*.ts", { query: "?raw", import: "default", eager: true });

const ts = monaco.languages.typescript;
let readied = false;
function ready(): void {
  if (readied) return;
  readied = true;
  ts.typescriptDefaults.setCompilerOptions({
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.NodeJs,
    strict: true,
    noEmit: true,
    allowNonTsExtensions: true,
    // A rule has no page to reach: the browser's own types are left out, so `window` is an error here too.
    lib: ["es2022"],
  });
  ts.typescriptDefaults.setDiagnosticsOptions({ noSemanticValidation: false, noSyntaxValidation: false });
  for (const [path, text] of Object.entries(ENGINE)) {
    const rel = path.split("/puzzle/src/")[1]!;
    ts.typescriptDefaults.addExtraLib(text, `file:///node_modules/@openseas/puzzle/src/${rel}`);
  }
  ts.typescriptDefaults.addExtraLib('export * from "./src/index.js";\n', "file:///node_modules/@openseas/puzzle/index.ts");
}

/** How long the typing rests before what was typed is built and played. */
const REST_MS = 600;

export interface CodeEditorProps {
  /** The parts file as the project now holds it. */
  readonly source: string;
  /** The puzzle document beside it, so its import is typed. */
  readonly document: string;
  /** What was typed, once the typing rests. */
  onChange(text: string): void;
}

export default function CodeEditor({ source, document: doc, onChange }: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const changed = useRef(onChange);
  changed.current = onChange;
  const [problems, setProblems] = useState<monaco.editor.IMarker[]>([]);

  useEffect(() => {
    ready();
    const uri = monaco.Uri.parse("file:///project/parts.ts");
    const model = monaco.editor.getModel(uri) ?? monaco.editor.createModel(source, "typescript", uri);
    model.setValue(source);
    const ed = monaco.editor.create(host.current!, {
      model,
      theme: window.matchMedia("(prefers-color-scheme: dark)").matches ? "vs-dark" : "vs",
      minimap: { enabled: false },
      fontSize: 13,
      lineNumbersMinChars: 3,
      scrollBeyondLastLine: false,
      automaticLayout: true,
      tabSize: 2,
      wordWrap: "on",
    });
    editor.current = ed;
    let timer: number | null = null;
    const typed = model.onDidChangeContent(() => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        changed.current(model.getValue());
      }, REST_MS);
    });
    const marked = monaco.editor.onDidChangeMarkers((uris) => {
      if (uris.some((u) => u.toString() === uri.toString())) setProblems(monaco.editor.getModelMarkers({ resource: uri }).filter((m) => m.severity >= monaco.MarkerSeverity.Warning));
    });
    return () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        changed.current(model.getValue());
      }
      typed.dispose();
      marked.dispose();
      ed.dispose();
      model.dispose();
    };
    // The editor is made once; a later change to the file from elsewhere is taken below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A change that did not come from the editor, such as Discard, replaces what it shows.
  useEffect(() => {
    const model = editor.current?.getModel();
    if (model && model.getValue() !== source) model.setValue(source);
  }, [source]);
  // The document's import is typed as the document itself: JSON is a type literal as it stands.
  useEffect(() => {
    let shape = "object";
    try {
      JSON.parse(doc);
      shape = doc;
    } catch {
      /* a document that is not JSON is typed loosely until it is */
    }
    const lib = ts.typescriptDefaults.addExtraLib(`declare const document: ${shape};\nexport default document;\n`, "file:///project/puzzle.json.d.ts");
    return () => lib.dispose();
  }, [doc]);

  return (
    <div className="ws-code-editor">
      <div className="ws-code-host" ref={host} data-testid="code-editor" />
      <p className={`ws-says ${problems.length > 0 ? "ws-wrong" : ""}`} data-testid="code-problems" data-count={problems.length}>
        {problems.length === 0 ? t("workspace.code_clean") : t("workspace.code_problems", { count: problems.length })}
      </p>
      {problems.length > 0 && (
        <ul className="ws-lacks ws-code-problems">
          {problems.slice(0, 8).map((m) => (
            <li key={`${m.startLineNumber}:${m.startColumn}:${m.message}`}>
              <button type="button" className="ws-linkish" onClick={() => editor.current?.revealLineInCenter(m.startLineNumber) ?? editor.current?.setPosition({ lineNumber: m.startLineNumber, column: m.startColumn })}>
                {t("workspace.code_line", { line: m.startLineNumber })}
              </button>{" "}
              {m.message.split("\n")[0]}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
