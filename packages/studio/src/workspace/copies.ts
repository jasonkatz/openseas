import { useEffect, useSyncExternalStore } from "react";
import type { WorkingCopy } from "@openseas/protocol";
import { useMe } from "../service/me.js";
import { listCopies } from "./service.js";

/**
 * The signed-in person's working copies, one answer for the whole site (ADR 0101): the home list marks
 * the projects they have one of, and a project's page opens on its copy. Off when the service keeps none.
 */
export type Copies = { state: "off" } | { state: "loading" } | { state: "ready"; copies: ReadonlyMap<string, WorkingCopy> };

let copies: Copies = { state: "loading" };
let asked = false;
const listeners = new Set<() => void>();
const set = (next: Copies): void => {
  copies = next;
  for (const l of listeners) l();
};
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** A copy the service has just answered with: put in the list as it now stands. */
export function keepCopy(copy: WorkingCopy): void {
  const now = copies.state === "ready" ? new Map(copies.copies) : new Map<string, WorkingCopy>();
  now.set(copy.project, copy);
  set({ state: "ready", copies: now });
}
export function dropCopy(project: string): void {
  if (copies.state !== "ready") return;
  const now = new Map(copies.copies);
  now.delete(project);
  set({ state: "ready", copies: now });
}

/** Whether this person can keep a working copy: signed in, and a service that keeps them. */
export function useCanCopy(): boolean | "loading" {
  const me = useMe();
  if (me === "loading") return "loading";
  return Boolean(me?.login && me.workspace);
}

export function useCopies(): Copies {
  const can = useCanCopy();
  useEffect(() => {
    if (can !== true || asked) return;
    asked = true;
    void listCopies().then((list) => set(list ? { state: "ready", copies: new Map(list.map((c) => [c.project, c])) } : { state: "off" }));
  }, [can]);
  const value = useSyncExternalStore(subscribe, () => copies);
  if (can === "loading") return { state: "loading" };
  return can ? value : { state: "off" };
}
