// The folders on disk: every project in puzzles/, and the stock starter. For the one test, the commands and
// any host that reads the repository at build time.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PROJECT_FILES } from "@openseas/protocol";
import type { Composed } from "@openseas/puzzle";
import { STARTER, openProject, type Project } from "./project.js";

/** The folder every project is in. */
export const PROJECTS_DIR = fileURLToPath(new URL("../../../puzzles/", import.meta.url));
/** The stock starter's folder. It has a project's shape and is no project: nothing deals it. */
export const STARTER_DIR = fileURLToPath(new URL("../starter/", import.meta.url));

/** Every project's id: each folder in puzzles/ that holds a puzzle document. */
export const projectIds = (root = PROJECTS_DIR): string[] =>
  readdirSync(root)
    .filter((name) => statSync(join(root, name)).isDirectory() && existsSync(join(root, name, "puzzle.json")))
    .sort();

/** A folder's path: a project's, or the starter's. */
export const folderOf = (id: string, root = PROJECTS_DIR): string => (id === STARTER ? STARTER_DIR : join(root, id));

/** Every file in a folder, as text, by its name. */
export function filesOf(dir: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const name of readdirSync(dir).sort()) if (statSync(join(dir, name)).isFile()) files[name] = readFileSync(join(dir, name), "utf8");
  return files;
}

/** The names in a folder that are no project file: a folder holds its puzzle and nothing else. */
export const strayFiles = (files: Readonly<Record<string, string>>): string[] => Object.keys(files).filter((n) => !(PROJECT_FILES as readonly string[]).includes(n));

/** A project read from its folder, its parts loaded from its parts file. */
export async function loadProject(id: string, root = PROJECTS_DIR): Promise<Project> {
  const dir = folderOf(id, root);
  const module = (await import(pathToFileURL(join(dir, "parts.ts")).href)) as { default?: Composed };
  return openProject(id, filesOf(dir), module.default?.parts ?? null);
}
