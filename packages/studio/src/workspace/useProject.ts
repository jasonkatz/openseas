import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WritableFile, PullRef } from "@openseas/protocol";
import { openProject, type Built, type BuiltBoard, type Project } from "@openseas/projects";
import { BUNDLED, boardFor, isBuilt, partsFor } from "./bundle.js";
import { dropCopy, keepCopy, useCanCopy, useCopies } from "./copies.js";
import { discardCopy, openCopy, saveCopy, writeFile, type Refusal } from "./service.js";

/**
 * Where a project's edits stand. Merged: nothing changed, it is what everyone opens. Saving: an edit is on
 * its way to the working copy. Saved: every edit is in the working copy. Here: edits are kept in this
 * browser only, as no working copy can be made. Failed: the last edit did not reach the working copy.
 */
export type EditState = "merged" | "saving" | "saved" | "here" | "failed";

/** How long an edit waits for the next before it is written: a value typed digit by digit is one commit. */
const SETTLE_MS = 700;
const KEY = (id: string): string => `openseas.workspace.${id}`;

function readHere(id: string): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(KEY(id));
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}
function writeHere(id: string, files: Record<string, string>): void {
  try {
    if (Object.keys(files).length === 0) window.localStorage.removeItem(KEY(id));
    else window.localStorage.setItem(KEY(id), JSON.stringify(files));
  } catch {
    /* private mode: the edits last as long as the page */
  }
}

export interface ProjectHandle {
  /**
   * The project as it stands with every edit, or null while its parts first load, or when there is no such project.
   * While an edit to its code is built it stays as it last stood, so the page never empties under a hand that is typing.
   */
  readonly project: Project | null;
  /** Its files with every edit, a moment ahead of the project while its code is built. */
  readonly files: Readonly<Record<string, string>> | null;
  readonly found: boolean | "loading";
  readonly state: EditState;
  /** Whether the person can keep a working copy at all. */
  readonly canCopy: boolean;
  readonly pull: PullRef | null;
  readonly unsaved: number;
  /** One control's edit: a file's whole new text, and a line saying what changed. */
  edit(file: WritableFile, text: string, summary: string): void;
  save(): Promise<PullRef | Refusal>;
  /** Throw every edit away: the working copy discarded, its pull request closed, and the project as merged again. */
  discard(): Promise<void>;
  /**
   * Read the working copy again from the service: the chat's agent has written to it (ADR 0137). An edit made
   * here that did not reach it while the agent held it is sent again, over what the agent wrote to that file.
   */
  refresh(): Promise<void>;
}

/**
 * One project, open (ADR 0102). It opens on the person's working copy when they have one, else on what is
 * merged. An edit shows at once and is written to the working copy as it is made, after a moment's settle:
 * the first makes the working copy. Without a service that keeps one, edits are kept in this browser.
 */
export function useProject(id: string): ProjectHandle {
  const copies = useCopies();
  const canCopy = useCanCopy() === true;
  const copy = copies.state === "ready" ? (copies.copies.get(id) ?? null) : null;
  const bundled = BUNDLED.get(id) ?? null;
  const [pending, setPending] = useState<Record<string, string>>(() => readHere(id));
  const [state, setState] = useState<EditState>(() => (Object.keys(readHere(id)).length > 0 ? "here" : "merged"));
  const [parts, setParts] = useState<{ source: string | undefined; doc: string | undefined; boardSource: string | undefined; built: Built; board: BuiltBoard | null } | null>(null);
  const queue = useRef<Record<string, { text: string; summary: string }>>({});
  const timer = useRef<number | null>(null);
  const writing = useRef<Promise<void>>(Promise.resolve());

  const base = copy?.files ?? bundled?.files ?? null;
  const files = useMemo(() => (base ? { ...base, ...pending } : null), [base, pending]);
  const source = files?.["parts.ts"];
  // A built parts file reads its document only to be run, so only an unbuilt one is built again when the document changes.
  const doc = isBuilt(source) ? undefined : files?.["puzzle.json"];

  const boardSource = files?.["board.ts"];

  useEffect(() => {
    let alive = true;
    void Promise.all([partsFor(source, doc ?? files?.["puzzle.json"]), boardFor(boardSource, files?.["puzzle.json"])]).then(([built, board]) => alive && setParts({ source, doc, boardSource, built, board }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, doc, boardSource]);

  const project = useMemo(
    () => (files && parts && parts.source === source && parts.doc === doc && parts.boardSource === boardSource ? openProject(id, files, "parts" in parts.built ? parts.built : null, "problem" in parts.built ? parts.built.problem : undefined, parts.board) : null),
    [id, files, parts, source, doc, boardSource],
  );
  // The last project that was built stands in for the one being built.
  const stood = useRef<Project | null>(null);
  if (project) stood.current = project;
  const found: boolean | "loading" = base ? true : copies.state === "loading" ? "loading" : false;

  // Once the working copy is known, edits kept in this browser go to it.
  const flush = useCallback(async (): Promise<void> => {
    const batch = queue.current;
    queue.current = {};
    if (Object.keys(batch).length === 0) return;
    if (!canCopy) {
      setState("here");
      return;
    }
    setState("saving");
    let current = copy;
    if (!current) {
      const made = await openCopy({ project: id });
      if (typeof made === "string") {
        queue.current = { ...batch, ...queue.current };
        return setState("failed");
      }
      current = made;
    }
    let last = current;
    for (const [file, { text, summary }] of Object.entries(batch)) {
      const wrote = await writeFile(id, file as WritableFile, text, summary);
      if (typeof wrote === "string") {
        queue.current = { ...batch, ...queue.current };
        return setState("failed");
      }
      last = wrote;
    }
    keepCopy(last);
    // What the working copy now holds is the base: an edit made since is still pending over it.
    setPending((p) => {
      const left = Object.fromEntries(Object.entries(p).filter(([file, text]) => last.files[file] !== text));
      writeHere(id, left);
      return left;
    });
    setState(Object.keys(queue.current).length > 0 ? "saving" : "saved");
  }, [canCopy, copy, id]);

  const schedule = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      writing.current = writing.current.then(flush);
    }, SETTLE_MS);
  }, [flush]);

  // Edits a browser kept from before are written once a working copy can be made.
  useEffect(() => {
    if (!canCopy || copies.state !== "ready") return;
    const kept = readHere(id);
    if (Object.keys(kept).length === 0) return;
    for (const [file, text] of Object.entries(kept)) queue.current[file] = { text, summary: `${file} kept in a browser` };
    schedule();
  }, [canCopy, copies.state, id, schedule]);

  const edit = useCallback(
    (file: WritableFile, text: string, summary: string) => {
      setPending((p) => {
        const next = { ...p, [file]: text };
        writeHere(id, next);
        return next;
      });
      const was = queue.current[file];
      // A value typed a digit at a time says what it became once: the last line for a thing wins.
      const lines = (was ? was.summary.split("; ") : []).filter((l) => l.split(":")[0] !== summary.split(":")[0]);
      queue.current[file] = { text, summary: [...lines, summary].join("; ") };
      setState(canCopy ? "saving" : "here");
      schedule();
    },
    [canCopy, id, schedule],
  );

  const save = useCallback(async (): Promise<PullRef | Refusal> => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
      writing.current = writing.current.then(flush);
    }
    await writing.current;
    const pull = await saveCopy(id);
    if (typeof pull !== "string" && copy) keepCopy({ ...copy, pull, unsaved: 0 });
    return pull;
  }, [copy, flush, id]);

  const discard = useCallback(async (): Promise<void> => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    queue.current = {};
    await writing.current;
    if (copy && (await discardCopy(id))) dropCopy(id);
    writeHere(id, {});
    setPending({});
    setState("merged");
  }, [copy, id]);

  const refresh = useCallback(async (): Promise<void> => {
    await writing.current;
    const now = await openCopy({ project: id });
    if (typeof now === "string") return;
    keepCopy(now);
    setPending((p) => {
      const left = Object.fromEntries(Object.entries(p).filter(([file, text]) => now.files[file] !== text));
      writeHere(id, left);
      return left;
    });
    if (Object.keys(queue.current).length > 0) schedule();
    else setState((s) => (s === "failed" ? "saved" : s));
  }, [id, schedule]);

  const shown: EditState = state === "merged" && copy ? "saved" : state;
  return { project: project ?? (files ? stood.current : null), files, found, state: shown, canCopy, pull: copy?.pull ?? null, unsaved: copy?.unsaved ?? 0, edit, save, discard, refresh };
}
