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
