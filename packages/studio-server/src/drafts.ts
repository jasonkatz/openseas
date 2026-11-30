import { and, eq, sql } from "drizzle-orm";
import { type CreateDraft, type Draft, type SaveDraft } from "@openseas/protocol";
import { schema, type Db } from "./db/index.js";
import { newLinkId, sentNumbers } from "./links.js";

type Row = typeof schema.draft.$inferSelect;

export type DraftRow = Row;

/** A row as the site reads it. `behind` is not stored: it is read from the clone when drafts are listed. */
export const toDraft = (r: Row, behind = false): Draft => ({
  id: r.id,
  puzzle: r.puzzle as Draft["puzzle"],
  owner: r.owner,
  numbers: sentNumbers(r.numbers),
  revision: r.revision,
  save: { state: r.saveState, error: r.saveError, pull: r.pullNumber !== null && r.pullUrl !== null ? { number: r.pullNumber, url: r.pullUrl } : null, savedRevision: r.savedRevision, behind, edits: r.chatCommits > 0, detail: r.saveErrorDetail },
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

const ownerKey = (login: string): string => login.toLowerCase();
/** A draft of numbers, and never the row that stands for a working copy of a project (ADR 0137): the drafts' routes do not reach one. */
const isDraft = eq(schema.draft.kind, "draft");

/** An owner's open drafts, one puzzle's or all of them, most lately changed first. */
export async function draftRows(db: Db, login: string, puzzle?: string): Promise<Row[]> {
  const mine = and(eq(schema.draft.owner, ownerKey(login)), isDraft);
  return db
    .select()
    .from(schema.draft)
    .where(puzzle ? and(mine, eq(schema.draft.puzzle, puzzle)) : mine)
    .orderBy(sql`${schema.draft.updatedAt} desc`);
}

export async function listDrafts(db: Db, login: string, puzzle?: string): Promise<Draft[]> {
  return (await draftRows(db, login, puzzle)).map((r) => toDraft(r));
}

/** One of an owner's drafts, or null. */
export async function draftRow(db: Db, login: string, id: string): Promise<Row | null> {
  const [row] = await db.select().from(schema.draft).where(and(eq(schema.draft.id, id), eq(schema.draft.owner, ownerKey(login)), isDraft)).limit(1);
  return row ?? null;
}

const NO_NUMBERS: Row["numbers"] = { seed: null, overrides: {}, roundSeconds: null, paceSeconds: null, thresholds: null, words: { texts: {}, category: null }, look: { pieces: {}, cues: {} } };

/** The row that stands for an owner's working copy of a project, or null when its chat has never been spoken in. */
export async function copyRow(db: Db, login: string, project: string): Promise<Row | null> {
  const [row] = await db.select().from(schema.draft).where(and(eq(schema.draft.owner, ownerKey(login)), eq(schema.draft.puzzle, project), eq(schema.draft.kind, "copy"))).limit(1);
  return row ?? null;
}

/** That row, made at the first message to the working copy's chat: it names the copy's branch, and counts its turns. */
export async function ensureCopyRow(db: Db, login: string, project: string, branch: string): Promise<Row> {
  await db.insert(schema.draft).values({ id: newLinkId(), puzzle: project, kind: "copy", owner: ownerKey(login), numbers: NO_NUMBERS, branch }).onConflictDoNothing();
  return (await copyRow(db, login, project))!;
}

/** The working copy is gone: so is its row. Its chats are kept, with no working copy, as a draft's are (ADR 0060). */
export async function dropCopyRow(db: Db, login: string, project: string): Promise<void> {
  await db.delete(schema.draft).where(and(eq(schema.draft.owner, ownerKey(login)), eq(schema.draft.puzzle, project), eq(schema.draft.kind, "copy")));
}

/** Open a draft. Null when the owner already has one for the puzzle: there is one a puzzle (ADR 0042 decision 2). */
export async function createDraft(db: Db, login: string, input: CreateDraft): Promise<Draft | null> {
  const [row] = await db.insert(schema.draft).values({ id: newLinkId(), puzzle: input.puzzle, owner: ownerKey(login), numbers: input.numbers }).onConflictDoNothing().returning();
  return row ? toDraft(row) : null;
}

export type SaveResult = { ok: true; draft: Draft } | { ok: false; reason: "not_found" | "conflict" };

/** Save a draft's numbers over the revision the caller last saw. A draft saved since is left as it is. */
export async function saveDraft(db: Db, login: string, id: string, input: SaveDraft): Promise<SaveResult> {
  const mine = and(eq(schema.draft.id, id), eq(schema.draft.owner, ownerKey(login)), isDraft);
  const [row] = await db
    .update(schema.draft)
    .set({ numbers: input.numbers, revision: sql`${schema.draft.revision} + 1`, updatedAt: new Date() })
    .where(and(mine, eq(schema.draft.revision, input.revision)))
    .returning();
  if (row) return { ok: true, draft: toDraft(row) };
  const [there] = await db.select({ id: schema.draft.id }).from(schema.draft).where(mine).limit(1);
  return { ok: false, reason: there ? "conflict" : "not_found" };
}

/** Discard a draft: the row goes. False when the owner has no such draft. */
export async function discardDraft(db: Db, login: string, id: string): Promise<boolean> {
  const gone = await db.delete(schema.draft).where(and(eq(schema.draft.id, id), eq(schema.draft.owner, ownerKey(login)), isDraft)).returning({ id: schema.draft.id });
  return gone.length > 0;
}
