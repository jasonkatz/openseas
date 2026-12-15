import type { ReactNode } from "react";
import { lexer, type Token, type Tokens } from "marked";

/**
 * A Markdown file drawn as a page (ADR 0170): read into blocks by `marked` and drawn as elements here, so nothing
 * in the file is ever set as markup. Raw HTML in it is shown as the text it is.
 */
const inline = (tokens: readonly Token[] | undefined, fallback = ""): ReactNode => {
  if (!tokens || tokens.length === 0) return fallback;
  return tokens.map((tk, i) => {
    const t = tk as Tokens.Generic;
    switch (t.type) {
      case "strong":
        return <strong key={i}>{inline(t.tokens, t.text)}</strong>;
      case "em":
        return <em key={i}>{inline(t.tokens, t.text)}</em>;
      case "del":
        return <del key={i}>{inline(t.tokens, t.text)}</del>;
      case "codespan":
        return (
          <code key={i} className="mono">
            {unescaped(t.text)}
          </code>
        );
      case "br":
        return <br key={i} />;
      case "link":
        // Only a web address is a link: anything else is read as its words.
        return /^https?:\/\//.test(String(t.href)) ? (
          <a key={i} href={String(t.href)} target="_blank" rel="noreferrer noopener">
            {inline(t.tokens, t.text)}
          </a>
        ) : (
          <span key={i}>{inline(t.tokens, t.text)}</span>
        );
      case "image":
        return <span key={i}>{t.text}</span>;
      case "text":
      case "escape":
        return <span key={i}>{t.tokens ? inline(t.tokens, t.text) : unescaped(t.text)}</span>;
      default:
        return <span key={i}>{t.raw}</span>;
    }
  });
};

/** `marked` escapes the text of a run for markup: here it is drawn as text, so it is read back. */
const unescaped = (s: string): string => s.replace(/&(amp|lt|gt|quot|#39);/g, (_, e: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" })[e]!);

const block = (tk: Token, i: number): ReactNode => {
  const t = tk as Tokens.Generic;
  switch (t.type) {
    case "heading": {
      const H = `h${Math.min(6, Math.max(1, Number(t.depth)))}` as "h1";
      return <H key={i}>{inline(t.tokens, t.text)}</H>;
    }
    case "paragraph":
      return <p key={i}>{inline(t.tokens, t.text)}</p>;
    case "text":
      return <p key={i}>{inline(t.tokens, t.text)}</p>;
    case "blockquote":
      return <blockquote key={i}>{(t.tokens ?? []).map(block)}</blockquote>;
    case "code":
      return (
        <pre key={i} className="mono">
          {t.text}
        </pre>
      );
    case "hr":
      return <hr key={i} />;
    case "list": {
      const L = t.ordered ? "ol" : "ul";
      return (
        <L key={i} {...(t.ordered && typeof t.start === "number" ? { start: t.start } : {})}>
          {(t.items as Tokens.ListItem[]).map((item, k) => (
            <li key={k}>{item.tokens.map((x, j) => (x.type === "text" ? <span key={j}>{inline((x as Tokens.Text).tokens, (x as Tokens.Text).text)}</span> : block(x, j)))}</li>
          ))}
        </L>
      );
    }
    case "table": {
      const table = t as unknown as Tokens.Table;
      return (
        <table key={i}>
          <thead>
            <tr>
              {table.header.map((cell, k) => (
                <th key={k}>{inline(cell.tokens, cell.text)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, k) => (
                  <td key={k}>{inline(cell.tokens, cell.text)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
    case "space":
      return null;
    default:
      return <p key={i}>{t.raw}</p>;
  }
};

export function Markdown({ text, testId }: { text: string; testId?: string }) {
  return (
    <article className="ws-md" data-testid={testId}>
      {lexer(text).map(block)}
    </article>
  );
}
