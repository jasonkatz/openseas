/**
 * A file's text cut into coloured runs, for reading it in Files (ADR 0170): the kinds the code editor's theme colours,
 * by a small scanner of its own, so a file is coloured without the editor being loaded. It reads JSON and TypeScript
 * well enough to colour them, and checks nothing.
 */
export type TokenKind = "plain" | "comment" | "string" | "key" | "number" | "keyword" | "type" | "mark";
export interface Token {
  readonly kind: TokenKind;
  readonly text: string;
}

const KEYWORDS = new Set(
  "as async await break case catch class const continue default delete do else enum export extends false finally for from function if implements import in instanceof interface let new null of readonly return satisfies static super switch this throw true try type typeof undefined var void while with yield".split(" "),
);
const TYPES = new Set("any boolean never number object string symbol unknown bigint".split(" "));

// In order: a comment, a string or template, a number, a word, then any one other character.
const SCAN = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|`(?:[^`\\]|\\[\s\S])*`?)|(-?\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|([A-Za-z_$][\w$]*)|(\s+)|([\s\S])/g;

/** The language a file is read as, by its name. Null is one that is not coloured. */
export const languageOf = (file: string): "json" | "ts" | null => (file.endsWith(".json") ? "json" : /\.[cm]?[jt]sx?$/.test(file) ? "ts" : null);

/** A file's text as runs, each of one kind. Joined, the runs are the text. */
export function tokensOf(text: string, language: "json" | "ts" | null): readonly Token[] {
  if (language === null) return [{ kind: "plain", text }];
  const out: Token[] = [];
  const push = (kind: TokenKind, s: string): void => {
    const last = out.at(-1);
    if (last && last.kind === kind) out[out.length - 1] = { kind, text: last.text + s };
    else out.push({ kind, text: s });
  };
  SCAN.lastIndex = 0;
  for (let m = SCAN.exec(text); m !== null; m = SCAN.exec(text)) {
    const [whole, comment, string, number, word, space] = m;
    if (comment !== undefined && language === "ts") push("comment", comment);
    else if (string !== undefined) {
      // In JSON a string before a colon is a key.
      const key = language === "json" && /^\s*:/.test(text.slice(SCAN.lastIndex));
      push(key ? "key" : "string", string);
    } else if (number !== undefined) push("number", number);
    else if (word !== undefined) push(language === "json" ? (word === "true" || word === "false" || word === "null" ? "keyword" : "plain") : KEYWORDS.has(word) ? "keyword" : TYPES.has(word) || /^[A-Z]/.test(word) ? "type" : "plain", word);
    else if (space !== undefined) push("plain", space);
    else if (comment !== undefined) {
      // JSON has no comments: a slash is a mark, and the rest is read again.
      push("mark", whole[0]!);
      SCAN.lastIndex = m.index + 1;
    } else push("mark", whole);
  }
  return out;
}

/** The runs cut into lines: each line is its own runs, with no newline in any. */
export function linesOf(tokens: readonly Token[]): readonly (readonly Token[])[] {
  const lines: Token[][] = [[]];
  for (const token of tokens) {
    const parts = token.text.split("\n");
    parts.forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part !== "") lines.at(-1)!.push({ kind: token.kind, text: part });
    });
  }
  return lines;
}
