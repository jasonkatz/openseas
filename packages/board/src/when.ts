// A document's condition, read on a board (packages/puzzle/src/when.ts is the rules' reader of the same words). The
// board SDK takes no runtime dependency, so it reads the one short comparison itself: two sides, each a whole
// number, a setting's id or a field of the event, where places count as how many there are.
import type { Settings } from "@openseas/puzzle";

const SHAPE = /^\s*([A-Za-z_]\w*(?:\.length)?|-?\d+)\s*(>=|<=|==|!=|>|<)\s*([A-Za-z_]\w*(?:\.length)?|-?\d+)\s*$/;

/** A field or a setting as a number: places by their count, a flag as 1 or 0. Null where there is none to read. */
export function amount(name: string, fields: Readonly<Record<string, unknown>>, settings: Settings): number | null {
  if (/^-?\d+$/.test(name)) return Number(name);
  const key = name.replace(/\.length$/, "");
  const v = key in fields ? fields[key] : settings[key];
  if (Array.isArray(v)) return v.length;
  if (typeof v === "boolean") return v ? 1 : 0;
  return typeof v === "number" ? v : null;
}

/** Whether an event meets a condition. One a board cannot read is not met: a board never stops a round over it. */
export function holds(when: string, fields: Readonly<Record<string, unknown>>, settings: Settings): boolean {
  const m = SHAPE.exec(when);
  if (!m) return false;
  const [a, b] = [amount(m[1]!, fields, settings), amount(m[3]!, fields, settings)];
  if (a === null || b === null) return false;
  switch (m[2]) {
    case ">=": return a >= b;
    case ">": return a > b;
    case "<=": return a <= b;
    case "<": return a < b;
    case "==": return a === b;
    default: return a !== b;
  }
}
