import { WRITABLE_FILES, ProjectIdSchema, type WritableFile, type PullRef, type WorkingCopy } from "@openseas/protocol";
import type { Logger } from "../log.js";
import type { Forge } from "../save/forge.js";
import type { Repo } from "../save/repo.js";

/** Where every project's folder is, and where the stock starter's is, in the repository (ADR 0102). */
export const PROJECTS_DIR = "puzzles";
export const STARTER_DIR = "packages/projects/starter";

/** A request the workspace turns down, with the code the page shows. */
export class WorkspaceRefused extends Error {
  constructor(readonly code: "not_found" | "conflict" | "bad_request" | "nothing") {
    super(code);
  }
}

/**
 * The puzzle workspace's side of the service (ADR 0102). A person's work on a project is a working copy: a
 * branch that is theirs for that project, `workspace/<login>/<project>`, made at their first change. Every
 * edit a control makes is written to it as one commit, at once. Save pushes the branch and opens its draft
 * pull request, or brings the open one up to date. The workspace never marks one ready and never merges.
 *
 * Nothing is kept but git: the branch is the working copy, its commits are its history, and GitHub holds
 * its pull request. A copy of one project under a new id is a new folder on such a branch.
 */
export interface Workspace {
  /** The caller's working copies, every file of each folder as text. */
  list(login: string): Promise<WorkingCopy[]>;
  /** The caller's working copy of a project, made if they have none. `from` begins a new project as a copy of another, or of the starter. */
  open(login: string, project: string, from?: string): Promise<WorkingCopy>;
  /** One control's edit: a file's whole new text, written and committed. */
  write(login: string, project: string, file: WritableFile, text: string, summary?: string): Promise<WorkingCopy>;
  /** Push the working copy and open its draft pull request, or describe the open one again. */
  save(login: string, project: string): Promise<PullRef>;
  /** Close its pull request, and delete its branch here and on the remote. */
  discard(login: string, project: string): Promise<void>;
}

export interface WorkspaceOptions {
  repo: Repo;
  forge: Forge;
  /** The branch pull requests are opened against. */
  base: string;
  /** The studio site, for the project's address in a pull request's body. */
  studioOrigin: string;
  log: Logger;
}

/** A login as a branch may carry it. GitHub logins are letters, digits and dashes already. */
const who = (login: string): string => login.toLowerCase().replace(/[^a-z0-9-]/g, "-");
export const branchOf = (login: string, project: string): string => `workspace/${who(login)}/${project}`;
/** The worktree a working copy lives in, on the service's volume. */
export const treeOf = (login: string, project: string): string => `workspace--${who(login)}--${project}`;
const folder = (project: string): string => `${PROJECTS_DIR}/${project}`;

export function createWorkspace(o: WorkspaceOptions): Workspace {
  const { repo, forge, log } = o;
  /** Where each copy began, for a copy made by this process. A copy's first commit says it too. */
  const began = new Map<string, string>();

  const idOf = (project: string): string => {
    if (!ProjectIdSchema.safeParse(project).success) throw new WorkspaceRefused("bad_request");
    return project;
  };

  async function copyOf(login: string, project: string): Promise<WorkingCopy> {
    const tree = treeOf(login, project);
    const branch = branchOf(login, project);
    const files: Record<string, string> = {};
    for (const name of await repo.list(tree, folder(project))) files[name] = await repo.read(tree, `${folder(project)}/${name}`);
    let pull: PullRef | null = null;
    try {
      pull = await forge.findPull(branch);
    } catch (err) {
      log.warn({ err, branch }, "could not ask GitHub for a working copy's pull request");
    }
    return { project, branch, files, from: began.get(branch) ?? null, pull, unsaved: await repo.unpushed(tree, branch) };
  }

  const ensure = async (login: string, project: string): Promise<string> => {
    await repo.ready();
    const tree = treeOf(login, project);
    if (!repo.hasWorktree(tree)) {
      await repo.fetchBase(60_000);
      await repo.worktree(tree, branchOf(login, project));
    }
    return tree;
  };

  return {
    async list(login) {
      const prefix = `workspace/${who(login)}/`;
      const copies: WorkingCopy[] = [];
      for (const branch of await repo.branches(prefix)) {
        const project = branch.slice(prefix.length);
        if (!ProjectIdSchema.safeParse(project).success) continue;
        await ensure(login, project);
        copies.push(await copyOf(login, project));
      }
      return copies;
    },

    async open(login, raw, from) {
      const project = idOf(raw);
      await repo.ready();
      await repo.fetchBase(60_000);
      const branch = branchOf(login, project);
      const has = (await repo.branches(branch)).includes(branch);
      const merged = await repo.baseFolder(folder(project));
      if (from === undefined) {
        // An existing project: the working copy starts from what is merged.
        if (!has && !merged) throw new WorkspaceRefused("not_found");
        await ensure(login, project);
        return copyOf(login, project);
      }
      // A new project, as a copy: its id must be free, on the base branch and among the caller's copies.
      if (merged || has) throw new WorkspaceRefused("conflict");
      const source = from === "starter" ? await repo.baseFolder(STARTER_DIR) : await repo.baseFolder(folder(idOf(from)));
      if (!source) throw new WorkspaceRefused("not_found");
      const tree = await ensure(login, project);
      for (const [name, text] of Object.entries(copied(source, project))) await repo.write(tree, `${folder(project)}/${name}`, text);
      await repo.commit(tree, `Start ${project} as a copy of ${from === "starter" ? "the stock starter" : from}`);
      began.set(branch, from);
      log.info({ login, project, from }, "project started as a copy");
      return copyOf(login, project);
    },

    async write(login, raw, file, text, summary) {
      const project = idOf(raw);
      if (!(WRITABLE_FILES as readonly string[]).includes(file)) throw new WorkspaceRefused("bad_request");
      if (file.endsWith(".json")) {
        try {
          JSON.parse(text);
        } catch {
          throw new WorkspaceRefused("bad_request");
        }
      }
      const branch = branchOf(login, project);
      if (!(await repo.branches(branch)).includes(branch)) throw new WorkspaceRefused("not_found");
      const tree = await ensure(login, project);
      await repo.write(tree, `${folder(project)}/${file}`, text);
      await repo.commit(tree, summary ? `Edit ${project}: ${summary}` : `Edit ${project}'s ${file}`);
      return copyOf(login, project);
    },

    async save(login, raw) {
      const project = idOf(raw);
      const branch = branchOf(login, project);
      if (!(await repo.branches(branch)).includes(branch)) throw new WorkspaceRefused("not_found");
      const tree = await ensure(login, project);
      if ((await repo.ahead(tree)) === 0) throw new WorkspaceRefused("nothing");
      await repo.push(tree, branch);
      const title = `Change ${project} from the workspace`;
      const body = pullBody({ project, login, files: await repo.files(tree), address: `${o.studioOrigin.replace(/\/$/, "")}/projects/${project}` });
      const open = await forge.findPull(branch);
      if (open) {
        await forge.describePull(open.number, title, body);
        return open;
      }
      const pull = await forge.openPull({ head: branch, base: o.base, title, body });
      log.info({ login, project, pull: pull.number }, "working copy saved to a draft pull request");
      return pull;
    },

    async discard(login, raw) {
      const project = idOf(raw);
      const branch = branchOf(login, project);
      const open = await forge.findPull(branch).catch(() => null);
      if (open) await forge.closePull(open.number).catch((err: unknown) => log.warn({ err, branch }, "could not close a discarded working copy's pull request"));
      await repo.remove(treeOf(login, project), branch, true);
      began.delete(branch);
    },
  };
}

/** A project's files copied under a new id: its document renamed, and no witness rounds, which were recorded for the project it was copied from. */
export function copied(files: Readonly<Record<string, string>>, project: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, text] of Object.entries(files)) {
    if (name.includes("/") || name === "witness.json") continue;
    out[name] = name === "puzzle.json" ? `${JSON.stringify({ ...(JSON.parse(text) as object), id: project }, null, 2)}\n` : text;
  }
  return out;
}

/** The body of a working copy's pull request: who saved it, what it changes, where to open it, and what is left. */
export function pullBody(o: { project: string; login: string; files: readonly string[]; address: string }): string {
  const files = o.files.map((f) => `- \`${f}\``).join("\n") || "No file differs from the base branch.";
  return [
    `Saved from the puzzle workspace by [${o.login}](https://github.com/${o.login}).`,
    `Files this working copy changes:\n\n${files}`,
    `Open it in the workspace: ${o.address} (the address shows what is merged until this is; each Save brings this pull request up to date).`,
    "This pull request is a draft, and the workspace leaves it there. Whoever takes it on finishes it by the `puzzles` skill's \"Changing a puzzle\" before marking it ready: the project's design file, and the one test over every folder (`pnpm --filter @openseas/projects test`).",
  ].join("\n\n");
}
