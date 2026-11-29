import {
  Suspense,
  lazy,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { GridBoard, t } from "@openseas/boards";
import { nameOf, type Project } from "@openseas/projects";
import type { PullRef } from "@openseas/protocol";
import type { Cell } from "@openseas/puzzle";
import { Link } from "../router.jsx";
import { useMediaQuery } from "../practice/PracticeShell.jsx";
import { Caret, Tool } from "../studio/icons.jsx";
import { Menu, MenuButton, useMenu } from "../studio/Menu.jsx";
import { BUNDLED } from "./bundle.js";
import { useCopies } from "./copies.js";
import { HintIcon, WorkspaceIcon } from "./icons.jsx";
import {
  OPEN_WHEN_INVALID,
  WORKSPACE_RAIL,
  type WorkspaceMode,
} from "./modes.js";
import {
  ReadyPanel,
  RulesPanel,
  ScoringPanel,
  SettingsPanel,
  TextPanel,
} from "./panels.jsx";
import { useProject, type EditState } from "./useProject.js";
import { boardMove, cellsOf, useRound } from "./useRound.js";

/** The code editor is large, and loaded only when Code is opened. */
const CodeEditor = lazy(() => import("./CodeEditor.jsx"));

/** A short, stable name for a text: the round on the board starts again when the document changes. */
function hashOf(text: string): string {
  let h = 0;
  for (let i = 0; i < text.length; i++)
    h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** What stands in the device when there is no board to draw: why not, in the device's own card. */
function Cannot({
  testId,
  children,
}: {
  testId?: string;
  children: ReactNode;
}) {
  return (
    <div className="studio-device ws-device is-cannot">
      <div className="ws-cannot" data-testid={testId}>
        {children}
      </div>
    </div>
  );
}

/**
 * The board in the middle, in the device the older page stands its board in (ADR 0108): one bar of HUD,
 * the board drawn exactly as a player sees it, what the round last said, and a card when it is over. Under
 * it, the transport: a new round, the same round again, and a hint.
 */
function Stage({
  project,
  seed,
  stage,
  onNew,
}: {
  project: Project;
  seed: string;
  stage: string;
  onNew(): void;
}) {
  const doc = project.document!;
  const [again, setAgain] = useState(0);
  const round = useRound(
    project.composed,
    seed,
    stage,
    `${hashOf(project.files["puzzle.json"] ?? "")}.${again}`,
  );
  const [hinted, setHinted] = useState<{
    key: string;
    cells: readonly Cell[];
  } | null>(null);
  const move = boardMove(doc);
  const now = round.now;
  const say = (key: string, fallback: string): string =>
    project.words[key] ?? fallback;
  if (round.problem || !now)
    return (
      <Cannot>
        <p className="ws-wrong">{round.problem}</p>
      </Cannot>
    );
  if (doc.board.shape !== "grid")
    return (
      <Cannot>
        <p>{t("workspace.board_cannot", { shape: doc.board.shape })}</p>
      </Cannot>
    );
  const height = now.board.length;
  const width = now.board[0]?.length ?? 0;
  const budget = now.movesLeft === null ? null : now.movesLeft + now.movesMade;
  const over = now.ended !== null;
  return (
    <>
      <div
        className="studio-device ws-device"
        style={{ "--w": width, "--h": height } as CSSProperties}
      >
        <div className="page puzzle puzzle-compact play ws-play">
          <header className="puzzle-bar puzzle-bar-compact ws-bar">
            <section
              className="hud-strip"
              data-testid="ws-board"
              data-score={now.score}
              data-moves-left={now.movesLeft ?? ""}
              data-ended={now.ended ?? ""}
              data-board={now.board
                .map((r) =>
                  r
                    .map((p) =>
                      p ? String(p.kind ?? p.state ?? p.piece) : "0",
                    )
                    .join(""),
                )
                .join("/")}
            >
              <div className="stat stat-score">
                <span className="stat-label">
                  {t("workspace.hud.score")}
                  {doc.ladder.length > 1 && (
                    <span className="stage-chip">
                      {say(`stage.${now.stage}`, now.stage)}
                    </span>
                  )}
                </span>
                <span className="stat-value" data-testid="ws-score">
                  {now.score}
                </span>
              </div>
              {round.live && now.msLeft !== null ? (
                <div className="stat">
                  <span className="stat-label">{t("workspace.hud.time")}</span>
                  <span className="stat-value" data-testid="ws-time">
                    {Math.ceil(now.msLeft / 1000)}
                  </span>
                </div>
              ) : (
                <div className="stat">
                  <span className="stat-label">
                    {now.movesLeft === null
                      ? t("workspace.hud.moves")
                      : t("workspace.hud.moves_left")}
                  </span>
                  <span className="stat-value" data-testid="ws-moves">
                    {now.movesLeft ?? now.movesMade}
                  </span>
                  {budget !== null && budget > 0 && (
                    <span className="bar bar-moves" aria-hidden="true">
                      <i
                        style={{ width: `${(now.movesLeft! / budget) * 100}%` }}
                      />
                    </span>
                  )}
                </div>
              )}
              {now.tier && (
                <div className="stat">
                  <span className="stat-label">{t("workspace.hud.tier")}</span>
                  <span className="stat-value ws-tier" data-testid="ws-tier">
                    {t(`workspace.tier.${now.tier}`)}
                  </span>
                </div>
              )}
            </section>
          </header>
          <section className="board-wrap">
            <div className="ws-fit">
              <GridBoard
                width={width}
                height={height}
                round={`${project.id}/${round.key}`}
                events={round.events}
                pieces={project.skin.pieces}
                terrain={project.skin.terrain}
                gesture={over ? null : (move?.gesture ?? null)}
                live={round.live}
                hinted={
                  hinted && hinted.key === `${round.key}/${round.events.length}`
                    ? hinted.cells
                    : null
                }
                onCells={(cells) => {
                  setHinted(null);
                  round.move(cells);
                }}
                label={say("how_to", t("workspace.board_label"))}
                testId="ws-canvas"
              />
            </div>
            {over && (
              <div className="board-veil">
                <div className="veil-card" data-testid="ws-result">
                  <p className="eyebrow">{t("workspace.round_over")}</p>
                  <h2>{t("workspace.ended", { score: now.score })}</h2>
                  {now.tier && (
                    <p className="how">{t(`workspace.tier.${now.tier}`)}</p>
                  )}
                  <div className="stack">
                    <button
                      type="button"
                      className="btn btn-brass"
                      onClick={onNew}
                      data-testid="ws-result-new"
                    >
                      {t("workspace.new_round")}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
          <p className="ws-says-line" role="status" data-testid="ws-says">
            {over
              ? ""
              : round.refused
                ? say(round.refused, round.refused)
                : move
                  ? ""
                  : t("workspace.no_gesture")}
          </p>
        </div>
      </div>
      {/* A press does not take focus, as on the older page: the board reads the keys. */}
      <div
        className="transport st"
        role="toolbar"
        onMouseDown={(e) => e.preventDefault()}
        aria-label={t("workspace.transport")}
        data-testid="ws-transport"
      >
        <button
          type="button"
          className="tp-btn tp-main"
          onClick={onNew}
          aria-label={t("workspace.new_round")}
          data-tip={t("workspace.new_round")}
          data-testid="ws-new-round"
        >
          <Tool icon="deal" />
        </button>
        <button
          type="button"
          className="tp-btn"
          onClick={() => setAgain(again + 1)}
          aria-label={t("workspace.same_round")}
          data-tip={t("workspace.same_round")}
          data-testid="ws-restart"
        >
          <Tool icon="restart" />
        </button>
        <span className="tp-gap" aria-hidden="true" />
        <button
          type="button"
          className="tp-btn"
          disabled={over || !move}
          onClick={() =>
            setHinted({
              key: `${round.key}/${round.events.length}`,
              cells: cellsOf(round.hint(), move),
            })
          }
          aria-label={t("workspace.hint")}
          data-tip={t("workspace.hint")}
          data-testid="ws-hint"
        >
          <HintIcon />
        </button>
      </div>
    </>
  );
}

/** The Play panel: the stage and the seed the round is dealt on, and how the puzzle is played. */
function PlayPanel({
  project,
  seed,
  stage,
  setSeed,
  setStage,
}: {
  project: Project;
  seed: string;
  stage: string;
  setSeed(s: string): void;
  setStage(s: string): void;
}) {
  const ladder = project.document!.ladder;
  const intro = project.words[`stage.${stage}_intro`];
  return (
    <div className="tune" data-testid="ws-play-panel">
      <section className="panel-sec">
        <h3 className="panel-cap">{t("workspace.stage")}</h3>
        <select
          value={stage}
          aria-label={t("workspace.stage")}
          onChange={(e) => setStage(e.target.value)}
          data-testid="ws-stage"
        >
          {ladder.map((s, i) => (
            <option key={s.stage} value={s.stage}>
              {`${i + 1}. ${project.words[`stage.${s.stage}`] ?? s.stage}`}
            </option>
          ))}
        </select>
        {intro && <p className="panel-note">{intro}</p>}
      </section>
      <section className="panel-sec">
        <h3 className="panel-cap">{t("workspace.seed")}</h3>
        <input
          type="text"
          className="mono"
          value={seed}
          spellCheck={false}
          autoCapitalize="none"
          aria-label={t("workspace.seed")}
          onChange={(e) => setSeed(e.target.value)}
          data-testid="ws-seed"
        />
        <p className="panel-note">{t("workspace.seed_note")}</p>
      </section>
      {project.words.how_to && (
        <section className="panel-sec">
          <h3 className="panel-cap">{t("workspace.how_to")}</h3>
          <p className="panel-note">{project.words.how_to}</p>
        </section>
      )}
    </div>
  );
}

const STATE_KEY: Record<EditState, string> = {
  merged: "workspace.edit.merged",
  saving: "workspace.edit.saving",
  saved: "workspace.edit.saved",
  here: "workspace.edit.here",
  failed: "workspace.edit.failed",
};
/** The dot beside where the edits stand: green in a working copy or as merged, amber on its way or in this browser only, red when lost. */
const STATE_DOT: Record<EditState, string> = {
  merged: "",
  saving: "is-busy",
  saved: "",
  here: "is-busy",
  failed: "is-refused",
};

/** A project's name as its words file has it, without opening the project. */
function nameIn(id: string, files: Readonly<Record<string, string>>): string {
  try {
    const name = (JSON.parse(files["words.json"] ?? "{}") as { name?: unknown })
      .name;
    return typeof name === "string" && name !== "" ? name : id;
  } catch {
    return id;
  }
}

/** The project on the page, and every other project a tap away: the merged ones and the person's own copies. */
function ProjectMenu({ id, name }: { id: string; name: string }) {
  const menu = useMenu();
  const copies = useCopies();
  const all = useMemo(() => {
    const names = new Map<string, string>();
    for (const [pid, b] of BUNDLED) names.set(pid, nameIn(pid, b.files));
    if (copies.state === "ready")
      for (const [pid, c] of copies.copies)
        names.set(pid, nameIn(pid, c.files));
    return [...names.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [copies]);
  return (
    <Menu
      id="project"
      menu={menu}
      trigger={
        <h1 className="top-title">
          <MenuButton id="project" menu={menu} className="top-title-btn">
            <span className="puzzle-title ws-name">{name}</span>
            <Caret />
          </MenuButton>
        </h1>
      }
    >
      <nav className="menu-list" aria-label={t("workspace.projects")}>
        <span className="stat-label">{t("workspace.projects")}</span>
        {all.map(([pid, label]) => (
          <Link
            key={pid}
            to={`/projects/${pid}`}
            className="menu-item"
            aria-current={pid === id ? "page" : undefined}
            onClick={() => menu.setOpen(false)}
            data-testid={`ws-goto-${pid}`}
          >
            {pid === id ? name : label}
          </Link>
        ))}
      </nav>
    </Menu>
  );
}

/**
 * A project's page (ADR 0102), laid out and drawn as the older page for a puzzle is (ADR 0108, DESIGN.md
 * 3.14): a bar across the top that says where the page is and what becomes of the edits, a rail of modes
 * down the left edge with that mode's panel beside it, built from the project's own files, the board in
 * the middle in every mode with the transport under it, and a status line under it all. Code opens its
 * panel wide, with the board beside it. On a phone it is the board alone.
 */
export function ProjectPage({ id }: { id: string }) {
  const handle = useProject(id);
  const desktop = useMediaQuery("(min-width: 900px)");
  const [mode, setMode] = useState<WorkspaceMode>("play");
  const [seed, setSeed] = useState(
    () => new URLSearchParams(window.location.search).get("seed") ?? "1",
  );
  const [stage, setStage] = useState<string | null>(null);
  const [saved, setSaved] = useState<
    { pull: PullRef } | { error: string } | null
  >(null);
  const [saving, setSaving] = useState(false);
  // Discarding takes two presses: it closes a pull request and deletes a branch.
  const [confirming, setConfirming] = useState(false);
  const project = handle.project;
  const fullStage = useMemo(
    () => project?.document?.ladder.at(-1)?.stage ?? "full",
    [project],
  );

  if (handle.found === false)
    return (
      <main className="page" data-testid="ws-unknown">
        <h1>{t("workspace.unknown_title")}</h1>
        <p className="muted">{t("workspace.unknown", { id })}</p>
        <Link to="/">{t("workspace.back")}</Link>
      </main>
    );
  if (!project) return <p className="page muted">{t("app.loading")}</p>;

  const playable = project.state !== "invalid";
  // An invalid project cannot be played or tuned: its page opens on what is wrong with it.
  const shownMode: WorkspaceMode =
    playable || OPEN_WHEN_INVALID.includes(mode) ? mode : "ready";
  const shownStage = stage ?? fullStage;
  const pull = saved && "pull" in saved ? saved.pull : handle.pull;
  const save = async (): Promise<void> => {
    setSaving(true);
    const r = await handle.save();
    setSaving(false);
    setSaved(typeof r === "string" ? { error: r } : { pull: r });
  };

  const stageView = playable ? (
    <Stage
      project={project}
      seed={seed}
      stage={shownStage}
      onNew={() => setSeed(String((Number(seed) || 0) + 1))}
    />
  ) : (
    <Cannot testId="ws-invalid">
      <p className="ws-wrong">{t("workspace.invalid")}</p>
      <ul className="ws-lacks">
        {project.invalid.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </Cannot>
  );

  if (!desktop)
    return (
      <main
        className="ws-phone"
        data-testid="ws-project"
        data-project={id}
        data-state={project.state}
      >
        <header className="ws-phone-top st">
          <Link
            to="/"
            className="btn btn-mini btn-quiet btn-sq"
            aria-label={t("workspace.back")}
            title={t("workspace.back")}
            data-testid="ws-back"
          >
            <Back />
          </Link>
          <h1 className="ws-name">{nameOf(project)}</h1>
        </header>
        <div className="studio-stage">{stageView}</div>
      </main>
    );

  return (
    <main
      className={`studio ws-studio${shownMode === "code" ? " is-code" : ""}`}
      data-testid="ws-project"
      data-project={id}
      data-state={project.state}
      data-mode={shownMode}
      data-edit={handle.state}
    >
      <header className="studio-top st">
        <div className="top-side">
          <Link
            to="/"
            className="btn btn-mini btn-quiet btn-sq"
            aria-label={t("workspace.back")}
            title={t("workspace.back")}
            data-testid="ws-back"
          >
            <Back />
          </Link>
          <span className="top-wordmark">{t("studio.title")}</span>
          <span className="top-rule" aria-hidden="true" />
          <ProjectMenu id={id} name={nameOf(project)} />
          <span
            className={`chip ws-state is-${project.state}`}
            data-testid="ws-state"
          >
            {t(`workspace.state.${project.state}`)}
          </span>
        </div>
        <div className="top-side">
          <span
            className={`draft-status ws-edit is-${handle.state}`}
            data-testid="ws-edit"
          >
            <i
              className={`status-dot ${STATE_DOT[handle.state]}`}
              aria-hidden="true"
            />
            <span>{t(STATE_KEY[handle.state])}</span>
          </span>
          {pull && (
            <a
              className="ws-pull"
              href={pull.url}
              target="_blank"
              rel="noreferrer"
              data-testid="ws-pull"
            >
              {t("workspace.pull", { number: pull.number })}
            </a>
          )}
          {saved && "error" in saved && (
            <span className="tune-refusal" data-testid="ws-save-failed">
              {t(`workspace.save_failed.${saved.error}`)}
            </span>
          )}
          {handle.state !== "merged" && (
            <button
              type="button"
              className={`btn btn-mini ${confirming ? "btn-danger" : "btn-quiet"}`}
              disabled={saving}
              title={t("workspace.discard_hint")}
              onClick={() =>
                confirming
                  ? void handle.discard().then(() => setConfirming(false))
                  : setConfirming(true)
              }
              onBlur={() => setConfirming(false)}
              data-testid="ws-discard"
            >
              {confirming
                ? t("workspace.discard_sure")
                : t("workspace.discard")}
            </button>
          )}
          <button
            type="button"
            className="btn btn-mini btn-brass"
            disabled={!handle.canCopy || saving || handle.state === "merged"}
            title={
              handle.canCopy
                ? t("workspace.save_hint")
                : t("workspace.save_off")
            }
            onClick={() => void save()}
            data-testid="ws-save"
          >
            {saving ? t("workspace.saving") : t("workspace.save")}
          </button>
        </div>
      </header>

      <nav
        className="studio-rail st"
        role="tablist"
        aria-orientation="vertical"
        aria-label={t("workspace.modes")}
      >
        {WORKSPACE_RAIL.map((m, i) =>
          m === null ? (
            <span key={i} className="rail-gap" aria-hidden="true" />
          ) : (
            <button
              key={m}
              type="button"
              role="tab"
              className="rail-btn"
              aria-selected={shownMode === m}
              aria-label={t(`workspace.mode.${m}`)}
              data-tip={t(`workspace.mode.${m}`)}
              onClick={() => setMode(m)}
              disabled={!playable && !OPEN_WHEN_INVALID.includes(m)}
              data-testid={`ws-tab-${m}`}
            >
              <WorkspaceIcon mode={m} />
              {m === "ready" && project.state === "invalid" && (
                <i className="rail-dot ws-rail-wrong" />
              )}
            </button>
          ),
        )}
      </nav>

      <aside
        className="studio-panel st"
        aria-label={t(`workspace.mode.${shownMode}`)}
        data-testid={`ws-panel-${shownMode}`}
      >
        <header className="panel-head">
          <div className="panel-title">
            <div>
              <h2>{t(`workspace.mode.${shownMode}`)}</h2>
              <p>{t(`workspace.mode_hint.${shownMode}`)}</p>
            </div>
          </div>
        </header>
        <div
          className={`panel-body${shownMode === "code" ? " ws-code-body" : ""}`}
        >
          {shownMode === "play" && playable && (
            <PlayPanel
              project={project}
              seed={seed}
              stage={shownStage}
              setSeed={setSeed}
              setStage={setStage}
            />
          )}
          {(shownMode === "setup" || shownMode === "tuning") && playable && (
            <SettingsPanel
              project={project}
              mode={shownMode}
              edit={handle.edit}
            />
          )}
          {shownMode === "scoring" && playable && (
            <ScoringPanel project={project} edit={handle.edit} />
          )}
          {shownMode === "text" && playable && (
            <TextPanel project={project} edit={handle.edit} />
          )}
          {shownMode === "rules" && <RulesPanel project={project} />}
          {shownMode === "code" && (
            <Suspense
              fallback={<p className="panel-empty">{t("app.loading")}</p>}
            >
              <CodeEditor
                source={project.files["parts.ts"] ?? ""}
                document={project.files["puzzle.json"] ?? ""}
                onChange={(text) =>
                  text !== project.files["parts.ts"] &&
                  handle.edit(
                    "parts.ts",
                    text,
                    "parts.ts edited in the code editor",
                  )
                }
              />
            </Suspense>
          )}
          {shownMode === "ready" && (
            <ReadyPanel project={project} edit={handle.edit} />
          )}
        </div>
      </aside>

      <div className="studio-stage">{stageView}</div>

      <footer className="studio-status st" data-testid="ws-status">
        <span className={project.state === "invalid" ? "is-refused" : ""}>
          <i
            className={`status-dot ${project.state === "invalid" ? "is-refused" : project.state === "valid" ? "is-busy" : ""}`}
            aria-hidden="true"
          />
          {t(`workspace.ready.${project.state}`)}
        </span>
        <span className="mono">{playable ? t("play.seed", { seed }) : id}</span>
      </footer>
    </main>
  );
}

/** The way back to the list of projects. */
function Back() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path
        d="M15 5l-7 7 7 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
