import { useEffect, useMemo, useRef, useState } from "react";
import { UNIT, mount, paintScene, settle } from "@openseas/board";
import { content, lookOf, t } from "@openseas/boards";
import { STARTER, nameOf, openProject, type Built, type Composition, type Project } from "@openseas/projects";
import { ProjectIdSchema, type WorkingCopy } from "@openseas/protocol";
import { start } from "@openseas/puzzle";
import { Link, useRoute } from "../router.jsx";
import { useMe } from "../service/me.js";
import { signInUrl } from "../service/client.js";
import { BUNDLED, STARTER_FILES, boardFor, partsFor } from "./bundle.js";

/** The parts and the reason, as openProject takes them. */
const opened = (b: Built): [Composition | null, string | undefined] => ("parts" in b ? [b, undefined] : [null, b.problem]);
import { keepCopy, useCanCopy, useCopies } from "./copies.js";
import { openCopy } from "./service.js";

/** A picture of a project's board: its first deal, on a fixed seed, played out on its own board and painted as a player sees it. */
function Thumb({ project }: { project: Project }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvas.current || !project.composed || !project.board || project.document?.board.shape !== "grid") return;
    const show = (from: HTMLCanvasElement): void => {
      const el = canvas.current!;
      el.width = from.width;
      el.height = from.height;
      el.style.aspectRatio = `${from.width} / ${from.height}`;
      el.getContext("2d")?.drawImage(from, 0, 0);
    };
    const painted = PAINTED.get(project);
    if (painted) return show(painted);
    try {
      const round = start(project.composed, { seed: "thumb" });
      const player = mount(project.board, { settings: round.settings, skin: project.skin, words: project.words, host: { move: () => undefined } });
      player.reduced = true;
      player.push(round.last.events);
      settle(player);
      const el = document.createElement("canvas");
      const { width, height } = player.scene.sheet;
      el.width = width * UNIT * 2;
      el.height = height * UNIT * 2;
      const ctx = el.getContext("2d");
      if (!ctx) return;
      paintScene(ctx, player.scene, lookOf(project.skin));
      PAINTED.set(project, el);
      show(el);
    } catch {
      /* a project that cannot deal shows no picture */
    }
  }, [project]);
  return <canvas ref={canvas} className="ws-thumb" width={96} height={96} aria-hidden="true" />;
}

/** Every project opened so far, by the files it was opened from: a project is what its files are, and no more. */
const OPENED = new WeakMap<Readonly<Record<string, string>>, Project>();
/** Each project's picture, painted once. */
const PAINTED = new WeakMap<Project, HTMLCanvasElement>();

/** Every project, merged ones and the person's own copies, each opened with the parts its parts file has. */
function useProjects(copies: ReadonlyMap<string, WorkingCopy>): Project[] | null {
  const sources = useMemo(() => {
    const all = new Map<string, Readonly<Record<string, string>>>();
    for (const [id, b] of BUNDLED) all.set(id, b.files);
    for (const [id, c] of copies) all.set(id, c.files);
    return [...all.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [copies]);
  // A project opened once stays opened: coming back from a puzzle shows the list at once, with nothing opened again.
  const kept = (): Project[] | null => {
    const all = sources.map(([, files]) => OPENED.get(files));
    return all.every((p) => p !== undefined) ? (all as Project[]) : null;
  };
  const [projects, setProjects] = useState<Project[] | null>(kept);
  useEffect(() => {
    let alive = true;
    const ready = kept();
    if (ready) return setProjects(ready);
    void (async () => {
      for (const [id, files] of sources) {
        if (OPENED.has(files)) continue;
        OPENED.set(files, openProject(id, files, ...opened(await partsFor(files["parts.ts"], files["puzzle.json"])), await boardFor(files["board.ts"], files["puzzle.json"])));
        // Opening a project replays its rounds. A breath between two keeps a phone answering touches meanwhile.
        await new Promise((done) => setTimeout(done));
        if (!alive) return;
      }
      setProjects(kept());
    })();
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
      className="ws-new st"
      data-testid="ws-new-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !taken && !busy) void create();
      }}
    >
      <label className="ws-field">
        <span className="panel-cap">{t("workspace.new_id")}</span>
        <input type="text" className="mono" value={id} autoFocus spellCheck={false} autoCapitalize="none" onChange={(e) => setId(e.target.value.trim())} placeholder="my-puzzle" data-testid="ws-new-id" />
        <span className={id && (!valid || taken) ? "tune-refusal" : "panel-note"}>{id && !valid ? t("workspace.new_id_bad") : taken ? t("workspace.new_id_taken") : t("workspace.new_id_note")}</span>
      </label>
      <label className="ws-field">
        <span className="panel-cap">{t("workspace.new_from")}</span>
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
        <p className="tune-refusal" data-testid="ws-new-error">
          {error}
        </p>
      )}
      <div className="tune-actions">
        <button type="submit" className="btn btn-mini btn-brass" disabled={!valid || taken || busy} data-testid="ws-new-create">
          {t("workspace.new_create")}
        </button>
        <button type="button" className="btn btn-mini btn-quiet" onClick={onClose}>
          {t("workspace.cancel")}
        </button>
      </div>
    </form>
  );
}

/** What a row says under a project's name: the line its whole puzzle opens on, or how it is played. */
function blurbOf(p: Project): string {
  const full = p.document?.ladder.at(-1)?.stage;
  return (full ? p.words[`stage.${full}_intro`] : undefined) ?? p.words.how_to ?? "";
}

/**
 * The studio's home, and the workspace's (ADR 0102, ADR 0108): every project, found by reading the
 * folders, one row each with a picture of its board, its name, its state and whether you have a working
 * copy. Nothing here names a puzzle. The puzzles that are not projects yet are a link away, on the older
 * list (home/Home).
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
    <main className="page home studio-home ws-home" data-testid="ws-home">
      <header className="masthead">
        <h1 className="wordmark">{t("studio.title")}</h1>
        <p className="muted">{t("workspace.blurb")}</p>
      </header>

      <section>
        <div className="ws-list-head st">
          <h2 className="section-title">{t("workspace.projects")}</h2>
          {can === false && me && me !== "loading" && !me.login && (me.signIn || me.dev) && (
            <a className="btn btn-mini" href={signInUrl(me.signIn ? "github" : "dev")} data-testid="ws-sign-in">
              {t("workspace.sign_in")}
            </a>
          )}
          <button type="button" className="btn btn-mini btn-brass" disabled={can !== true} title={can === false ? t("workspace.new_off") : undefined} onClick={() => setMaking(STARTER)} data-testid="ws-new">
            {t("workspace.new")}
          </button>
        </div>
        {making !== null && <NewProject key={making} sources={sources} from={making} onClose={() => setMaking(null)} />}

        {!projects ? (
          <p className="muted">{t("app.loading")}</p>
        ) : (
          <ul className="studio-list" data-testid="ws-projects">
            {projects.map((p) => (
              <li key={p.id} className="studio-row" data-testid={`ws-card-${p.id}`} data-state={p.state} data-copy={mine.has(p.id) ? "1" : "0"}>
                <Link to={`/projects/${p.id}`} className="studio-row-main">
                  <span className="studio-thumb is-drawn" aria-hidden="true">
                    <Thumb project={p} />
                  </span>
                  <span className="studio-row-text">
                    <span className="studio-row-head">
                      <span className="tile-title">{nameOf(p)}</span>
                      <span className={`eyebrow ws-state is-${p.state}`}>{t(`workspace.state.${p.state}`)}</span>
                      {mine.has(p.id) && (
                        <span className="studio-mark" data-testid={`ws-copy-${p.id}`}>
                          {BUNDLED.has(p.id) ? t("workspace.your_copy") : t("workspace.yours_only")}
                        </span>
                      )}
                    </span>
                    <span className="tile-blurb">{blurbOf(p)}</span>
                  </span>
                </Link>
                <button type="button" className="studio-row-play" disabled={can !== true} title={can === false ? t("workspace.new_off") : undefined} onClick={() => setMaking(p.id)} data-testid={`ws-duplicate-${p.id}`}>
                  {t("workspace.duplicate")}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="ws-foot">{t("workspace.starter_note", { name: starterName ?? STARTER })}</p>
      </section>

      <section className="practice">
        <h2 className="section-title">{t("workspace.more")}</h2>
        <ul className="practice-grid ws-more">
          <li>
            <Link to="/legacy" className="practice-tile live" data-testid="tile-legacy">
              <span className="tile-title">{t("studio.legacy.title")}</span>
              <span className="tile-blurb">{t("studio.legacy.tile_blurb")}</span>
            </Link>
          </li>
          <li>
            <Link to="/voyage" className="practice-tile live" data-testid="tile-voyage">
              <span className="tile-title">{t("studio.home.voyage")}</span>
              <span className="tile-blurb">{t("studio.home.voyage_blurb")}</span>
            </Link>
          </li>
        </ul>
      </section>

      <footer className="colophon">
        <p className="mono small" data-testid="status-build">
          {t("studio.home.build_commit", { commit: __STUDIO_COMMIT__.slice(0, 7) })} · {t("studio.home.content_version", { version: content.world.version })}
        </p>
        <p>{t("studio.home.footer")}</p>
      </footer>
    </main>
  );
}
