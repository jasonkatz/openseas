// What a change to a project owes its version (ADR 0079, ADR 0143): a project as it is merged, beside the same
// project as a change leaves it. Nothing here reads a disk or a repository: a script hands both in.
import { majorOf, minorOf, witnessProblem, type Composed, type Document, type Witness } from "@openseas/puzzle";

/** A project as it stood before a change: its document and the witness rounds it kept. */
export interface Before {
  readonly document: Document;
  readonly witnesses: readonly Witness[];
}

/** The keys of a document that are wording, or the version's own: a change to one raises nothing. */
const WORDING = new Set(["description", "label", "mechanic", "rule", "history", "version", "texts"]);

/** A document with its wording taken out: what is left is what a round or a judgement can turn on. */
export function numbersOf(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(numbersOf);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !WORDING.has(key))
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, v]) => [key, numbersOf(v)]),
  );
}

/**
 * What a change owes the project's version, or nothing. The major rises when a round kept before the change no
 * longer replays to the read recorded for it, and the minor goes back to 0. The minor rises when anything else in
 * the document that is not wording has changed. A version never falls.
 */
export function versionProblem(before: Before, after: Composed): string | null {
  const was = before.document.version;
  const is = after.document.version;
  const [wasMajor, wasMinor, major, minor] = [majorOf(was), minorOf(was), majorOf(is), minorOf(is)];
  if (![major, minor].every((n) => Number.isInteger(n) && n >= 0)) return `its version ${is} is not written major.minor`;
  if (major < wasMajor || (major === wasMajor && minor < wasMinor)) return `its version fell from ${was} to ${is}: a version only rises`;
  if (major > wasMajor) return minor === 0 ? null : `its major rose from ${was}, so its minor goes back to 0: ${major}.0, not ${is}`;
  // A round kept before versions were stamped was recorded on the version the document then had. The tier it was
  // judged at is not held: tier starts move no stored round, and owe a minor like any other number.
  const moved = before.witnesses.map((w) => witnessProblem(after, { ...w, version: w.version ?? was }, { judged: false })).find((wrong) => wrong !== null);
  if (moved) return `${moved}. A stored round would replay differently, so its major rises: ${wasMajor + 1}.0, with a line in its history`;
  if (minor > wasMinor) return null;
  if (JSON.stringify(numbersOf(before.document)) !== JSON.stringify(numbersOf(after.document))) return `its document changed and its version is still ${was}: its minor rises, to ${wasMajor}.${wasMinor + 1}, with a line in its history`;
  return null;
}
