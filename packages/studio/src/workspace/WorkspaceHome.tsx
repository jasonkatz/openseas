import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { UNIT, mount, paintScene, settle } from "@openseas/board";
import { content, lookOf, t } from "@openseas/boards";
import { STARTER, nameOf, openProject, type Built, type Composition, type Project } from "@openseas/projects";
import type { WorkingCopy } from "@openseas/protocol";
import { start } from "@openseas/puzzle";
import { useMediaQuery } from "../practice/PracticeShell.jsx";
import { Link, useRoute } from "../router.jsx";
import { useMe } from "../service/me.js";
import { signInUrl } from "../service/client.js";
import { BUNDLED, boardFor, partsFor } from "./bundle.js";

/** The parts and the reason, as openProject takes them. */
const opened = (b: Built): [Composition | null, string | undefined] => ("parts" in b ? [b, undefined] : [null, b.problem]);
import { useCanCopy, useCopies } from "./copies.js";
import { useSwitchKey } from "./names.js";
import { NewProject } from "./NewProject.jsx";
import { readScenarios, scenarioStands } from "./scenarios.js";

/** A picture of a project's board: its first deal, on a fixed seed, played out on its own board and painted as a player sees it. */
function Thumb({ project }: { project: Project }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvas.current || !project.composed || !project.board) return;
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

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** What a project says of itself where it has no mechanic to read: the line its whole puzzle opens on, or how it is played. */
function blurbOf(p: Project): string {
  const full = p.document?.ladder.at(-1)?.stage;
  return p.document?.mechanic ?? (full ? p.words[`stage.${full}_intro`] : undefined) ?? p.words.how_to ?? "";
}

/** How many of a project's scenarios no longer hold, each replayed on the project as it stands. */
function scenariosOff(p: Project): number {
  const composed = p.composed;
  if (!composed) return 0;
  return readScenarios(p.files["scenarios.json"]).filter((s) => {
    const st = scenarioStands(composed, s);
    return !st || st.broke !== null || st.diverged !== null;
  }).length;
}

/** What is waiting on a project, worst first: nothing is said of a project with nothing waiting (ADR 0172). */
function waitingOn(p: Project, copy: WorkingCopy | undefined): { key: string; line: string; bad?: boolean }[] {
  const out: { key: string; line: string; bad?: boolean }[] = [];
  if (p.state === "invalid") out.push({ key: "invalid", line: t("workspace.home.invalid"), bad: true });
  if (copy && copy.unsaved > 0) out.push({ key: "unsaved", line: t("workspace.home.unsaved", { n: String(copy.unsaved) }) });
  if (p.state !== "invalid" && p.lacks.length > 0) out.push({ key: "lacks", line: t("workspace.home.lacks", { n: String(p.lacks.length) }) });
  const off = scenariosOff(p);
  if (off > 0) out.push({ key: "scenarios", line: t("workspace.home.scenarios", { n: String(off) }) });
  return out;
}

/** The project picked in the list, before it is opened: its board, what it is, what is waiting on it and its last versions. */
function Picked({ project: p, copy, can, onDuplicate }: { project: Project; copy: WorkingCopy | undefined; can: boolean | "loading"; onDuplicate(): void }) {
  const waiting = useMemo(() => waitingOn(p, copy), [p, copy]);
  const history = [...(p.document?.history ?? [])].reverse().slice(0, 3);
  return (
    <section className="wh-pane" aria-label={nameOf(p)} data-testid="ws-picked" data-project={p.id}>
      <div className="wh-board">
        <Thumb project={p} />
      </div>
      <div className="wh-about">
        <div className="wh-about-top">
        <div className="wh-about-head">
          <h2 className="wh-name">{nameOf(p)}</h2>
          <span className="mono wh-dim">{p.id}</span>
          {p.document && <span className="wh-version">{t("workspace.home.version", { version: p.document.version })}</span>}
        </div>
        <p className="wh-mechanic">{blurbOf(p)}</p>
        <div className="wh-acts">
          <Link to={`/projects/${p.id}`} className="btn btn-brass" data-testid="ws-open">
            {t("workspace.home.open")}
          </Link>
          {p.state !== "invalid" && (
            <Link to={`/projects/${p.id}?play`} className="btn" data-testid="ws-play">
              <svg viewBox="0 0 24 24" width={12} height={12} aria-hidden="true">
                <path d="M8 5l11 7-11 7z" fill="currentColor" />
              </svg>
              {t("workspace.home.play")}
            </Link>
          )}
          <button type="button" className="btn" disabled={can !== true} title={can === false ? t("workspace.new_off") : undefined} onClick={onDuplicate} data-testid={`ws-duplicate-${p.id}`}>
            {t("workspace.duplicate")}
          </button>
        </div>
        </div>
        <div className="wh-about-more">
        {(waiting.length > 0 || copy?.pull) && (
          <>
            <h3 className="wh-h">{t("workspace.home.waiting")}</h3>
            <ul className="wh-lines" data-testid="ws-waiting">
              {waiting.map((w) => (
                <li key={w.key} className={w.bad ? "is-bad" : "is-waiting"}>
                  <span className="wh-dot" aria-hidden="true" />
                  {w.line}
                </li>
              ))}
              {copy?.pull && (
                <li>
                  <a href={copy.pull.url} target="_blank" rel="noreferrer">
                    {t("workspace.pull", { number: copy.pull.number })}
                  </a>
                </li>
              )}
            </ul>
          </>
        )}
        {history.length > 0 && (
          <>
            <h3 className="wh-h">{t("workspace.sheet.history")}</h3>
            <ol className="wh-lines">
              {history.map((h) => (
                <li key={h.version}>
                  <span className="wh-v">{h.version}</span>
                  <span>{h.description}</span>
                </li>
              ))}
            </ol>
          </>
        )}
        </div>
      </div>
    </section>
  );
}

/**
 * The studio's home, and the workspace's (ADR 0102, ADR 0108, ADR 0172): every project in one list, found by reading
 * the folders and found again by typing, the person's own first; and beside the list the one picked, with its board,
 * what is waiting on it and its last versions, before it is opened. Nothing is picked until a project is pressed, and
 * pressing the picked project again opens it. The board and the buttons stand still, and what is under them scrolls. On a
 * phone the list is the page, and a press opens. Nothing here names a puzzle. The puzzles that are not projects yet
 * are a link away, on the older list (home/Home).
 */
export function WorkspaceHome() {
  const { navigate } = useRoute();
  const copies = useCopies();
  const can = useCanCopy();
  const me = useMe();
  const wide = useMediaQuery("(min-width: 900px)");
  const mine = copies.state === "ready" ? copies.copies : new Map<string, WorkingCopy>();
  const projects = useProjects(mine);
  const [making, setMaking] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  // Nothing is picked until a project is pressed: home opens on the list alone.
  const [picked, setPicked] = useState<string | null>(null);
  const find = useRef<HTMLInputElement>(null);
  useSwitchKey(useCallback(() => find.current?.focus(), []));
  const sources = (projects ?? []).map((p) => ({ id: p.id, name: nameOf(p) }));
  const q = query.trim().toLowerCase();
  const shown = (projects ?? []).filter((p) => q === "" || nameOf(p).toLowerCase().includes(q) || p.id.includes(q));
  const groups = [
    { key: "yours", rows: shown.filter((p) => mine.has(p.id)) },
    { key: "merged", rows: shown.filter((p) => !mine.has(p.id)) },
  ].filter((g) => g.rows.length > 0);
  const order = groups.flatMap((g) => g.rows);
  // The one picked, while the list still shows it.
  const pick = order.find((p) => p.id === picked) ?? null;
  const choose = setPicked;

  return (
    <main className="wh st" data-testid="ws-home">
      <header className="wh-top">
        <h1 className="top-wordmark">{t("studio.title")}</h1>
        <span className="wh-gap" />
        {can === false && me && me !== "loading" && !me.login && (me.signIn || me.dev) && (
          <a className="btn btn-quiet" href={signInUrl(me.signIn ? "github" : "dev")} data-testid="ws-sign-in">
            {t("workspace.sign_in")}
          </a>
        )}
        <button type="button" className="btn btn-brass" disabled={can !== true} title={can === false ? t("workspace.new_off") : undefined} onClick={() => setMaking(STARTER)} data-testid="ws-new">
          <svg viewBox="0 0 24 24" width={14} height={14} aria-hidden="true">
            <path d="M12 5v14M5 12h14" {...stroke} />
          </svg>
          {t("workspace.new")}
        </button>
      </header>
      {making !== null && <NewProject key={making} sources={sources} from={making} onClose={() => setMaking(null)} />}

      <div className="wh-body">
        <nav className="wh-list" aria-label={t("workspace.projects")}>
          <label className="wh-find">
            <svg viewBox="0 0 24 24" width={15} height={15} aria-hidden="true">
              <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" {...stroke} />
            </svg>
            <input
              ref={find}
              type="text"
              value={query}
              spellCheck={false}
              aria-label={t("workspace.home.find")}
              placeholder={t("workspace.home.find")}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                // Enter opens the one picked, or the first of what the typing found; the arrows pick along the list.
                const first = q === "" ? null : order[0];
                if (e.key === "Enter" && (pick ?? first)) navigate(`/projects/${(pick ?? first)!.id}`);
                else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const next = pick ? order[order.indexOf(pick) + (e.key === "ArrowDown" ? 1 : -1)] : order[0];
                  if (next) choose(next.id);
                }
              }}
              data-testid="ws-find"
            />
          </label>
          {!projects ? (
            <p className="wh-none">{t("app.loading")}</p>
          ) : (
            <div className="wh-rows" data-testid="ws-projects">
              {groups.map((g) => (
                <section key={g.key} aria-labelledby={`wh-${g.key}`}>
                  <h2 className="wh-cap" id={`wh-${g.key}`}>
                    {t(`workspace.home.${g.key}`)}
                  </h2>
                  <ul>
                    {g.rows.map((p) => {
                      const copy = mine.get(p.id);
                      const mark = p.state === "invalid" ? "is-bad" : copy && copy.unsaved > 0 ? "is-waiting" : null;
                      return (
                        <li key={p.id} data-testid={`ws-card-${p.id}`} data-state={p.state} data-copy={copy ? "1" : "0"}>
                          <Link
                            to={`/projects/${p.id}`}
                            className="wh-row"
                            aria-current={wide && pick?.id === p.id ? "true" : undefined}
                            onClick={(e) => {
                              // Beside the list there is room to look first: a press picks, and a press on the one picked opens.
                              if (!wide || pick?.id === p.id) return;
                              e.preventDefault();
                              choose(p.id);
                            }}
                          >
                            <span className="wh-row-name">{nameOf(p)}</span>
                            {mark && <span className={`wh-dot ${mark}`} role="img" aria-label={t(p.state === "invalid" ? "workspace.home.invalid" : "workspace.home.unsaved", { n: String(copy?.unsaved ?? 0) })} />}
                            {p.document && <span className="wh-row-v">{p.document.version}</span>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
              {order.length === 0 && <p className="wh-none">{t("workspace.switch_none")}</p>}
            </div>
          )}
          <footer className="wh-foot">
            <div className="wh-links">
              <Link to="/legacy" data-testid="tile-legacy">
                {t("studio.legacy.title")}
              </Link>
              <Link to="/voyage" data-testid="tile-voyage">
                {t("studio.home.voyage")}
              </Link>
            </div>
            <p className="mono wh-dim" data-testid="status-build">
              {t("studio.home.build_commit", { commit: __STUDIO_COMMIT__.slice(0, 7) })} · {t("studio.home.content_version", { version: content.world.version })}
            </p>
          </footer>
        </nav>
        {wide && pick && <Picked key={pick.id} project={pick} copy={mine.get(pick.id)} can={can} onDuplicate={() => setMaking(pick.id)} />}
        {wide && !pick && projects && (
          <section className="wh-pane is-base" data-testid="ws-base">
            <p>{t("workspace.home.base")}</p>
          </section>
        )}
      </div>
    </main>
  );
}
