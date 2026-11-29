import type { Composed } from "@openseas/puzzle";
import { STARTER, buildParts, type Built } from "@openseas/projects";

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
 * The parts a parts file composes. One whose text is a built file's plays on the parts built with the
 * studio. Any other, as the code editor leaves it, is built here in the page against the document beside it
 * (ADR 0105), and says why when it cannot be.
 */
export async function partsFor(source: string | undefined, documentText: string | undefined): Promise<Built> {
  if (source === undefined) return { problem: "it has no parts.ts" };
  const load = built.get(source);
  if (load) {
    const parts = (await load()).default?.parts;
    return parts ? { parts } : { problem: "the parts file must export, as its default, what rules() returns" };
  }
  let document: unknown;
  try {
    document = JSON.parse(documentText ?? "");
  } catch {
    return { problem: "its parts cannot be built until its puzzle.json is JSON" };
  }
  return buildParts(source, document);
}

/** Whether a parts file's text is one the build has. */
export const isBuilt = (source: string | undefined): boolean => source !== undefined && built.has(source);
