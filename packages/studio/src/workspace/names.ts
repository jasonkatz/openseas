import { useEffect, useMemo } from "react";
import { BUNDLED } from "./bundle.js";
import { useCopies } from "./copies.js";

/** A project's name as its words file has it, without opening the project. */
export function nameIn(id: string, files: Readonly<Record<string, string>>): string {
  try {
    const name = (JSON.parse(files["words.json"] ?? "{}") as { name?: unknown }).name;
    return typeof name === "string" && name !== "" ? name : id;
  } catch {
    return id;
  }
}

export interface Named {
  readonly id: string;
  readonly name: string;
  /** Whether the person has a working copy of it. */
  readonly yours: boolean;
  /** Its edits not yet in a pull request. */
  readonly unsaved: number;
}

/** Every project by name, the merged ones and the person's own copies, with none of them opened. */
export function useProjectNames(): readonly Named[] {
  const copies = useCopies();
  return useMemo(() => {
    const all = new Map<string, Named>();
    for (const [id, b] of BUNDLED) all.set(id, { id, name: nameIn(id, b.files), yours: false, unsaved: 0 });
    if (copies.state === "ready") for (const [id, c] of copies.copies) all.set(id, { id, name: nameIn(id, c.files), yours: true, unsaved: c.unsaved });
    return [...all.values()].sort((a, b) => a.id.localeCompare(b.id));
  }, [copies]);
}

/** The project last picked or opened, kept in the browser: home opens on it (ADR 0172). */
const PICKED_KEY = "openseas.workspace.picked";
export function readPicked(): string | null {
  try {
    return window.localStorage.getItem(PICKED_KEY);
  } catch {
    return null;
  }
}
export function writePicked(id: string): void {
  try {
    window.localStorage.setItem(PICKED_KEY, id);
  } catch {
    /* private mode: home opens on the first project */
  }
}

/** Ctrl K, or Command K: the key that switches project, wherever the page is. */
export function useSwitchKey(onPress: () => void): void {
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      onPress();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onPress]);
}
