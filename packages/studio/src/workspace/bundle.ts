import type { Composed, Part } from "@openseas/puzzle";
import { STARTER } from "@openseas/projects";

/**
 * Every merged project, found by reading the folders at build time (ADR 0102): each folder in `puzzles/`,
 * every file as text, and its parts loaded on demand. The stock starter too, which New may copy. So the
 * home list, playing and reading all work with the studio's service down. Nothing here names a puzzle.
 */
const texts = import.meta.glob<string>(["../../../../puzzles/*/*.json", "../../../../puzzles/*/*.ts", "../../../../puzzles/*/*.md", "../../../projects/starter/*.json", "../../../projects/starter/*.ts", "../../../projects/starter/*.md"], {
  query: "?raw",
  import: "default",
  eager: true,
});
const modules = import.meta.glob<{ default?: Composed }>(["../../../../puzzles/*/parts.ts", "../../../projects/starter/parts.ts"]);

/** A folder's id and a file's name, from where the glob found it. */
function placeOf(path: string): { id: string; file: string } {
  const parts = path.split("/");
  const file = parts.at(-1)!;
  const dir = parts.at(-2)!;
  return { id: dir, file };
}

export interface BundledProject {
  readonly id: string;
  readonly files: Readonly<Record<string, string>>;
}

const folders = new Map<string, Record<string, string>>();
for (const [path, text] of Object.entries(texts)) {
  const { id, file } = placeOf(path);
  if (!folders.has(id)) folders.set(id, {});
  folders.get(id)![file] = text;
}

/** The merged projects, by id, in order. A folder with no document is no project. */
export const BUNDLED: ReadonlyMap<string, BundledProject> = new Map(
  [...folders.entries()]
    .filter(([id, files]) => id !== STARTER && files["puzzle.json"] !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, files]) => [id, { id, files }]),
);

/** The stock starter's files. */
export const STARTER_FILES: Readonly<Record<string, string>> = folders.get(STARTER) ?? {};

/** Each built parts file, by its text. */
const built = new Map<string, () => Promise<{ default?: Composed }>>();
for (const [path, load] of Object.entries(modules)) {
  const { id } = placeOf(path);
  const source = folders.get(id)?.["parts.ts"];
  if (source !== undefined && !built.has(source)) built.set(source, load);
}

/**
 * The parts a parts file exports, loaded from the build. A working copy's parts file is matched to a built
 * one by its text: a copy whose parts file is unchanged plays on the parts it was copied with. One that
 * differs from every built file has no parts here until the service builds it (ADR 0102, an open point).
 */
export async function partsFor(source: string | undefined): Promise<readonly Part<any>[] | null> {
  const load = source === undefined ? undefined : built.get(source);
  if (!load) return null;
  return (await load()).default?.parts ?? null;
}

/** Whether a parts file's text is one the build has. */
export const isBuilt = (source: string | undefined): boolean => source !== undefined && built.has(source);
