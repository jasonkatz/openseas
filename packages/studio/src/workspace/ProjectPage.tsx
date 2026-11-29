import { Suspense, lazy, useMemo, useState } from "react";
import { GridBoard, t } from "@openseas/boards";
import { nameOf, type Project } from "@openseas/projects";
import type { PullRef } from "@openseas/protocol";
import type { Cell } from "@openseas/puzzle";
import { Link } from "../router.jsx";
import { useMediaQuery } from "../practice/PracticeShell.jsx";
import { ReadyPanel, RulesPanel, ScoringPanel, SettingsPanel, TextPanel } from "./panels.jsx";
import { useProject, type EditState } from "./useProject.js";
import { boardMove, cellsOf, useRound } from "./useRound.js";

/** The code editor is large, and loaded only when Code is opened. */
const CodeEditor = lazy(() => import("./CodeEditor.jsx"));

/** The modes an invalid project still opens: what is wrong with it, and where to fix its code. */
const OPEN_WHEN_INVALID: readonly WorkspaceMode[] = ["rules", "code", "ready"];

/** The modes down the rail, top to bottom. Sprites and Sounds join them when the skin's editors are made generic. */
export const WORKSPACE_MODES = ["play", "setup", "tuning", "scoring", "text", "rules", "code", "ready"] as const;
export type WorkspaceMode = (typeof WORKSPACE_MODES)[number];

/** A short, stable name for a text: the round on the board starts again when the document changes. */
function hashOf(text: string): string {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** The board in the middle, drawn exactly as a player sees it, with the round's score and what it says. */
function Stage({ project, seed, stage, onNew }: { project: Project; seed: string; stage: string; onNew(): void }) {
  const doc = project.document!;
  const round = useRound(project.composed, seed, stage, hashOf(project.files["puzzle.json"] ?? ""));
  const [hinted, setHinted] = useState<{ key: string; cells: readonly Cell[] } | null>(null);
  const move = boardMove(doc);
  const now = round.now;
  const say = (key: string, fallback: string): string => project.words[key] ?? fallback;
  if (round.problem || !now) return <p className="ws-wrong">{round.problem}</p>;
  if (doc.board.shape !== "grid") return <p className="ws-empty">{t("workspace.board_cannot", { shape: doc.board.shape })}</p>;
  const height = now.board.length;
  const width = now.board[0]?.length ?? 0;
  return (
    <div className="ws-stage-inner">
      <div className="ws-hud" data-testid="ws-board" data-score={now.score} data-ended={now.ended ?? ""} data-board={now.board.map((r) => r.map((p) => (p ? String(p.kind ?? p.state ?? p.piece) : "0")).join("")).join("/")}>
        <span>{t("workspace.score", { score: now.score })}</span>
        {now.movesLeft !== null && <span>{t("workspace.moves_left", { count: now.movesLeft })}</span>}
        {now.tier && <span className="ws-tier">{t(`workspace.tier.${now.tier}`)}</span>}
      </div>
      <GridBoard
        width={width}
        height={height}
        round={`${project.id}/${round.key}`}
        events={round.events}
        pieces={project.skin.pieces}
        terrain={project.skin.terrain}
        gesture={now.ended ? null : (move?.gesture ?? null)}
        hinted={hinted && hinted.key === `${round.key}/${round.events.length}` ? hinted.cells : null}
        onCells={(cells) => {
          setHinted(null);
          round.move(cells);
        }}
        label={say("how_to", t("workspace.board_label"))}
        testId="ws-canvas"
      />
      <p className="ws-says-line" role="status" data-testid="ws-says">
        {now.ended ? t("workspace.ended", { score: now.score }) : round.refused ? say(round.refused, round.refused) : move ? " " : t("workspace.no_gesture")}
      </p>
      <div className="ws-actions">
        <button type="button" className="btn btn-mini" onClick={onNew} data-testid="ws-new-round">
          {t("workspace.new_round")}
        </button>
        <button type="button" className="btn btn-mini btn-quiet" disabled={now.ended !== null || !move} onClick={() => setHinted({ key: `${round.key}/${round.events.length}`, cells: cellsOf(round.hint(), move?.fields ?? []) })} data-testid="ws-hint">
          {t("workspace.hint")}
        </button>
      </div>
    </div>
  );
}

function PlayPanel({ project, seed, stage, setSeed, setStage }: { project: Project; seed: string; stage: string; setSeed(s: string): void; setStage(s: string): void }) {
  const ladder = project.document!.ladder;
  return (
    <div className="ws-controls">
      <label className="ws-control">
        <span className="ws-control-label">{t("workspace.stage")}</span>
        <select value={stage} onChange={(e) => setStage(e.target.value)} data-testid="ws-stage">
          {ladder.map((s) => (
            <option key={s.stage} value={s.stage}>
              {project.words[`stage.${s.stage}`] ?? s.stage}
            </option>
          ))}
        </select>
        <span className="ws-says">{project.words[`stage.${stage}_intro`] ?? ""}</span>
      </label>
      <label className="ws-control">
        <span className="ws-control-label">{t("workspace.seed")}</span>
        <input value={seed} onChange={(e) => setSeed(e.target.value)} data-testid="ws-seed" />
        <span className="ws-says">{t("workspace.seed_note")}</span>
      </label>
      <p className="ws-says">{project.words.how_to ?? ""}</p>
    </div>
  );
}

const STATE_KEY: Record<EditState, string> = { merged: "workspace.edit.merged", saving: "workspace.edit.saving", saved: "workspace.edit.saved", here: "workspace.edit.here", failed: "workspace.edit.failed" };

/**
 * A project's page (ADR 0102): the board in the middle in every mode, a rail of modes, and the panel the
 * mode has, built from the project's own files. On a phone it is the board alone.
 */
export function ProjectPage({ id }: { id: string }) {
  const handle = useProject(id);
  const desktop = useMediaQuery("(min-width: 900px)");
  const [mode, setMode] = useState<WorkspaceMode>("play");
  const [seed, setSeed] = useState(() => new URLSearchParams(window.location.search).get("seed") ?? "1");
  const [stage, setStage] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ pull: PullRef } | { error: string } | null>(null);
  const [saving, setSaving] = useState(false);
  // Discarding takes two presses: it closes a pull request and deletes a branch.
  const [confirming, setConfirming] = useState(false);
  const project = handle.project;
  const fullStage = useMemo(() => project?.document?.ladder.at(-1)?.stage ?? "full", [project]);

  if (handle.found === false)
    return (
      <main className="page" data-testid="ws-unknown">
        <h1>{t("workspace.unknown_title")}</h1>
        <p className="muted">{t("workspace.unknown", { id })}</p>
        <Link to="/projects">{t("workspace.back")}</Link>
      </main>
    );
  if (!project) return <p className="page muted">{t("app.loading")}</p>;

  const playable = project.state !== "invalid";
  // An invalid project cannot be played or tuned: its page opens on what is wrong with it.
  const shownMode: WorkspaceMode = playable || OPEN_WHEN_INVALID.includes(mode) ? mode : "ready";
  const shownStage = stage ?? fullStage;
  const pull = saved && "pull" in saved ? saved.pull : handle.pull;
  const save = async (): Promise<void> => {
    setSaving(true);
    const r = await handle.save();
    setSaving(false);
    setSaved(typeof r === "string" ? { error: r } : { pull: r });
  };

  const stageView = playable ? (
    <Stage project={project} seed={seed} stage={shownStage} onNew={() => setSeed(String((Number(seed) || 0) + 1))} />
  ) : (
    <div className="ws-invalid" data-testid="ws-invalid">
      <p className="ws-wrong">{t("workspace.invalid")}</p>
      <ul className="ws-lacks">
        {project.invalid.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </div>
  );

  if (!desktop)
    return (
      <main className="ws-phone" data-testid="ws-project" data-project={id} data-state={project.state}>
        <p className="muted">
          <Link to="/projects">{t("workspace.back")}</Link>
        </p>
        <h1>{nameOf(project)}</h1>
        {stageView}
      </main>
    );

  return (
    <main className={`ws-page st${shownMode === "code" ? " is-code" : ""}`} data-testid="ws-project" data-project={id} data-state={project.state} data-mode={shownMode} data-edit={handle.state}>
      <header className="ws-top">
        <Link to="/projects" className="ws-crumb" data-testid="ws-back">
          {t("workspace.title")}
        </Link>
        <span className="ws-crumb-sep" aria-hidden="true">
          /
        </span>
        <h1 className="ws-name">{nameOf(project)}</h1>
        <span className={`ws-chip is-${project.state}`} data-testid="ws-state">
          {t(`workspace.state.${project.state}`)}
        </span>
        <span className="ws-grow" />
        <span className={`ws-edit is-${handle.state}`} data-testid="ws-edit">
          {t(STATE_KEY[handle.state])}
        </span>
        {pull && (
          <a className="ws-pull" href={pull.url} target="_blank" rel="noreferrer" data-testid="ws-pull">
            {t("workspace.pull", { number: pull.number })}
          </a>
        )}
        {saved && "error" in saved && (
          <span className="ws-wrong" data-testid="ws-save-failed">
            {t(`workspace.save_failed.${saved.error}`)}
          </span>
        )}
        {handle.state !== "merged" && (
          <button type="button" className="btn btn-mini btn-quiet" disabled={saving} title={t("workspace.discard_hint")} onClick={() => (confirming ? void handle.discard().then(() => setConfirming(false)) : setConfirming(true))} onBlur={() => setConfirming(false)} data-testid="ws-discard">
            {confirming ? t("workspace.discard_sure") : t("workspace.discard")}
          </button>
        )}
        <button type="button" className="btn btn-mini btn-primary" disabled={!handle.canCopy || saving || handle.state === "merged"} title={handle.canCopy ? t("workspace.save_hint") : t("workspace.save_off")} onClick={() => void save()} data-testid="ws-save">
          {saving ? t("workspace.saving") : t("workspace.save")}
        </button>
      </header>

      <nav className="ws-rail" role="tablist" aria-orientation="vertical" aria-label={t("workspace.modes")}>
        {WORKSPACE_MODES.map((m) => (
          <button key={m} type="button" role="tab" className="ws-rail-btn" aria-selected={shownMode === m} onClick={() => setMode(m)} disabled={!playable && !OPEN_WHEN_INVALID.includes(m)} data-testid={`ws-tab-${m}`}>
            {t(`workspace.mode.${m}`)}
          </button>
        ))}
      </nav>

      <aside className="ws-panel" aria-label={t(`workspace.mode.${shownMode}`)} data-testid={`ws-panel-${shownMode}`}>
        <header className="ws-panel-head">
          <h2>{t(`workspace.mode.${shownMode}`)}</h2>
          <p>{t(`workspace.mode_hint.${shownMode}`)}</p>
        </header>
        {shownMode === "play" && playable && <PlayPanel project={project} seed={seed} stage={shownStage} setSeed={setSeed} setStage={setStage} />}
        {(shownMode === "setup" || shownMode === "tuning") && playable && <SettingsPanel project={project} mode={shownMode} edit={handle.edit} />}
        {shownMode === "scoring" && playable && <ScoringPanel project={project} edit={handle.edit} />}
        {shownMode === "text" && playable && <TextPanel project={project} edit={handle.edit} />}
        {shownMode === "rules" && <RulesPanel project={project} />}
        {shownMode === "code" && (
          <Suspense fallback={<p className="ws-says">{t("app.loading")}</p>}>
            <CodeEditor source={project.files["parts.ts"] ?? ""} document={project.files["puzzle.json"] ?? ""} onChange={(text) => text !== project.files["parts.ts"] && handle.edit("parts.ts", text, "parts.ts edited in the code editor")} />
          </Suspense>
        )}
        {shownMode === "ready" && <ReadyPanel project={project} edit={handle.edit} />}
      </aside>

      <section className="ws-stage">{stageView}</section>
    </main>
  );
}
