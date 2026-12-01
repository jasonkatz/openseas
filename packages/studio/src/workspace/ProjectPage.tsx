import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ProjectBoard, t } from "@openseas/boards";
import { nameOf, type Project } from "@openseas/projects";
import type { PullRef } from "@openseas/protocol";
import type { Cell, Event } from "@openseas/puzzle";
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
import { ChecksPanel, RatingPanel, ScoringPanel, SettingsPanel, TextPanel, stateLine } from "./panels.jsx";
import { SoundsPanel, SpritesPanel } from "./SkinPanels.jsx";
import { Timeline, timelineNote } from "./Timeline.jsx";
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
function Stage({ project, seed, stage, setSeed, setStage, bench, rounds, onOver }: { project: Project; seed: string; stage: string; setSeed(s: string): void; setStage(s: string): void; bench: boolean; rounds: readonly Ended[]; onOver(round: Ended): void }) {
  const doc = project.document!;
  const [again, setAgain] = useState(0);
  // A take opened from the timeline puts its seed and stage on the transport, and deals nothing.
  const onOpen = useCallback(
    (s: string, st: string): void => {
      setSeed(s);
      setStage(st);
    },
    [setSeed, setStage],
  );
  const round = useRound(project.id, project.composed, seed, stage, `${hashOf(project.files["puzzle.json"] ?? "")}.${hashOf(project.files["parts.ts"] ?? "")}`, again, onOpen);
  const line = round.timeline;
  const reviewing = line?.reviewing ?? false;
  const [hinted, setHinted] = useState<{ key: string; cells: readonly Cell[] } | null>(null);
  // A board with no part that reads touches takes no move: the stock board has no gesture for the document's moves.
  const takes = project.board?.parts.some((p) => p.touch) ?? false;
  const now = round.now;
  // The skin is heard as it is seen (ADR 0136): each event sounds the cues the skin names for it.
  useSkinCues(project.skin, `${project.id}/${round.key}`, round.events, now !== null && now.ended !== null, line?.seek ?? 0);
  const say = (key: string, fallback: string): string => project.words[key] ?? fallback;
  // A round that ends is told to the page once, for Rating's scale: where play landed against the tiers.
  const endedScore = now && now.ended !== null && !reviewing ? now.score : null;
  useEffect(() => {
    if (endedScore !== null) onOver({ round: round.key, seed, score: endedScore, tier: now?.tier ?? null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.key, endedScore]);
  const paid = usePaid(round.key, round.events, now?.score ?? 0);
  // The device takes the shape of what the board draws, which may be more than its cells: a strip over them, a
  // tray under. The board says it on its canvas once it is mounted; until then the cells stand for it.
  const fit = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState<{ of: string; w: number; h: number } | null>(null);
  const sheetOf = `${project.id}/${round.key}`;
  useEffect(() => {
    const [w, h] = (fit.current?.querySelector("canvas")?.style.aspectRatio ?? "").split("/").map(Number);
    if (w && h && w > 0 && h > 0) setSheet((was) => (was && was.of === sheetOf && was.w === w && was.h === h ? was : { of: sheetOf, w, h }));
  }, [sheetOf, project.board, project.skin, project.words]);
  const onNew = (): void => setSeed(String((Number(seed) || 0) + 1));
  if (round.problem || !now)
    return (
      <Cannot>
        <p className="ws-wrong">{round.problem}</p>
      </Cannot>
    );
  // A board of rings is drawn unrolled, a ring a row and a sector a column, as the SDK lays it (ADR 0129).
  const height = sheet?.h ?? now.board.length;
  const width = sheet?.w ?? now.board[0]?.length ?? 0;
  const budget = now.movesLeft === null ? null : now.movesLeft + now.movesMade;
  const over = now.ended !== null;
  // A take reviewed away from its end is shown, not played: the board takes no touch, and no veil covers it.
  const held = round.clock !== null && round.clock.paused && !over && !reviewing && line?.broke === null;
  const locked = reviewing || (line?.broke ?? null) !== null;
  return (
    <>
      <div className={`studio-device ws-device${locked ? " is-reviewing" : ""}`} style={{ "--w": width, "--h": height } as CSSProperties}>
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
            <div ref={fit} className="ws-fit">
              <ProjectBoard
                board={project.board!}
                settings={round.round!.settings}
                skin={project.skin}
                words={project.words}
                round={`${project.id}/${round.key}`}
                events={round.events}
                seek={line?.seek ?? 0}
                interactive={!over && !held && !locked}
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
            {over && !locked && (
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
            {locked ? timelineNote(line) : over ? "" : round.refused ? say(round.refused, round.refused) : takes ? "" : t("workspace.no_gesture")}
          </p>
        </div>
        {held && (
          <button type="button" className="studio-held" onClick={() => round.clock?.resume()} aria-label={t("studio.transport.resume")} data-testid="ws-held">
            <span>{t("studio.transport.held")}</span>
          </button>
        )}
        {bench && <Bench paid={paid} rounds={rounds} now={round.key} />}
      </div>
      <ProjectTransport
        clock={round.clock}
        over={over}
        reviewing={locked}
        canHint={!over && !held && !locked && takes}
        stages={doc.ladder.map((s) => ({ stage: s.stage, name: say(`stage.${s.stage}`, s.stage) }))}
        stage={stage}
        seed={seed}
        setStage={setStage}
        setSeed={setSeed}
        onNew={onNew}
        onAgain={() => setAgain(again + 1)}
        onHint={() => setHinted({ key: `${round.key}/${round.events.length}`, cells: cellsOf(round.hint()) })}
        gap={line && !round.live ? { value: line.gap, set: line.setGap } : undefined}
      />
      {line && <Timeline line={line} />}
    </>
  );
}

/** A round finished on the page: its name, the seed it was dealt on, and where it landed. */
interface Ended {
  readonly round: string;
  readonly seed: string;
  readonly score: number;
  readonly tier: string | null;
}

/** What the round paid, a line each time the score moved: the events that carried points, and what the score gained. */
interface Paid {
  readonly n: number;
  readonly gained: number;
  readonly events: readonly { readonly event: string; readonly points: number }[];
}

/**
 * The round's pay as it is played, kept beside the board in Play. An event's points are what it is worth
 * before a multiplier that holds for the whole move, so a line shows both: each event's own, and what the
 * score gained. The deal's own events are not a line.
 */
function usePaid(key: string, events: readonly Event[], score: number): readonly Paid[] {
  const [log, setLog] = useState<{ key: string; seen: number; score: number; lines: readonly Paid[] }>({ key: "", seen: 0, score: 0, lines: [] });
  useEffect(() => {
    setLog((was) => {
      if (was.key !== key || events.length < was.seen) return { key, seen: events.length, score, lines: [] };
      if (events.length === was.seen && score === was.score) return was;
      const carried = events.slice(was.seen).flatMap((e) => (e.points ? [{ event: e.event, points: e.points }] : []));
      const gained = score - was.score;
      if (gained === 0 && carried.length === 0) return { ...was, seen: events.length };
      const n = (was.lines.at(-1)?.n ?? 0) + 1;
      return { key, seen: events.length, score, lines: [...was.lines, { n, gained, events: carried }].slice(-PAID_KEPT) };
    });
  }, [key, events, score]);
  return log.key === key ? log.lines : [];
}
const PAID_KEPT = 40;

/**
 * The bench beside the board in Play (ADR 0141): on one side what this round has paid, newest first, on the
 * other the rounds finished on the page. It is read, never pressed: nothing in it takes a press or the
 * focus, and it is not there where the stage has no room for it.
 */
function Bench({ paid, rounds, now }: { paid: readonly Paid[]; rounds: readonly Ended[]; now: string }) {
  const best = Math.max(0, ...rounds.map((r) => r.score));
  return (
    <>
      <aside className="ws-bench is-left st" aria-label={t("workspace.bench.rounds")} data-testid="ws-bench-rounds">
        <h3 className="panel-cap">{t("workspace.bench.rounds")}</h3>
        {rounds.length === 0 ? (
          <p className="ws-bench-none">{t("workspace.bench.no_rounds")}</p>
        ) : (
          <ol className="ws-bench-list">
            {[...rounds].reverse().slice(0, 12).map((r) => (
              <li key={r.round} className={`ws-bench-row${r.round === now ? " is-now" : ""}`} data-testid="ws-bench-round">
                <span className="mono ws-bench-dim">{t("workspace.bench.seed", { seed: r.seed })}</span>
                <span className="ws-bench-dim">{r.tier ? t(`workspace.tier.${r.tier}`) : ""}</span>
                <b className={`mono${r.score === best && rounds.length > 1 ? " is-best" : ""}`}>{r.score}</b>
              </li>
            ))}
          </ol>
        )}
      </aside>
      <aside className="ws-bench is-right st" aria-label={t("workspace.bench.paid")} data-testid="ws-bench-paid">
        <h3 className="panel-cap">{t("workspace.bench.paid")}</h3>
        {paid.length === 0 ? (
          <p className="ws-bench-none">{t("workspace.bench.no_paid")}</p>
        ) : (
          <ol className="ws-bench-list">
            {[...paid].reverse().slice(0, 12).map((l) => (
              <li key={l.n} className="ws-bench-line" data-testid="ws-bench-line">
                <span className="ws-bench-row">
                  <span className="mono ws-bench-dim">{l.n}</span>
                  <span />
                  <b className="mono">{l.gained >= 0 ? `+${l.gained}` : l.gained}</b>
                </span>
                {l.events.map((e, i) => (
                  <span key={i} className="ws-bench-row ws-bench-dim">
                    <span className="mono">{e.event}</span>
                    <span />
                    <span className="mono">{e.points}</span>
                  </span>
                ))}
              </li>
            ))}
          </ol>
        )}
      </aside>
    </>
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
 * the middle in every mode with the transport under it, and a status line under it all. Play has no panel
 * (ADR 0141): the board stands alone in the middle, the stage and the seed are on the transport, and what the
 * round paid and the rounds finished are read beside it. Any other mode but Checks opens its panel wide over
 * the middle, the board flying to its place beside it (ADR 0138); Rules and Board always do. The edge between
 * the two is dragged. On a phone it is the board alone.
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
  const [ended, setEnded] = useState<readonly Ended[]>([]);
  // A take replayed on a change ends again, perhaps on another score: it keeps its one line, with the score it ends on now.
  const onOver = useCallback((round: Ended): void => setEnded((all) => (all.some((r) => r.round === round.round) ? all.map((r) => (r.round === round.round ? round : r)) : [...all, round])), []);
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
  const shownMode: WorkspaceMode = playable || OPEN_WHEN_INVALID.includes(mode) ? mode : "checks";
  const widened = wide && WIDENS.includes(shownMode);
  // Over the middle: a mode opened wide, and the two that hold code, which always are.
  const over = widened || isCodeMode(shownMode);
  // Play has no panel (ADR 0141): the board alone in the middle, with the bench beside it.
  const bare = shownMode === "play" && playable;
  const toggleWide = (): void => {
    if (!WIDENS.includes(shownMode)) return;
    setWide(!wide);
    writeWide(!wide);
  };
  useAltKey("Backslash", toggleWide);
  // The panel sweeps open over the middle and the board flies to its place beside it, as on the older page.
  useWideMotion(bare ? "bare" : over ? "over" : "beside", panelAt, stageAt, restAt);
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
    <Stage project={project} seed={seed} stage={shownStage} setSeed={setSeed} setStage={setStage} bench={bare && desktop} rounds={ended} onOver={onOver} />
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
      className={`studio ws-studio${isCodeMode(shownMode) ? " is-code" : ""}${widened ? " is-wide" : ""}${over ? " is-over" : ""}${bare ? " is-bare" : ""}${chats ? " has-chat" : ""}`}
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
              {m === "checks" && project.state === "invalid" ? <i className="rail-dot ws-rail-wrong" /> : changed.has(m) && <i className="rail-dot" data-testid={`ws-tab-dot-${m}`} />}
            </button>
          ),
        )}
      </nav>

      {!bare && (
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
          {shownMode === "checks" && <ChecksPanel project={project} edit={handle.edit} />}
        </div>
        {over && panel && <Divider panel={panel} />}
      </aside>
      )}

      <div ref={stageAt} className="studio-stage">
        {stageView}
      </div>

      {chats && <ProjectChat project={project} handle={handle} at={restAt} />}

      <footer className="studio-status st" data-testid="ws-status">
        <span className={project.state === "invalid" ? "is-refused" : ""}>
          <i className={`status-dot ${project.state === "invalid" ? "is-refused" : project.lacks.length > 0 ? "is-busy" : ""}`} aria-hidden="true" />
          {t(stateLine(project))}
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
