// What Words reads of a text key and its text (ADR 0140, ADR 0162). Pure: no page is needed to ask.

/** The kinds of text key every puzzle shares, in the order Words lists them: a key's kind is what stands before its dot. */
export const TEXT_KINDS = ["puzzle", "stage", "piece", "callout", "reason", "stat", "gauge", "control", "other"] as const;
export type TextKind = (typeof TEXT_KINDS)[number];
export function textKind(key: string): TextKind {
  if (!key.includes(".")) return key === "name" || key === "how_to" ? "puzzle" : "other";
  const kind = key.slice(0, key.indexOf("."));
  if (kind === "event") return "callout";
  return (TEXT_KINDS as readonly string[]).includes(kind) && kind !== "puzzle" && kind !== "other" ? (kind as TextKind) : "other";
}

/** The values a text shows in braces that its key does not declare. */
export const strays = (text: string, declared: readonly string[] = []): string[] => [...new Set([...text.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)].map((m) => m[1]!))].filter((name) => !declared.includes(name));

/** A stretch of a text read against what it was when merged: kept, added since, or gone from it. */
export interface Run {
  readonly text: string;
  readonly is: "same" | "added" | "gone";
}
/** Past this many words on a side a text is compared by its two ends alone. */
const RUNS_MOST = 600;

/**
 * A text cut into runs against what it was, word by word (ADR 0175). The runs that are not `gone`, read in order, are
 * the text as it is now, and the runs that are not `added` are the text as it was.
 */
export function changedRuns(was: string, now: string): Run[] {
  const cut = (text: string): string[] => text.match(/\s+|[^\s]+/g) ?? [];
  const a = cut(was);
  const b = cut(now);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const [ma, mb] = [a.slice(head, a.length - tail), b.slice(head, b.length - tail)];
  const middle: Run[] = [];
  if (ma.length > RUNS_MOST || mb.length > RUNS_MOST) {
    if (ma.length > 0) middle.push({ text: ma.join(""), is: "gone" });
    if (mb.length > 0) middle.push({ text: mb.join(""), is: "added" });
  } else {
    // The longest run of words the two share, in order: what is in neither is what changed.
    const w = mb.length + 1;
    const long = new Uint16Array((ma.length + 1) * w);
    for (let i = ma.length - 1; i >= 0; i--) for (let j = mb.length - 1; j >= 0; j--) long[i * w + j] = ma[i] === mb[j] ? long[(i + 1) * w + j + 1]! + 1 : Math.max(long[(i + 1) * w + j]!, long[i * w + j + 1]!);
    let [i, j] = [0, 0];
    while (i < ma.length || j < mb.length) {
      if (i < ma.length && j < mb.length && ma[i] === mb[j]) middle.push({ text: ma[i++]!, is: "same" }), j++;
      else if (i < ma.length && (j === mb.length || long[(i + 1) * w + j]! >= long[i * w + j + 1]!)) middle.push({ text: ma[i++]!, is: "gone" });
      else middle.push({ text: mb[j++]!, is: "added" });
    }
  }
  const all: Run[] = [...a.slice(0, head).map((text) => ({ text, is: "same" as const })), ...middle, ...b.slice(b.length - tail).map((text) => ({ text, is: "same" as const }))];
  // A space between two words that both changed the same way changed with them, so a sentence is one mark and not a mark a word.
  for (let k = 1; k < all.length - 1; k++) {
    const [before, one, after] = [all[k - 1]!, all[k]!, all[k + 1]!];
    if (one.is === "same" && /^\s+$/.test(one.text) && before.is === "added" && after.is === "added" && !all.some((r) => r.is === "gone")) all[k] = { text: one.text, is: "added" };
  }
  const runs: Run[] = [];
  for (const run of all) {
    const last = runs[runs.length - 1];
    if (last && last.is === run.is) runs[runs.length - 1] = { text: last.text + run.text, is: run.is };
    else runs.push(run);
  }
  return runs;
}
