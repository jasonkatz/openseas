import { useEffect, useMemo, useRef, useState } from "react";
import { GRID_CELL, paintGrid, t } from "@openseas/boards";
import { STARTER, nameOf, openProject, type Built, type Composition, type Project } from "@openseas/projects";
import { ProjectIdSchema, type WorkingCopy } from "@openseas/protocol";
import { read, start } from "@openseas/puzzle";
import { Link, useRoute } from "../router.jsx";
import { useMe } from "../service/me.js";
import { signInUrl } from "../service/client.js";
import { BUNDLED, STARTER_FILES, partsFor } from "./bundle.js";

/** The parts and the reason, as openProject takes them. */
const opened = (b: Built): [Composition | null, string | undefined] => ("parts" in b ? [b, undefined] : [null, b.problem]);
import { keepCopy, useCanCopy, useCopies } from "./copies.js";
import { openCopy } from "./service.js";

/** A picture of a project's board: its first deal, on a fixed seed, painted as a player sees it. */
function Thumb({ project }: { project: Project }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvas.current || !project.composed || project.document?.board.shape !== "grid") return;
    try {
      const { board, ground } = read(start(project.composed, { seed: "thumb" }));
      const el = canvas.current;
      el.width = (board[0]?.length ?? 1) * GRID_CELL * 2;
      el.height = board.length * GRID_CELL * 2;
      el.style.aspectRatio = `${board[0]?.length ?? 1} / ${board.length}`;
      paintGrid(el, board, project.skin.pieces, null, {}, ground, project.skin.terrain);
    } catch {
      /* a project that cannot deal shows no picture */
    }
  }, [project]);
  return <canvas ref={canvas} className="ws-thumb" width={180} height={180} aria-hidden="true" />;
}

/** Every project, merged ones and the person's own copies, each opened with the parts its parts file has. */
function useProjects(copies: ReadonlyMap<string, WorkingCopy>): Project[] | null {
  const sources = useMemo(() => {
    const all = new Map<string, Readonly<Record<string, string>>>();
    for (const [id, b] of BUNDLED) all.set(id, b.files);
    for (const [id, c] of copies) all.set(id, c.files);
    return [...all.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [copies]);
  const [projects, setProjects] = useState<Project[] | null>(null);
  useEffect(() => {
    let alive = true;
    void Promise.all(sources.map(async ([id, files]) => openProject(id, files, ...opened(await partsFor(files["parts.ts"], files["puzzle.json"]))))).then((p) => alive && setProjects(p));
    return () => {
      alive = false;
    };
  }, [sources]);
  return projects;
}

/** New and Duplicate are one action with a different source: a copy under a new id, on a working copy of its own. */
function NewProject({ sources, from, onClose }: { sources: readonly { id: string; name: string }[]; from: string; onClose(): void }) {
  const { navigate } = useRoute();
  const [id, setId] = useState("");
  const [source, setSource] = useState(from);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const valid = ProjectIdSchema.safeParse(id).success;
  const taken = sources.some((s) => s.id === id) || id === STARTER;
  const create = async (): Promise<void> => {
    setBusy(true);
    const made = await openCopy({ project: id, from: source });
    setBusy(false);
    if (typeof made === "string") return setError(t(`workspace.new_failed.${made}`));
    keepCopy(made);
    navigate(`/projects/${made.project}`);
  };
  return (
    <form
      className="ws-new"
      data-testid="ws-new-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !taken && !busy) void create();
      }}
    >
      <label className="ws-control">
        <span className="ws-control-label">{t("workspace.new_id")}</span>
        <input value={id} autoFocus onChange={(e) => setId(e.target.value.trim())} placeholder="my-puzzle" data-testid="ws-new-id" />
        <span className={id && (!valid || taken) ? "ws-wrong" : "ws-says"}>{id && !valid ? t("workspace.new_id_bad") : taken ? t("workspace.new_id_taken") : t("workspace.new_id_note")}</span>
      </label>
      <label className="ws-control">
        <span className="ws-control-label">{t("workspace.new_from")}</span>
        <select value={source} onChange={(e) => setSource(e.target.value)} data-testid="ws-new-from">
          <option value={STARTER}>{t("workspace.starter")}</option>
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p className="ws-wrong" data-testid="ws-new-error">
          {error}
        </p>
      )}
      <div className="ws-actions">
        <button type="submit" className="btn btn-mini btn-primary" disabled={!valid || taken || busy} data-testid="ws-new-create">
          {t("workspace.new_create")}
        </button>
        <button type="button" className="btn btn-mini btn-quiet" onClick={onClose}>
          {t("workspace.cancel")}
        </button>
      </div>
    </form>
  );
}

/**
 * The workspace's home (ADR 0102): every project, found by reading the folders, each with its name, its
 * state, whether you have a working copy, and a picture of its board. Nothing here names a puzzle.
 */
export function WorkspaceHome() {
  const copies = useCopies();
  const can = useCanCopy();
  const me = useMe();
  const mine = copies.state === "ready" ? copies.copies : new Map<string, WorkingCopy>();
  const projects = useProjects(mine);
  const [making, setMaking] = useState<string | null>(null);
  const sources = (projects ?? []).map((p) => ({ id: p.id, name: nameOf(p) }));
  const starterName = JSON.parse(STARTER_FILES["words.json"] ?? "{}").name as string | undefined;

  return (
    <main className="ws-home st" data-testid="ws-home">
      <header className="ws-home-head">
        <p className="muted">
          <Link to="/">{t("workspace.studio_home")}</Link>
        </p>
        <h1>{t("workspace.title")}</h1>
        <p className="ws-says">{t("workspace.blurb")}</p>
        <div className="ws-actions">
          <button type="button" className="btn btn-primary" disabled={can !== true} onClick={() => setMaking(STARTER)} data-testid="ws-new">
            {t("workspace.new")}
          </button>
          {can === false && me && me !== "loading" && !me.login && (me.signIn || me.dev) && (
            <a className="btn btn-mini" href={signInUrl(me.signIn ? "github" : "dev")} data-testid="ws-sign-in">
              {t("workspace.sign_in")}
            </a>
          )}
          {can === false && <span className="ws-says">{t("workspace.new_off")}</span>}
        </div>
        {making !== null && <NewProject sources={sources} from={making} onClose={() => setMaking(null)} />}
        <p className="ws-says small">{t("workspace.starter_note", { name: starterName ?? STARTER })}</p>
      </header>

      {!projects ? (
        <p className="muted">{t("app.loading")}</p>
      ) : (
        <ul className="ws-grid" data-testid="ws-projects">
          {projects.map((p) => (
            <li key={p.id} className="ws-card" data-testid={`ws-card-${p.id}`} data-state={p.state} data-copy={mine.has(p.id) ? "1" : "0"}>
              <Link to={`/projects/${p.id}`} className="ws-card-link">
                <Thumb project={p} />
                <span className="ws-card-name">{nameOf(p)}</span>
                <span className="ws-card-id mono">{p.id}</span>
              </Link>
              <div className="ws-card-marks">
                <span className={`ws-chip is-${p.state}`}>{t(`workspace.state.${p.state}`)}</span>
                <span className="ws-chip is-quiet">{t("workspace.not_dealt")}</span>
                {mine.has(p.id) && (
                  <span className="ws-chip is-copy" data-testid={`ws-copy-${p.id}`}>
                    {BUNDLED.has(p.id) ? t("workspace.your_copy") : t("workspace.yours_only")}
                  </span>
                )}
              </div>
              <button type="button" className="btn btn-mini btn-quiet" disabled={can !== true} onClick={() => setMaking(p.id)} data-testid={`ws-duplicate-${p.id}`}>
                {t("workspace.duplicate")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
