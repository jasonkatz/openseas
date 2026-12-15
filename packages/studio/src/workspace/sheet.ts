import { numbersOf } from "@openseas/projects";
import { majorOf, minorOf, type Document } from "@openseas/puzzle";

/**
 * The project's own sheet (ADR 0159): its mechanic, its version and its history. A change to the document that is not
 * wording owes the version a minor and the history a line (ADR 0079, ADR 0143). The sheet says so, and the line typed
 * there is what raises the version. A kept round that no longer replays owes a major, which Checks says and the sheet
 * does not work out.
 */

export interface Owed {
  /** The version as merged. */
  readonly was: string;
  /** Whether the document has changed in more than wording since. */
  readonly owes: boolean;
  /** Whether the version is already raised from what is merged. */
  readonly raised: boolean;
  /** The version the change takes: the one it was raised to, or the next minor. */
  readonly next: string;
  /** The line the history keeps for it, where one is written. */
  readonly line: string;
}

/** What a working copy owes its version, beside what is merged. Null for a project with nothing merged. */
export function versionOwed(merged: Document | null, doc: Document): Owed | null {
  if (!merged) return null;
  const was = merged.version;
  const raised = doc.version !== was;
  const next = raised ? doc.version : `${majorOf(was)}.${minorOf(was) + 1}`;
  return { was, owes: JSON.stringify(numbersOf(merged)) !== JSON.stringify(numbersOf(doc)), raised, next, line: raised ? (doc.history.find((h) => h.version === doc.version)?.description ?? "") : "" };
}

/** The mechanic in one plain line. Wording: it raises no version. */
export const withMechanic = (doc: Document, mechanic: string): Document => (doc.mechanic === mechanic ? doc : { ...doc, mechanic });

/**
 * The document with the line its history keeps for this change. A line written raises the version to what the change
 * takes, and stands last in the history; a line emptied puts the version and the history back as merged.
 */
export function withHistoryLine(merged: Document, doc: Document, line: string): Document {
  const owed = versionOwed(merged, doc)!;
  const text = line.trim();
  if (text === owed.line) return doc;
  if (text === "") return { ...doc, version: merged.version, history: merged.history };
  return { ...doc, version: owed.next, history: [...merged.history.filter((h) => h.version !== owed.next), { version: owed.next, description: text }] };
}
