import { useMemo, useState } from "react";
import { t } from "@openseas/boards";
import { filesInOrder } from "./code/files.js";
import { languageOf, linesOf, tokensOf } from "./code/tokens.js";
import { Markdown } from "./Markdown.jsx";

/**
 * Files (ADR 0169): every file that makes the project, as it will be saved, read and never edited here. The list is
 * the folder; the file picked is shown whole beside it, with its lines numbered, and copied by one button. What is
 * changed from what is merged carries the mark a chapter does.
 */
export function FilesPanel({ files, merged }: { files: Readonly<Record<string, string>>; merged: Readonly<Record<string, string>> | null }) {
  const names = filesInOrder(files);
  const [picked, setPicked] = useState<string>("puzzle.json");
  const [copied, setCopied] = useState<string | null>(null);
  const file = names.includes(picked) ? picked : (names[0] ?? "");
  const text = files[file] ?? "";
  // A Markdown file is drawn as the page it writes, or read as its source by a switch; any other is coloured as the code editor colours it.
  const prose = file.endsWith(".md");
  const [source, setSource] = useState(false);
  const lines = useMemo(() => linesOf(tokensOf(text.replace(/\n$/, ""), languageOf(file))), [text, file]);
  const copy = (): void => {
    void navigator.clipboard
      .writeText(text)
      .then(() => setCopied(file))
      .catch(() => undefined);
  };
  return (
    <div className="ws-files" data-testid="ws-files">
      <ul className="fl-list" role="tablist" aria-orientation="vertical" aria-label={t("workspace.chapter.files")}>
        {names.map((name) => (
          <li key={name}>
            <button type="button" role="tab" className="fl-row" aria-selected={name === file} onClick={() => setPicked(name)} data-testid={`fl-file-${name}`}>
              <span className="mono">{name}</span>
              {merged !== null && merged[name] !== files[name] && <i className="rail-dot" title={t("workspace.chapter.changed")} data-testid={`fl-dot-${name}`} />}
              <small>{t("workspace.files.lines", { count: (files[name] ?? "").replace(/\n$/, "").split("\n").length })}</small>
            </button>
          </li>
        ))}
      </ul>
      <section className="fl-main" role="tabpanel" aria-label={file}>
        <div className="fl-bar">
          <span className="mono fl-name" data-testid="fl-name">
            {file}
          </span>
          <span className="fl-tag">{t("workspace.files.read_only")}</span>
          {prose && (
            <span className="ch-switch fl-as" role="tablist" aria-label={t("workspace.files.shown_as")}>
              <button type="button" role="tab" aria-selected={!source} onClick={() => setSource(false)} data-testid="fl-as-page">
                {t("workspace.files.as_page")}
              </button>
              <button type="button" role="tab" aria-selected={source} onClick={() => setSource(true)} data-testid="fl-as-source">
                {t("workspace.files.as_source")}
              </button>
            </span>
          )}
          <button type="button" className="btn btn-mini btn-quiet fl-copy" onClick={copy} data-testid="fl-copy">
            <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={copied === file ? "M5 12.5l4.5 4.5L19 7.5" : "M9 9h10v11H9zM5 15V4h10"} />
            </svg>
            {copied === file ? t("workspace.checks.copied") : t("workspace.checks.copy")}
          </button>
        </div>
        {prose && !source ? (
          <div className="fl-page" tabIndex={0}>
            <Markdown text={text} testId="fl-page" />
          </div>
        ) : (
          <pre className="fl-text mono" tabIndex={0} data-testid="fl-text" data-language={languageOf(file) ?? ""}>
            {lines.map((line, i) => (
              <span key={i} className="fl-line">
                <i aria-hidden="true">{i + 1}</i>
                {line.map((token, k) => (token.kind === "plain" ? token.text : <span key={k} className={`tk-${token.kind}`}>{token.text}</span>))}
                {"\n"}
              </span>
            ))}
          </pre>
        )}
      </section>
    </div>
  );
}
