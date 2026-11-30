import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ProjectBoard, t } from "@openseas/boards";
import { nameOf, type Project } from "@openseas/projects";
import type { PullRef } from "@openseas/protocol";
import type { Cell } from "@openseas/puzzle";
import { Link } from "../router.jsx";
import { useMe } from "../service/me.js";
import { useMediaQuery } from "../practice/PracticeShell.jsx";
import { Caret, Tool } from "../studio/icons.jsx";
import { Menu, MenuButton, useMenu } from "../studio/Menu.jsx";
import { useAltKey } from "../studio/Transport.jsx";
import { WidePanel, readWide, writeWide } from "../studio/wide.js";
import { useWideMotion } from "../studio/wideMotion.js";
import { BUNDLED } from "./bundle.js";
import { CodePanel, useWarmCode } from "./code/CodePanel.jsx";
import { changedModes, mergedOf } from "./changed.js";
import { useCopies } from "./copies.js";
import { Divider, keptWidth } from "./Divider.jsx";
import { WorkspaceIcon } from "./icons.jsx";
import { CODE_MODES, FINDS, OPEN_WHEN_INVALID, WIDENS, WORKSPACE_RAIL, isCodeMode, type WorkspaceMode } from "./modes.js";
import { ProjectChat } from "./ProjectChat.jsx";
import { RatingPanel, ReadyPanel, ScoringPanel, SettingsPanel, TextPanel } from "./panels.jsx";
import { SoundsPanel, SpritesPanel } from "./SkinPanels.jsx";
import { ProjectTransport } from "./Transport.jsx";
import { useProject, type EditState } from "./useProject.js";
import { cellsOf, useRound } from "./useRound.js";
import { useSkinCues } from "./useSkinCues.js";


/** A short, stable name for a text: the round on the board starts again when the document changes. */
function hashOf(text: string): string {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** What stands in the device when there is no board to draw: why not, in the device's own card. */
function Cannot({ testId, children }: { testId?: string; children: ReactNode }) {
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
 * it, the transport (ADR 0138): a new round, the same round again and a hint, and the clock of a round that
 * runs on one. A held round stands under a veil that takes every press, as on the older page.
 */
function Stage({ project, seed, stage, onNew, onOver }: { project: Project; seed: string; stage: string; onNew(): void; onOver(round: string, score: number): void }) {
  const doc = project.document!;
  const [again, setAgain] = useState(0);
  const round = useRound(project.composed, seed, stage, `${hashOf(project.files["puzzle.json"] ?? "")}.${hashOf(project.files["parts.ts"] ?? "")}.${again}`);
  const [hinted, setHinted] = useState<{ key: string; cells: readonly Cell[] } | null>(null);
  // A board with no part that reads touches takes no move: the stock board has no gesture for the document's moves.
  const takes = project.board?.parts.some((p) => p.touch) ?? false;
  const now = round.now;
  // The skin is heard as it is seen (ADR 0136): each event sounds the cues the skin names for it.
  useSkinCues(project.skin, `${project.id}/${round.key}`, round.events, now !== null && now.ended !== null);
  const say = (key: string, fallback: string): string => project.words[key] ?? fallback;
  // A round that ends is told to the page once, for Rating's scale: where play landed against the tiers.
  const endedScore = now && now.ended !== null ? now.score : null;
  useEffect(() => {
    if (endedScore !== null) onOver(round.key, endedScore);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.key, endedScore]);
  if (round.problem || !now)
    return (
      <Cannot>
        <p className="ws-wrong">{round.problem}</p>
      </Cannot>
    );
  // A board of rings is drawn unrolled, a ring a row and a sector a column, as the SDK lays it (ADR 0129).
  const height = now.board.length;
  const width = now.board[0]?.length ?? 0;
  const budget = now.movesLeft === null ? null : now.movesLeft + now.movesMade;
  const over = now.ended !== null;
  const held = round.clock !== null && round.clock.paused && !over;
  return (
    <>
      <div className="studio-device ws-device" style={{ "--w": width, "--h": height } as CSSProperties}>
        <div className="page puzzle puzzle-compact play ws-play">
          <header className="puzzle-bar puzzle-bar-compact ws-bar">
            <section
              className="hud-strip"
              data-testid="ws-board"
              data-score={now.score}
              data-moves-left={now.movesLeft ?? ""}
              data-ended={now.ended ?? ""}
              data-board={now.board.map((r) => r.map((p) => (p ? String(p.kind ?? p.state ?? p.piece) : "0")).join("")).join("/")}
            >
              <div className="stat stat-score">
                <span className="stat-label">
                  {t("workspace.hud.score")}
                  {doc.ladder.length > 1 && <span className="stage-chip">{say(`stage.${now.stage}`, now.stage)}</span>}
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
                  <span className="stat-label">{now.movesLeft === null ? t("workspace.hud.moves") : t("workspace.hud.moves_left")}</span>
                  <span className="stat-value" data-testid="ws-moves">
                    {now.movesLeft ?? now.movesMade}
                  </span>
                  {budget !== null && budget > 0 && (
                    <span className="bar bar-moves" aria-hidden="true">
                      <i style={{ width: `${(now.movesLeft! / budget) * 100}%` }} />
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
              <ProjectBoard
                board={project.board!}
                settings={round.round!.settings}
                skin={project.skin}
                words={project.words}
                round={`${project.id}/${round.key}`}
                events={round.events}
                interactive={!over && !held}
                hinted={hinted && hinted.key === `${round.key}/${round.events.length}` ? hinted.cells : null}
                onMove={(move) => {
                  setHinted(null);
                  round.move(move);
                }}
                preview={round.preview}
                label={say("how_to", t("workspace.board_label"))}
                testId="ws-canvas"
              />
            </div>
            {over && (
              <div className="board-veil">
                <div className="veil-card" data-testid="ws-result">
                  <p className="eyebrow">{t("workspace.round_over")}</p>
                  <h2>{t("workspace.ended", { score: now.score })}</h2>
                  {now.tier && <p className="how">{t(`workspace.tier.${now.tier}`)}</p>}
                  <div className="stack">
                    <button type="button" className="btn btn-brass" onClick={onNew} data-testid="ws-result-new">
                      {t("workspace.new_round")}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
          <p className="ws-says-line" role="status" data-testid="ws-says">
            {over ? "" : round.refused ? say(round.refused, round.refused) : takes ? "" : t("workspace.no_gesture")}
          </p>
        </div>
        {held && (
          <button type="button" className="studio-held" onClick={() => round.clock?.resume()} aria-label={t("studio.transport.resume")} data-testid="ws-held">
            <span>{t("studio.transport.held")}</span>
          </button>
        )}
      </div>
      <ProjectTransport clock={round.clock} over={over} canHint={!over && !held && takes} onNew={onNew} onAgain={() => setAgain(again + 1)} onHint={() => setHinted({ key: `${round.key}/${round.events.length}`, cells: cellsOf(round.hint()) })} />
    </>
  );
}

/** The Play panel: the stage and the seed the round is dealt on, and how the puzzle is played. */
function PlayPanel({ project, seed, stage, setSeed, setStage }: { project: Project; seed: string; stage: string; setSeed(s: string): void; setStage(s: string): void }) {
  const ladder = project.document!.ladder;
  const intro = project.words[`stage.${stage}_intro`];
  return (
    <div className="tune" data-testid="ws-play-panel">
      <section className="panel-sec">
        <h3 className="panel-cap">{t("workspace.stage")}</h3>
        <select value={stage} aria-label={t("workspace.stage")} onChange={(e) => setStage(e.target.value)} data-testid="ws-stage">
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
        <input type="text" className="mono" value={seed} spellCheck={false} autoCapitalize="none" aria-label={t("workspace.seed")} onChange={(e) => setSeed(e.target.value)} data-testid="ws-seed" />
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

const STATE_KEY: Record<EditState, string> = { merged: "workspace.edit.merged", saving: "workspace.edit.saving", saved: "workspace.edit.saved", here: "workspace.edit.here", failed: "workspace.edit.failed" };
/** The dot beside where the edits stand: green in a working copy or as merged, amber on its way or in this browser only, red when lost. */
const STATE_DOT: Record<EditState, string> = { merged: "", saving: "is-busy", saved: "", here: "is-busy", failed: "is-refused" };

/** A project's name as its words file has it, without opening the project. */
function nameIn(id: string, files: Readonly<Record<string, string>>): string {
  try {
    const name = (JSON.parse(files["words.json"] ?? "{}") as { name?: unknown }).name;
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
    if (copies.state === "ready") for (const [pid, c] of copies.copies) names.set(pid, nameIn(pid, c.files));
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
          <Link key={pid} to={`/projects/${pid}`} className="menu-item" aria-current={pid === id ? "page" : undefined} onClick={() => menu.setOpen(false)} data-testid={`ws-goto-${pid}`}>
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
 * the middle in every mode with the transport under it, and a status line under it all. Any mode but Play
 * and Ready opens its panel wide over the middle, the board flying to its place beside it (ADR 0138); Rules
 * and Board always do. The edge between the two is dragged. On a phone it is the board alone.
 */
export function ProjectPage({ id }: { id: string }) {
  const handle = useProject(id);
  const me = useMe();
  // The chat is the signed-in owner's, where the service runs one and keeps working copies (ADR 0137).
  const chats = me !== "loading" && me?.chat === true && handle.canCopy;
  const desktop = useMediaQuery("(min-width: 900px)");
  const [mode, setMode] = useState<WorkspaceMode>("play");
  const [seed, setSeed] = useState(() => new URLSearchParams(window.location.search).get("seed") ?? "1");
  const [stage, setStage] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ pull: PullRef } | { error: string } | null>(null);
  const [saving, setSaving] = useState(false);
  // Discarding takes two presses: it closes a pull request and deletes a branch.
  const [confirming, setConfirming] = useState(false);
  // The piece and the cue open in their editors, kept while another mode shows.
  const [piece, setPiece] = useState<string | null>(null);
  const [cue, setCue] = useState<string | null>(null);
  const [wide, setWide] = useState(readWide);
  const [query, setQuery] = useState("");
  // The rounds finished on the page, by the round's own name, for Rating's scale.
  const [ended, setEnded] = useState<readonly { round: string; score: number }[]>([]);
  const onOver = useCallback((round: string, score: number): void => setEnded((all) => (all.some((r) => r.round === round) ? all : [...all, { round, score }])), []);
  const scores = useMemo(() => ended.map((r) => r.score), [ended]);
  // The edge of a panel opened over the middle stands where it was last dragged to, from the first paint.
  const [width] = useState(keptWidth);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const panelAt = useRef<HTMLElement | null>(null);
  const stageAt = useRef<HTMLDivElement>(null);
  const restAt = useRef<HTMLElement>(null);
  const project = handle.project;
  const fullStage = useMemo(() => project?.document?.ladder.at(-1)?.stage ?? "full", [project]);
  // The code editor is large: it is made ready while the page is idle, so Rules and Board open at once.
  useWarmCode(desktop ? project : null);
  const mergedFiles = BUNDLED.get(id)?.files ?? null;
  const merged = useMemo(() => mergedOf(mergedFiles), [mergedFiles]);
  const changed = useMemo(() => changedModes(handle.files, mergedFiles), [handle.files, mergedFiles]);

  const playable = project !== null && project.state !== "invalid";
  // An invalid project cannot be played or tuned: its page opens on what is wrong with it.
  const shownMode: WorkspaceMode = playable || OPEN_WHEN_INVALID.includes(mode) ? mode : "ready";
  const widened = wide && WIDENS.includes(shownMode);
  // Over the middle: a mode opened wide, and the two that hold code, which always are.
  const over = widened || isCodeMode(shownMode);
  const toggleWide = (): void => {
    if (!WIDENS.includes(shownMode)) return;
    setWide(!wide);
    writeWide(!wide);
  };
  useAltKey("Backslash", toggleWide);
  // The panel sweeps open over the middle and the board flies to its place beside it, as on the older page.
  useWideMotion(over ? "over" : "beside", panelAt, stageAt, restAt);
  const goto = (next: WorkspaceMode): void => {
    setMode(next);
    setQuery("");
  };

  if (handle.found === false)
    return (
      <main className="page" data-testid="ws-unknown">
        <h1>{t("workspace.unknown_title")}</h1>
        <p className="muted">{t("workspace.unknown", { id })}</p>
        <Link to="/">{t("workspace.back")}</Link>
      </main>
    );
  if (!project) return <p className="page muted">{t("app.loading")}</p>;

  const shownStage = stage ?? fullStage;
  const finds = FINDS.includes(shownMode) && playable;
  const q = finds ? query.trim().toLowerCase() : "";
  const pull = saved && "pull" in saved ? saved.pull : handle.pull;
  const save = async (): Promise<void> => {
    setSaving(true);
    const r = await handle.save();
    setSaving(false);
    setSaved(typeof r === "string" ? { error: r } : { pull: r });
  };

  const stageView = playable ? (
    <Stage project={project} seed={seed} stage={shownStage} onNew={() => setSeed(String((Number(seed) || 0) + 1))} onOver={onOver} />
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
      <main className="ws-phone" data-testid="ws-project" data-project={id} data-state={project.state}>
        <header className="ws-phone-top st">
          <Link to="/" className="btn btn-mini btn-quiet btn-sq" aria-label={t("workspace.back")} title={t("workspace.back")} data-testid="ws-back">
            <Back />
          </Link>
          <h1 className="ws-name">{nameOf(project)}</h1>
        </header>
        <div className="studio-stage">{stageView}</div>
      </main>
    );

  return (
    <main
      className={`studio ws-studio${isCodeMode(shownMode) ? " is-code" : ""}${widened ? " is-wide" : ""}${over ? " is-over" : ""}${chats ? " has-chat" : ""}`}
      style={width ? ({ "--ws-code-w": width } as CSSProperties) : undefined}
      data-testid="ws-project"
      data-project={id}
      data-state={project.state}
      data-mode={shownMode}
      data-edit={handle.state}
      data-wide={widened ? "1" : "0"}
    >
      <header className="studio-top st">
        <div className="top-side">
          <Link to="/" className="btn btn-mini btn-quiet btn-sq" aria-label={t("workspace.back")} title={t("workspace.back")} data-testid="ws-back">
            <Back />
          </Link>
          <span className="top-wordmark">{t("studio.title")}</span>
          <span className="top-rule" aria-hidden="true" />
          <ProjectMenu id={id} name={nameOf(project)} />
          <span className={`chip ws-state is-${project.state}`} data-testid="ws-state">
            {t(`workspace.state.${project.state}`)}
          </span>
        </div>
        <div className="top-side">
          <span className={`draft-status ws-edit is-${handle.state}`} data-testid="ws-edit">
            <i className={`status-dot ${STATE_DOT[handle.state]}`} aria-hidden="true" />
            <span>{t(STATE_KEY[handle.state])}</span>
          </span>
          {pull && (
            <a className="ws-pull" href={pull.url} target="_blank" rel="noreferrer" data-testid="ws-pull">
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
              className={`btn btn-mini tip tip-below ${confirming ? "btn-danger" : "btn-quiet btn-sq"}`}
              disabled={saving}
              aria-label={confirming ? t("workspace.discard_sure") : t("workspace.discard")}
              data-tip={t("workspace.discard_hint")}
              onClick={() => (confirming ? void handle.discard().then(() => setConfirming(false)) : setConfirming(true))}
              onBlur={() => setConfirming(false)}
              data-testid="ws-discard"
            >
              {confirming ? t("workspace.discard_sure") : <Tool icon="remove" />}
            </button>
          )}
          <button type="button" className="btn btn-mini btn-brass" disabled={!handle.canCopy || saving || handle.state === "merged"} title={handle.canCopy ? t("workspace.save_hint") : t("workspace.save_off")} onClick={() => void save()} data-testid="ws-save">
            {saving ? t("workspace.saving") : t("workspace.save")}
          </button>
        </div>
      </header>

      <nav className="studio-rail st" role="tablist" aria-orientation="vertical" aria-label={t("workspace.modes")}>
        {WORKSPACE_RAIL.map((m, i) =>
          m === null ? (
            <span key={i} className="rail-gap" aria-hidden="true" />
          ) : (
            <button key={m} type="button" role="tab" className="rail-btn" aria-selected={shownMode === m} aria-label={t(`workspace.mode.${m}`)} data-tip={t(`workspace.mode.${m}`)} onClick={() => goto(m)} disabled={!playable && !OPEN_WHEN_INVALID.includes(m)} data-testid={`ws-tab-${m}`}>
              <WorkspaceIcon mode={m} />
              {m === "ready" && project.state === "invalid" ? <i className="rail-dot ws-rail-wrong" /> : changed.has(m) && <i className="rail-dot" data-testid={`ws-tab-dot-${m}`} />}
            </button>
          ),
        )}
      </nav>

      <aside
        ref={(el) => {
          panelAt.current = el;
          setPanel(el);
        }}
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
            {WIDENS.includes(shownMode) && (
              <button
                type="button"
                className="btn btn-mini btn-sq btn-quiet tip tip-below"
                aria-pressed={widened}
                aria-label={widened ? t("workspace.wide.close") : t("workspace.wide.open")}
                data-tip={`${widened ? t("workspace.wide.close") : t("workspace.wide.open")} · Alt \\`}
                onClick={toggleWide}
                data-testid="ws-panel-wide"
              >
                <Tool icon={widened ? "collapse" : "expand"} />
              </button>
            )}
          </div>
          {finds && (
            <div className="panel-tools">
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("workspace.find")} aria-label={t("workspace.find")} data-testid="ws-find" />
            </div>
          )}
        </header>
        <div className={`panel-body${isCodeMode(shownMode) ? " ws-code-body" : ""}${widened && (shownMode === "sprites" || shownMode === "sounds") ? " is-split" : ""}`}>
          {shownMode === "play" && playable && <PlayPanel project={project} seed={seed} stage={shownStage} setSeed={setSeed} setStage={setStage} />}
          {(shownMode === "setup" || shownMode === "tuning") && playable && <SettingsPanel project={project} mode={shownMode} edit={handle.edit} merged={merged} query={q} />}
          {shownMode === "scoring" && playable && <ScoringPanel project={project} edit={handle.edit} merged={merged} query={q} />}
          <WidePanel.Provider value={widened}>{shownMode === "rating" && playable && <RatingPanel project={project} edit={handle.edit} merged={merged} query={q} scores={scores} />}</WidePanel.Provider>
          {shownMode === "text" && playable && <TextPanel project={project} edit={handle.edit} merged={merged} query={q} />}
          <WidePanel.Provider value={widened}>
            {shownMode === "sprites" && playable && (
              <div data-mode-panel="sprites">
                <SpritesPanel project={project} edit={handle.edit} focus={piece} onFocus={setPiece} />
              </div>
            )}
            {shownMode === "sounds" && playable && (
              <div data-mode-panel="sounds">
                <SoundsPanel project={project} edit={handle.edit} focus={cue} onFocus={setCue} />
              </div>
            )}
          </WidePanel.Provider>
          {isCodeMode(shownMode) && <CodePanel project={project} file={CODE_MODES[shownMode]} files={handle.files ?? project.files} merged={BUNDLED.get(id)?.files ?? null} edit={handle.edit} />}
          {shownMode === "ready" && <ReadyPanel project={project} edit={handle.edit} />}
        </div>
        {over && panel && <Divider panel={panel} />}
      </aside>

      <div ref={stageAt} className="studio-stage">
        {stageView}
      </div>

      {chats && <ProjectChat project={project} handle={handle} at={restAt} />}

      <footer className="studio-status st" data-testid="ws-status">
        <span className={project.state === "invalid" ? "is-refused" : ""}>
          <i className={`status-dot ${project.state === "invalid" ? "is-refused" : project.state === "valid" ? "is-busy" : ""}`} aria-hidden="true" />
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
      <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
