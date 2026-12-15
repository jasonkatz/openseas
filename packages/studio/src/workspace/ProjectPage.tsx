import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ProjectBoard, t } from "@openseas/boards";
import { jsonFile, nameOf, type Project, type ProjectEntry } from "@openseas/projects";
import type { PullRef } from "@openseas/protocol";
import { shapeProblems, witnessPlayed, type Document, type Event, type Read } from "@openseas/puzzle";
import { Link } from "../router.jsx";
import { useMe } from "../service/me.js";
import { useMediaQuery } from "../practice/PracticeShell.jsx";
import { Caret, Tool } from "../studio/icons.jsx";
import { Menu, MenuButton, useMenu } from "../studio/Menu.jsx";
import { useAltKey } from "../studio/Transport.jsx";
import { WidePanel } from "../studio/wide.js";
import { useWideMotion } from "../studio/wideMotion.js";
import { BUNDLED } from "./bundle.js";
import { FilesPanel } from "./FilesPanel.jsx";
import { CodePanel, useWarmCode } from "./code/CodePanel.jsx";
import { changedIn, mergedOf, type Merged } from "./changed.js";
import { DocumentChapterBody } from "./chapters.jsx";
import { useCopies } from "./copies.js";
import { Divider, keptWidth } from "./Divider.jsx";
import { WorkspaceIcon } from "./icons.jsx";
import { Checks, chipLine, toLookAt, type CheckActions } from "./Checks.jsx";
import { CODE_KEY, type CodeFile } from "./code/files.js";
import { CODE_FILES, DOCUMENT_CHAPTERS, FACES, OPEN_ON_DOCUMENT, OPEN_WHEN_INVALID, RAIL, SKIN_PARTS, WIDENS, placeIn, type Chapter, type DocumentChapter, type Face, type Place, type SkinPart } from "./modes.js";
import { Measure, useMeasure } from "./Measure.jsx";
import { takeOfRound, withStarts } from "./measure.js";
import { ProjectChat } from "./ProjectChat.jsx";
import { docText, type Edit } from "./panels.jsx";
import { versionOwed, withHistoryLine, withMechanic } from "./sheet.js";
import { MotionPanel } from "./MotionPanel.jsx";
import { SoundsPanel, SpritesPanel } from "./SkinPanels.jsx";
import { WordsPanel } from "./WordsPanel.jsx";
import { Timeline, timelineNote, type ScenarioRow, type Scenarios } from "./Timeline.jsx";
import { ProjectTransport } from "./Transport.jsx";
import { useProject, type EditState, type ProjectHandle } from "./useProject.js";
import { acceptedScenario, readScenarios, saved as savedScenarios, scenarioOf, scenarioStands, takeOf, rerecorded, witnessOfScenario, witnessed, writeScenarios, writeWitnesses, type Scenario } from "./scenarios.js";
import { accepted, entriesAt, secondsOf, takeOfLog, under, type Take, type Under } from "./takes.js";
import { useRound } from "./useRound.js";
import { useSkinCues } from "./useSkinCues.js";


/**
 * Whether a chapter is opened wide, kept in the browser. A chapter opens as a sidebar and is widened by its button
 * (ADR 0156): the older page's panels opened wide until shut (ADR 0068), and keep their own switch.
 */
const WIDE_KEY = "openseas.workspace.wide";
function readWide(): boolean {
  try {
    return window.localStorage.getItem(WIDE_KEY) === "1";
  } catch {
    return false;
  }
}
function writeWide(wide: boolean): void {
  try {
    window.localStorage.setItem(WIDE_KEY, wide ? "1" : "0");
  } catch {
    /* private mode: the choice lasts as long as the page */
  }
}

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

/** The switch over the board (ADR 0153, ADR 0151): what the bench shows in its place. A project that cannot be played has only Checks. */
function Faces({ face, setFace, busy = false, look = 0, only = false }: { face: Face; setFace(face: Face): void; busy?: boolean; look?: number; only?: boolean }) {
  return (
    <div className="ws-faces" role="group" aria-label={t("workspace.face")} data-testid="ws-faces" data-face={face}>
      {FACES.map((f) => (
        <button key={f} type="button" className={f === face ? "is-on" : ""} aria-pressed={f === face} disabled={only && f !== "checks"} onClick={() => setFace(f)} data-testid={`ws-face-${f}`}>
          {t(`workspace.face.${f}`)}
          {f === "measure" && busy && <i className="ws-face-busy" aria-hidden="true" />}
          {f === "checks" && look > 0 && <i className="ws-face-look">{look}</i>}
        </button>
      ))}
    </div>
  );
}

/** The project's scenarios (ADR 0147 decision 14): read from its folder, each replayed on the project as it stands. */
function useScenarioRows(project: Project | null): { kept: readonly Scenario[]; rows: readonly ScenarioRow[] } {
  const text = project?.files["scenarios.json"];
  const composed = project?.composed ?? null;
  const kept = useMemo(() => readScenarios(text), [text]);
  const rows = useMemo(
    () =>
      kept.map((s) => {
        const st = composed ? scenarioStands(composed, s) : null;
        const at = !st ? 1 : st.broke !== null ? st.broke + 1 : st.diverged !== null ? st.diverged + 1 : null;
        return { name: s.name, state: !st || st.broke !== null ? ("breaks" as const) : st.diverged !== null ? ("diverges" as const) : ("holds" as const), at, entries: s.log.length };
      }),
    [kept, composed],
  );
  return { kept, rows };
}

/**
 * The board in the middle, in the device the older page stands its board in (ADR 0108): one bar of HUD,
 * the board drawn exactly as a player sees it, what the round last said, and a card when it is over. Under
 * it, the transport (ADR 0138): a new round, the same round again and a hint, and the clock of a round that
 * runs on one. A held round stands under a veil that takes every press, as on the older page.
 */
function Stage({ project, seed, stage, setSeed, setStage, bench, onOver, edit, play, face, setFace, kept, scenarioRows, onGoto }: { project: Project; seed: string; stage: string; setSeed(s: string): void; setStage(s: string): void; bench: boolean; onOver(round: Ended): void; edit: ProjectHandle["edit"]; play?: { readonly slot: HTMLElement | null; readonly on: boolean; set(on: boolean): void } | undefined; face: Face; setFace(face: Face): void; kept: readonly Scenario[]; scenarioRows: readonly ScenarioRow[]; onGoto(place: Place): void }) {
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
  const of = `${hashOf(project.files["puzzle.json"] ?? "")}.${hashOf(project.files["parts.ts"] ?? "")}`;
  const round = useRound(project.id, project.composed, seed, stage, of, again, onOpen);
  // What the bench shows in the board's place (ADR 0146 decision 9, ADR 0153): the board, or Measure's runs.
  // A run is of the project's rules and numbers: where the tiers start, its version and its history move no score.
  const measuredOf = useMemo(() => {
    const { evaluation: _e, version: _v, history: _h, ...scored } = doc;
    return `${hashOf(JSON.stringify(scored))}.${hashOf(project.files["parts.ts"] ?? "")}`;
  }, [doc, project.files]);
  const measured = useMeasure(project.id, project.files, measuredOf);
  const line = round.timeline;
  const reviewing = line?.reviewing ?? false;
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
  // The readouts follow the playhead (ADR 0146 decision 7): the entry under it, replayed on the project as it stands.
  const count = line ? Math.min(entriesAt(line.take, round.live, line.head), line.broke ?? Infinity) : 0;
  const at = useMemo(() => (project.composed && line ? under(project.composed, line.take, count) : null), [project.composed, line?.take, count]);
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
  const scenarios: Scenarios = {
    list: scenarioRows,
    open: (name) => {
      const s = kept.find((k) => k.name === name);
      if (s) line?.adopt(takeOf(s));
    },
    save: (take, at, name) => edit("scenarios.json", writeScenarios(savedScenarios(kept, scenarioOf(take, at, name, round.live))), `Scenario "${name}" saved`),
    remove: (name) => edit("scenarios.json", writeScenarios(kept.filter((k) => k.name !== name)), `Scenario "${name}" removed`),
    accepted: (take, stands) => {
      const s = kept.find((k) => k.name === take.scenario);
      if (s) edit("scenarios.json", writeScenarios(savedScenarios(kept, { ...s, records: accepted(take, stands).records.slice(0, s.log.length) })), `Scenario "${s.name}" accepted as it plays now`);
    },
  };
  // Play (ADR 0146 decision 10): the board alone. It is left by its button or by Escape, and what was played is a take on the timeline.
  // Entered from the middle of a take, it is left to where it was entered: that take on the board, the playhead on that move,
  // and what was played a branch under it.
  const inPlay = play?.on ?? false;
  const cameFrom = useRef<{ id: string; head: number } | null>(null);
  const leave = (): void => {
    const from = cameFrom.current;
    cameFrom.current = null;
    play?.set(false);
    if (from) line?.open(from.id, from.head);
  };
  const leaving = useRef(leave);
  leaving.current = leave;
  useEffect(() => {
    if (!inPlay) return;
    const key = (e: KeyboardEvent): void => {
      if (e.key === "Escape") leaving.current();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [inPlay]);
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
  // The stack of tracks grows a row a take, up to four, and the readouts' line stands under it where they fold:
  // the device gives up that much of the stage's height, so the board and the timeline are both in sight.
  const folded = !bench && at !== null;
  const more = (Math.min(4, line?.takes.length ?? 1) - 1) * 24 + 10 + (folded ? 22 : 0) + (play ? 34 : 0);
  // A phone's page is Play alone (ADR 0146 decision 10): the switch is the desktop's, as Play's own control is.
  const shown: Face = inPlay || play === undefined ? "board" : face;
  const measuring = shown === "measure";
  const checks: CheckActions = {
    openScenario: (name) => {
      scenarios.open(name);
      setFace("board");
    },
    acceptScenario: (name) => {
      const s = kept.find((k) => k.name === name);
      const st = s && project.composed ? scenarioStands(project.composed, s) : null;
      if (s && st) edit("scenarios.json", writeScenarios(savedScenarios(kept, acceptedScenario(s, st))), `Scenario "${name}" accepted as it plays now`);
    },
    removeScenario: scenarios.remove,
    keepScenario: (name) => {
      const s = kept.find((k) => k.name === name);
      const w = s && project.composed ? witnessOfScenario(project.composed, s) : null;
      if (w && !witnessed(project.witnesses, w)) edit("witness.json", writeWitnesses([...project.witnesses, w]), `Scenario "${name}" kept as a witness round`);
    },
    keptScenario: (name) => {
      const s = kept.find((k) => k.name === name);
      const w = s && project.composed ? witnessOfScenario(project.composed, s) : null;
      return w !== null && witnessed(project.witnesses, w);
    },
    openWitness: (w) => {
      if (!project.composed || !line) return;
      line.adopt(takeOfLog(project.composed, w.seed, w.stage, w.log as readonly ProjectEntry[], t("workspace.checks.witness_take", { seed: w.seed })));
      setFace("board");
    },
    recordWitnesses: () => {
      if (!project.composed) return;
      // A round a stage, played by the puzzle's own hint, and every round kept from a scenario recorded again as it plays now.
      const rounds = [...project.composed.document.ladder.map((s) => witnessPlayed(project.composed!, `witness-${s.stage}`, s.stage)), ...project.witnesses.filter((w) => !w.seed.startsWith("witness-")).map((w) => rerecorded(project.composed!, w))];
      edit("witness.json", writeWitnesses(rounds), `record ${rounds.length} witness ${rounds.length === 1 ? "round" : "rounds"}`);
    },
  };
  const deal = (
    <ProjectTransport
      clock={round.clock}
      over={over}
      reviewing={locked}
      stages={doc.ladder.map((s) => ({ stage: s.stage, name: say(`stage.${s.stage}`, s.stage) }))}
      stage={stage}
      seed={seed}
      setStage={setStage}
      setSeed={setSeed}
      onNew={onNew}
      onAgain={() => setAgain(again + 1)}
      gap={line && !round.live ? { value: line.gap, set: line.setGap } : undefined}
    />
  );
  return (
    <>
      {!inPlay && play && <Faces face={face} setFace={setFace} busy={measured.running} look={toLookAt(project, scenarioRows)} />}
      {shown === "checks" && <Checks project={project} scenarios={scenarioRows} actions={checks} onGoto={onGoto} />}
      {measuring && (
        <Measure
          doc={doc}
          of={measuredOf}
          measured={measured}
          onOpen={(played, name) => {
            if (!project.composed || !line) return;
            line.adopt(takeOfRound(project.composed, played, name));
            setFace("board");
          }}
          onStarts={(starts) => edit("puzzle.json", jsonFile(withStarts(doc, starts)), "Tier starts set from the three bots")}
        />
      )}
      <div hidden={shown !== "board"} className={`studio-device ws-device${locked ? " is-reviewing" : ""}`} style={{ "--w": width, "--h": height, "--ws-more": `${more}px` } as CSSProperties}>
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
                stage={round.round!.stage}
                skin={project.skin}
                words={project.words}
                round={`${project.id}/${round.key}`}
                events={round.events}
                seek={line?.seek ?? 0}
                interactive={!over && !held && !locked}
                hinted={null}
                onMove={(move) => round.move(move)}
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
                    {inPlay ? (
                      <>
                        <button type="button" className="btn btn-brass" onClick={() => setAgain(again + 1)} data-testid="ws-play-again">
                          {t("workspace.play.again")}
                        </button>
                        <button type="button" className="btn" onClick={leave} data-testid="ws-play-back">
                          {t("workspace.play.leave")}
                        </button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-brass" onClick={onNew} data-testid="ws-result-new">
                        {t("workspace.new_round")}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
          {/* What the round last said is heard, not drawn: nothing under the board moves it (ADR 0152). */}
          <p className="ws-unseen" role="status" data-testid="ws-says">
            {locked ? timelineNote(line) : over ? "" : round.refused ? say(round.refused, round.refused) : takes ? "" : t("workspace.no_gesture")}
          </p>
        </div>
        {locked && !inPlay && (
          <span className="ws-reviewing is-locked tip tip-below" data-tip={t("workspace.locked_says")} data-testid="ws-locked">
            <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3" />
            </svg>
            {t("workspace.locked_badge")}
          </span>
        )}
        {!locked && !over && !takes && !inPlay && (
          <span className="ws-reviewing is-quiet tip tip-below" data-tip={t("workspace.no_gesture")} data-testid="ws-no-gesture">
            {t("workspace.no_gesture_badge")}
          </span>
        )}
        {held && (
          <button type="button" className="studio-held" onClick={() => round.clock?.resume()} aria-label={t("studio.transport.resume")} data-testid="ws-held">
            <span>{t("studio.transport.held")}</span>
          </button>
        )}
        {bench && line && !inPlay && <Readouts doc={doc} now={now} at={at} take={line.take} say={say} />}
      </div>
      {line ? <Timeline line={line} now={now} fold={folded ? <Fold at={at} live={round.live} /> : undefined} scenarios={scenarios} deal={deal} rich={round.clock !== null || doc.ladder.length > 1} /> : <div className="ws-timeline st"><div className="tl-bar">{deal}</div></div>}
      {inPlay && line && (
        <div className="ws-play-top st" data-testid="ws-play-top">
          <span className="ws-play-lead">{line.take.from ? t("workspace.timeline.row_from", { n: String(line.take.n), seed: line.take.seed, from: String(line.take.from.n), at: String(line.take.from.at) }) : t("workspace.timeline.row", { n: String(line.take.n), seed: line.take.seed })}</span>
          <button type="button" className="btn btn-mini" onClick={leave} data-testid="ws-play-leave">
            {t("workspace.play.leave")} · Esc
          </button>
        </div>
      )}
      {play?.slot &&
        line &&
        createPortal(
          <span className="ws-play-pair" role="group" aria-label={t("workspace.play")}>
            <button
              type="button"
              className="btn btn-mini"
              title={t("workspace.play.fresh_hint")}
              onClick={() => {
                cameFrom.current = null;
                setAgain(again + 1);
                play.set(true);
              }}
              data-testid="ws-play-fresh"
            >
              <Tool icon="play" />
              {t("workspace.play")}
            </button>
            <button
              type="button"
              className="btn btn-mini"
              disabled={line.broke !== null || (over && !reviewing)}
              title={t("workspace.play.here_hint")}
              onClick={() => {
                // Mid-take it branches at the playhead; at a take's end it plays on and extends it.
                cameFrom.current = line.reviewing ? { id: line.take.id, head: line.head } : null;
                if (line.reviewing) line.branch();
                play.set(true);
              }}
              data-testid="ws-play-here"
            >
              {round.live ? t("workspace.play.from_time", { s: secondsOf(line.head) }) : line.head === 0 ? t("workspace.play.from_deal") : t("workspace.play.from_move", { n: String(line.head) })}
            </button>
          </span>,
          play.slot,
        )}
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

/** A line of what a move did: an event, how many times in a row it was reported, and what it was worth. */
interface Did {
  readonly step: number;
  readonly event: string;
  readonly times: number;
  readonly points: number | null;
  readonly sets: readonly { readonly id: string; readonly value: number }[];
  readonly tasks: readonly string[];
}

/**
 * The events the engine reported for one entry, as lines to read: in order, by the step of the cascade each
 * is part of. An event that carried points, set a gauge or touched a task has a line of its own; the same
 * event reported again and again with none of those is one line and a count. Nothing is added up.
 */
function didOf(events: readonly Event[]): Did[] {
  const lines: Did[] = [];
  let step = 0;
  for (const e of events) {
    step = e.step ?? step;
    const tasks = (e.tasks ?? []).map((k) => ("done" in k ? t("workspace.bench.task_done", { task: k.task }) : t("workspace.bench.task_opened", { task: k.task })));
    const plain = e.points === undefined && !e.sets?.length && tasks.length === 0;
    const last = lines.at(-1);
    if (plain && last && last.event === e.event && last.step === step && last.points === null && last.sets.length === 0 && last.tasks.length === 0) lines[lines.length - 1] = { ...last, times: last.times + 1 };
    else lines.push({ step, event: e.event, times: 1, points: e.points ?? null, sets: e.sets ?? [], tasks });
  }
  return lines;
}
const signed = (n: number): string => (n >= 0 ? `+${n}` : String(n));
/** How many lines of a move the bench shows before it says how many more there are. */
const DID_SHOWN = 14;

/**
 * The readouts beside the board (ADR 0146 decision 7, ADR 0148): on one side the round as it stands at the
 * playhead, on the other the move under it, what the engine reported for it step by step and the payouts that
 * name each event. They follow the playhead and the working copy, and compute no score. They are read, never
 * pressed: nothing in them takes a press or the focus, and they are not there where the stage has no room.
 */
function Readouts({ doc, now, at, take, say }: { doc: Document; now: Read; at: Under | null; take: Take; say(key: string, fallback: string): string }) {
  const played = at && at.index >= 0 ? take.records[at.index]?.score : undefined;
  const lines = at ? didOf(at.events) : [];
  const paidBy = (event: string): string => doc.payouts.filter((p) => (p.on as readonly string[]).includes(event)).map((p) => p.id).join(", ");
  const row = (label: string, value: string | number, dim = false) => (
    <span className={`ws-bench-row${dim ? " ws-bench-dim" : ""}`} key={label}>
      <span>{label}</span>
      <span />
      <span className={typeof value === "number" ? "mono" : "ws-bench-word"}>{value}</span>
    </span>
  );
  return (
    <>
      <aside className="ws-bench is-left st" aria-label={t("workspace.bench.round")} data-testid="ws-bench-round">
        <h3 className="panel-cap">{t("workspace.bench.round")}</h3>
        <div className="ws-bench-list">
          <span className="ws-bench-row">
            <span>{t("workspace.hud.score")}</span>
            <span />
            <b className="mono" data-testid="ws-bench-score">
              {now.score}
            </b>
          </span>
          {played !== undefined && played !== at!.after.score && row(t("workspace.bench.played"), played, true)}
          {row(t("workspace.bench.moves"), now.movesMade)}
          {now.streak > 0 && row(t("workspace.bench.streak"), now.streak)}
          {now.tier && row(t("workspace.hud.tier"), t(`workspace.tier.${now.tier}`))}
          {Object.entries(now.gauges).map(([id, v]) => row(id, v))}
          {Object.entries(now.stats).map(([id, v]) => row(id, v))}
          {now.tasks.map((k, i) => row(`${t("workspace.bench.task")} ${i + 1}`, k.task))}
          {row(t("workspace.timeline.take", { n: take.name ?? String(take.n) }), t("workspace.bench.seed", { seed: take.seed }), true)}
          {doc.ladder.length > 1 && row(t("workspace.stage"), say(`stage.${now.stage}`, now.stage), true)}
        </div>
      </aside>
      <aside className="ws-bench is-right st" aria-label={t("workspace.bench.move")} data-testid="ws-bench-paid">
        <h3 className="panel-cap">{t("workspace.bench.move")}</h3>
        {!at || at.index < 0 ? (
          <p className="ws-bench-none">{t("workspace.bench.deal")}</p>
        ) : (
          <div className="ws-bench-list" data-index={at.index}>
            <span className="ws-bench-row" data-testid="ws-bench-line">
              <span className="mono">{at.name ?? t("workspace.bench.tick")}</span>
              <span />
              <b className="mono">{signed(at.gained)}</b>
            </span>
            {lines.slice(0, DID_SHOWN).map((l, i) => (
              <span key={i} className="ws-bench-did" data-testid="ws-bench-did">
                {l.step > 0 && l.step !== lines[i - 1]?.step && <span className="ws-bench-dim ws-bench-step">{t("workspace.bench.step", { n: String(l.step) })}</span>}
                <span className={`ws-bench-row${l.points === null ? " ws-bench-dim" : ""}`}>
                  <span className="mono">{l.times > 1 ? t("workspace.bench.times", { event: l.event, times: String(l.times) }) : l.event}</span>
                  <span />
                  <span className="mono">{l.points ?? ""}</span>
                </span>
                {l.points !== null && paidBy(l.event) !== "" && <span className="ws-bench-dim ws-bench-by">{t("workspace.bench.paid_by", { payouts: paidBy(l.event) })}</span>}
                {l.sets.map((g) => (
                  <span key={g.id} className="ws-bench-row ws-bench-dim ws-bench-by">
                    <span className="mono">{g.id}</span>
                    <span />
                    <span className="mono">{g.value}</span>
                  </span>
                ))}
                {l.tasks.map((k, j) => (
                  <span key={j} className="ws-bench-dim ws-bench-by">
                    {k}
                  </span>
                ))}
              </span>
            ))}
            {lines.length > DID_SHOWN && <span className="ws-bench-dim">{t("workspace.bench.more", { n: String(lines.length - DID_SHOWN) })}</span>}
          </div>
        )}
      </aside>
    </>
  );
}

/** The readouts in one line under the tracks, where the bench has no room for them: the move under the playhead, what the score gained, and the events that carried points. */
function Fold({ at, live }: { at: Under; live: boolean }) {
  if (at.index < 0) return <span>{t("workspace.bench.deal")}</span>;
  const paid = didOf(at.events).filter((l) => l.points !== null);
  return (
    <>
      <b>{live ? (at.name ?? t("workspace.bench.tick")) : t("workspace.timeline.move", { n: String(at.index + 1) })}</b>
      <b className="mono">{signed(at.gained)}</b>
      {paid.slice(0, 4).map((l, i) => (
        <span key={i} className="mono">
          {l.event} {l.points}
        </span>
      ))}
    </>
  );
}

const STATE_KEY: Record<EditState, string> = { merged: "workspace.edit.merged", saving: "workspace.edit.saving", saved: "workspace.edit.saved", here: "workspace.edit.here", failed: "workspace.edit.failed" };

const mark = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** Where the edits stand, as a mark that says itself on hover: a tick as merged or in a working copy, an arrow on its way, a window with a dot in this browser only, a cross when lost. */
function EditMark({ state }: { state: EditState }) {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true">
      {state === "merged" || state === "saved" ? (
        <path d="M5 12.5l4.5 4.5L19 7.5" {...mark} />
      ) : state === "saving" ? (
        <path d="M12 19V6M6.5 11.5L12 6l5.5 5.5" {...mark} />
      ) : state === "failed" ? (
        <path d="M6 6l12 12M18 6L6 18" {...mark} />
      ) : (
        <>
          <path d="M4 6h16v13H4zM4 10h16" {...mark} />
          <circle cx="19.5" cy="5" r="3.2" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

/** A project's name as its words file has it, without opening the project. */
function nameIn(id: string, files: Readonly<Record<string, string>>): string {
  try {
    const name = (JSON.parse(files["words.json"] ?? "{}") as { name?: unknown }).name;
    return typeof name === "string" && name !== "" ? name : id;
  } catch {
    return id;
  }
}

/**
 * The project's own sheet, at the head of its menu (ADR 0159): its mechanic in one line, its version with what a
 * change owes it, the line the history keeps for the change, and the history, newest first.
 */
function Sheet({ id, name, doc, merged, edit }: { id: string; name: string; doc: Document; merged: Document | null; edit: Edit }) {
  const owed = versionOwed(merged, doc);
  const write = (next: Document, summary: string): void => {
    if (next !== doc) edit("puzzle.json", docText(next), summary);
  };
  const rises = owed !== null && (owed.owes || owed.raised);
  return (
    <section className="menu-sec ws-sheet" aria-label={t("workspace.sheet.about")} data-testid="ws-sheet">
      <div className="ws-sheet-head">
        <h3 className="ch-h">{name}</h3>
        <span className="mono ch-dim">{id}</span>
      </div>
      <h4 className="ws-sheet-h">{t("workspace.sheet.mechanic")}</h4>
      <Prose value={doc.mechanic} label={t("workspace.sheet.mechanic")} onChange={(text) => write(withMechanic(doc, text), "mechanic")} testId="sheet-mechanic" />
      <p className="ch-desc">{t("workspace.sheet.mechanic_says")}</p>
      <h4 className="ws-sheet-h">{t("workspace.sheet.version")}</h4>
      <div className="ws-sheet-version" data-testid="sheet-version" data-owes={rises ? "1" : "0"}>
        <span className="ws-sheet-n">{owed?.was ?? doc.version}</span>
        {rises && (
          <>
            <span className="ch-dim" aria-hidden="true">
              →
            </span>
            <span className="ws-sheet-n is-next">{owed.next}</span>
            <span className="ch-was">{t(owed.raised ? "workspace.sheet.when_merged" : "workspace.sheet.owed")}</span>
          </>
        )}
      </div>
      {rises && merged && (
        <>
          <p className="ch-desc">{t("workspace.sheet.minor_says")}</p>
          <Prose line value={owed.line} label={t("workspace.sheet.line", { version: owed.next })} placeholder={t("workspace.sheet.line_says", { version: owed.next })} onChange={(text) => write(withHistoryLine(merged, doc, text), `history ${owed.next}`)} testId="sheet-line" />
          <p className="ch-desc">{t("workspace.sheet.line_keeps", { version: owed.next })}</p>
        </>
      )}
      <h4 className="ws-sheet-h">{t("workspace.sheet.history")}</h4>
      <ol className="ws-sheet-history" data-testid="sheet-history">
        {[...doc.history].reverse().map((h) => (
          <li key={h.version}>
            <span className="ws-sheet-v">{h.version}</span>
            <span>{h.description}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A line or a few of wording, typed in place and written when it is left. */
function Prose({ value, label, placeholder, line = false, onChange, testId }: { value: string; label: string; placeholder?: string; line?: boolean; onChange(text: string): void; testId: string }) {
  const [text, setText] = useState(value);
  const [was, setWas] = useState(value);
  if (value !== was) {
    setWas(value);
    setText(value);
  }
  const leave = (): void => {
    if (text.trim() !== value) onChange(text.trim());
  };
  return line ? (
    <input type="text" className="ws-sheet-input" value={text} aria-label={label} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onBlur={leave} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} data-testid={testId} />
  ) : (
    <textarea className="ws-sheet-input" rows={3} value={text} aria-label={label} onChange={(e) => setText(e.target.value.replace(/\n/g, " "))} onBlur={leave} data-testid={testId} />
  );
}

/** The project on the page, and every other project a tap away: the merged ones and the person's own copies. */
function ProjectMenu({ id, name, project, merged, edit }: { id: string; name: string; project: Project; merged: Merged; edit: Edit }) {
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
      {project.document && <Sheet id={id} name={name} doc={project.document} merged={merged.document} edit={edit} />}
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
 * A project's page (ADR 0102, ADR 0146, ADR 0156): a bar across the top that says where the page is and what
 * becomes of the edits; a rail of chapters down the left edge, the open one a sidebar beside it, built from the
 * project's own files; and the bench in the middle in every chapter, the board with its timeline under it. With no
 * chapter open the board stands alone, with what the round paid read beside it. A chapter widens over the middle by
 * a button, the board flying to its place beside it (ADR 0138), and Code is always there; the edge between the two is
 * dragged. Pressing the open chapter's mark closes it. On a phone the page is the board alone.
 */
export function ProjectPage({ id }: { id: string }) {
  const handle = useProject(id);
  const me = useMe();
  // The chat is the signed-in owner's, where the service runs one and keeps working copies (ADR 0137).
  const chats = me !== "loading" && me?.chat === true && handle.canCopy;
  const desktop = useMediaQuery("(min-width: 900px)");
  // The chapter open beside the rail, or none: the bench alone. Skin and Code each remember which of theirs was open.
  const [at] = useState(() => placeIn(window.location.search));
  const [chapter, setChapter] = useState<Chapter | null>(at?.chapter ?? null);
  const [part, setPart] = useState<SkinPart>(at?.part ?? "drawings");
  const [file, setFile] = useState<CodeFile>(at?.file ?? "parts.ts");
  const [seed, setSeed] = useState(() => new URLSearchParams(window.location.search).get("seed") ?? "1");
  const [stage, setStage] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ pull: PullRef } | { error: string } | null>(null);
  const [saving, setSaving] = useState(false);
  // Discarding takes two presses: it closes a pull request and deletes a branch.
  const [confirming, setConfirming] = useState(false);
  // The piece and the cue open in their editors, kept while another mode shows.
  const [piece, setPiece] = useState<string | null>(null);
  const [cue, setCue] = useState<string | null>(null);
  // Where a link landed: the text key Words opens on, and the line Code shows. Each is a new object a press, so the same link lands again.
  const [wordAt, setWordAt] = useState<{ readonly key: string } | null>(null);
  const [codeAt, setCodeAt] = useState<{ readonly file: CodeFile; readonly line?: number; readonly find?: string; readonly define?: string } | null>(null);
  const [wide, setWide] = useState(readWide);
  const [query, setQuery] = useState("");
  // Play is apart from the rail (ADR 0146 decision 10): entered from the top bar, where the stage puts its two buttons.
  const [inPlay, setInPlay] = useState(false);
  const [playSlot, setPlaySlot] = useState<HTMLElement | null>(null);
  const play = useMemo(() => ({ slot: playSlot, on: inPlay, set: setInPlay }), [playSlot, inPlay]);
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
  const changed = useMemo(() => changedIn(handle.files, mergedFiles), [handle.files, mergedFiles]);

  const { kept, rows: scenarioRows } = useScenarioRows(project);
  const [face, setFace] = useState<Face>("board");

  const playable = project !== null && project.state !== "invalid";
  // An invalid project cannot be played or tuned: its page opens on what is wrong with it, and on its code.
  // While its document is still a puzzle document, Round and Board open too: a rename its code has not followed is seen there.
  const drawn = useMemo(() => Boolean(project?.document) && shapeProblems(project!.document).length === 0, [project]);
  const opens = (c: Chapter): boolean => playable || OPEN_WHEN_INVALID.includes(c) || (drawn && OPEN_ON_DOCUMENT.includes(c));
  const open: Chapter | null = chapter !== null && opens(chapter) ? chapter : null;
  const coded = open === "code";
  const filed = open === "files";
  const widened = wide && open !== null && WIDENS.includes(open);
  // Over the middle: a chapter opened wide, and Code and Files, which always are.
  const over = widened || coded || filed;
  // No chapter open: the board alone in the middle, with the readouts beside it.
  const bare = open === null;
  const toggleWide = (): void => {
    if (open === null || !WIDENS.includes(open)) return;
    setWide(!wide);
    writeWide(!wide);
  };
  useAltKey("Backslash", toggleWide);
  // The chapter sweeps open over the middle and the board flies to its place beside it, as on the older page.
  useWideMotion(bare ? "bare" : over ? "over" : "beside", panelAt, stageAt, restAt);
  const goto = (next: Place | null): void => {
    setChapter(next?.chapter ?? null);
    if (next?.part) setPart(next.part);
    if (next?.file) setFile(next.file);
    setWordAt(next?.key ? { key: next.key } : null);
    setCodeAt(next?.file && (next.line !== undefined || next.find !== undefined || next.define !== undefined) ? { file: next.file, ...(next.line !== undefined ? { line: next.line } : {}), ...(next.find !== undefined ? { find: next.find } : {}), ...(next.define !== undefined ? { define: next.define } : {}) } : null);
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
  const inDocument = open !== null && (DOCUMENT_CHAPTERS as readonly Chapter[]).includes(open);
  // A chapter of the document is searched, and so are Skin's words.
  const finds = (playable || inDocument) && (inDocument || (open === "skin" && part === "words"));
  const q = finds ? query.trim().toLowerCase() : "";
  const pull = saved && "pull" in saved ? saved.pull : handle.pull;
  const save = async (): Promise<void> => {
    setSaving(true);
    const r = await handle.save();
    setSaving(false);
    setSaved(typeof r === "string" ? { error: r } : { pull: r });
  };

  const stageView = playable ? (
    <Stage project={project} seed={seed} stage={shownStage} setSeed={setSeed} setStage={setStage} bench={bare && desktop} onOver={onOver} edit={handle.edit} play={desktop ? play : undefined} face={face} setFace={setFace} kept={kept} scenarioRows={scenarioRows} onGoto={goto} />
  ) : (
    <>
      {desktop && <Faces face="checks" setFace={() => undefined} only />}
      <Checks project={project} scenarios={[]} actions={null} onGoto={goto} />
    </>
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
      className={`studio ws-studio${inPlay && playable ? " is-playing" : ""}${coded ? " is-code" : ""}${widened ? " is-wide" : ""}${over ? " is-over" : ""}${bare ? " is-bare" : ""}${chats ? " has-chat" : ""}`}
      style={width ? ({ "--ws-code-w": width } as CSSProperties) : undefined}
      data-testid="ws-project"
      data-project={id}
      data-state={project.state}
      data-chapter={open ?? ""}
      data-part={open === "skin" ? part : open === "code" ? file : undefined}
      data-edit={handle.state}
      data-wide={widened ? "1" : "0"}
      data-playing={inPlay && playable ? "1" : "0"}
    >
      <header className="studio-top st">
        <div className="top-side">
          <Link to="/" className="btn btn-mini btn-quiet btn-sq" aria-label={t("workspace.back")} title={t("workspace.back")} data-testid="ws-back">
            <Back />
          </Link>
          <span className="top-wordmark">{t("studio.title")}</span>
          <span className="top-rule" aria-hidden="true" />
          <ProjectMenu id={id} name={nameOf(project)} project={project} merged={merged} edit={handle.edit} />
          {/* Nothing is marked for being as it should be: the chip is there only for what needs a look. */}
          <button type="button" hidden={project.state !== "invalid" && toLookAt(project, scenarioRows) === 0} className={`chip ws-state is-${project.state}${toLookAt(project, scenarioRows) > 0 ? " is-look" : ""}`} onClick={() => setFace("checks")} title={t("workspace.state.open")} data-testid="ws-state" data-look={toLookAt(project, scenarioRows)}>
            {chipLine(project, scenarioRows)}
          </button>
        </div>
        <div className="top-side">
          <span className={`ws-edit tip tip-below is-${handle.state}`} role="status" data-tip={t(STATE_KEY[handle.state])} data-testid="ws-edit">
            <EditMark state={handle.state} />
            <span className="ws-unseen">{t(STATE_KEY[handle.state])}</span>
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
              className={`btn btn-mini tip tip-below ws-discard ${confirming ? "btn-danger" : "btn-quiet btn-sq"}`}
              disabled={saving}
              aria-label={confirming ? t("workspace.discard_sure") : t("workspace.discard")}
              data-tip={t("workspace.discard_hint")}
              onClick={() => (confirming ? void handle.discard().then(() => setConfirming(false)) : setConfirming(true))}
              onBlur={() => setConfirming(false)}
              data-testid="ws-discard"
            >
              {confirming ? t("workspace.discard_sure") : <Tool icon="undo" />}
            </button>
          )}
          <span ref={setPlaySlot} className="ws-play-slot" />
          <button type="button" className="btn btn-mini btn-brass" disabled={!handle.canCopy || saving || handle.state === "merged"} title={handle.canCopy ? t("workspace.save_hint") : t("workspace.save_off")} onClick={() => void save()} data-testid="ws-save">
            {saving ? t("workspace.saving") : t("workspace.save")}
          </button>
        </div>
      </header>

      <nav className="studio-rail st" aria-label={t("workspace.chapters")}>
        {RAIL.map((c, i) =>
          c === null ? (
            <span key={i} className="rail-gap" aria-hidden="true" />
          ) : (
            // Pressing the open chapter's mark closes it: the bench alone has no entry of its own (ADR 0156).
            <button key={c} type="button" className="rail-btn" aria-pressed={open === c} aria-expanded={open === c} aria-label={t(`workspace.chapter.${c}`)} data-tip={t(`workspace.chapter.${c}`)} onClick={() => goto(open === c ? null : { chapter: c })} disabled={!opens(c)} data-testid={`ws-tab-${c}`}>
              <WorkspaceIcon mark={c} />
              {changed.chapters.has(c) && <i className="rail-dot" data-testid={`ws-tab-dot-${c}`} />}
            </button>
          ),
        )}
      </nav>

      {open !== null && (
      <aside
        ref={(el) => {
          panelAt.current = el;
          setPanel(el);
        }}
        className="studio-panel ws-chapter-panel st"
        aria-label={t(`workspace.chapter.${open}`)}
        data-testid={`ws-panel-${open}`}
      >
        <header className="panel-head">
          <div className="panel-title">
            <div className="ch-title">
              <h2>
                {t(`workspace.chapter.${open}`)}
                {changed.chapters.has(open) && <i className="ch-changed" title={t("workspace.chapter.changed")} data-testid="ws-chapter-changed" />}
              </h2>
              {open === "skin" && (
                <span className="ch-switch" role="tablist" aria-label={t("workspace.chapter.skin")}>
                  {SKIN_PARTS.map((x) => (
                    <button key={x} type="button" role="tab" className="tip tip-below" aria-selected={part === x} aria-label={t(`workspace.part.${x}`)} data-tip={t(`workspace.part.${x}`)} onClick={() => { setPart(x); setQuery(""); }} data-testid={`ws-part-${x}`}>
                      <WorkspaceIcon mark={x} size={16} />
                      {changed.parts.has(x) && <i className="rail-dot" data-testid={`ws-part-dot-${x}`} />}
                    </button>
                  ))}
                </span>
              )}
              {open === "code" && (
                <span className="ch-switch is-files" role="tablist" aria-label={t("workspace.chapter.code")}>
                  {CODE_FILES.map((x) => (
                    <button key={x} type="button" role="tab" aria-selected={file === x} onClick={() => setFile(x)} data-testid={`ws-file-${CODE_KEY[x]}`}>
                      <WorkspaceIcon mark={x} size={15} />
                      <span className="mono">{x}</span>
                      {changed.parts.has(x) && <i className="rail-dot" data-testid={`ws-file-dot-${CODE_KEY[x]}`} />}
                    </button>
                  ))}
                </span>
              )}
            </div>
            <span className="ch-tools">
              {WIDENS.includes(open) && (
                <button
                  type="button"
                  className="btn btn-mini btn-sq btn-quiet tip tip-below"
                  aria-pressed={widened}
                  aria-label={widened ? t("workspace.wide.close") : t("workspace.wide.open")}
                  data-tip={`${widened ? t("workspace.wide.close") : t("workspace.wide.open")} · Alt \\`}
                  onClick={toggleWide}
                  data-testid="ws-panel-wide"
                >
                  <WorkspaceIcon mark={widened ? "narrow" : "widen"} size={16} />
                </button>
              )}
              <button type="button" className="btn btn-mini btn-sq btn-quiet tip tip-below" aria-label={t("workspace.chapter.close")} data-tip={t("workspace.chapter.close")} onClick={() => goto(null)} data-testid="ws-panel-close">
                <WorkspaceIcon mark="close" size={16} />
              </button>
            </span>
          </div>
          <p className="ch-hint">{open === "skin" ? t(`workspace.part_hint.${part}`) : open === "code" ? t(`workspace.file_hint.${CODE_KEY[file]}`) : t(`workspace.chapter_hint.${open}`)}</p>
          {finds && (
            <div className="panel-tools">
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("workspace.find_in", { chapter: open === "skin" ? t("workspace.part.words") : t(`workspace.chapter.${open}`) })} aria-label={t("workspace.find")} data-testid="ws-find" />
            </div>
          )}
        </header>
        <div className={`panel-body${coded || filed ? " ws-code-body" : ""}${widened && open === "skin" ? " is-split" : ""}${!widened && open === "skin" ? " is-pinned" : ""}`}>
          <WidePanel.Provider value={widened}>
            {inDocument && <DocumentChapterBody chapter={open as DocumentChapter} project={project} edit={handle.edit} merged={merged} query={q} scores={scores} onGoto={goto} />}
            {open === "skin" && part === "words" && playable && (
              <div data-mode-panel="words">
                <WordsPanel project={project} edit={handle.edit} merged={merged} query={q} focus={wordAt} />
              </div>
            )}
            {open === "skin" && part === "drawings" && playable && (
              <div data-mode-panel="sprites">
                <SpritesPanel project={project} edit={handle.edit} focus={piece} onFocus={setPiece} />
              </div>
            )}
            {open === "skin" && part === "motion" && playable && (
              <div data-mode-panel="motion">
                <MotionPanel project={project} edit={handle.edit} onGoto={goto} />
              </div>
            )}
            {open === "skin" && part === "sounds" && playable && (
              <div data-mode-panel="sounds">
                <SoundsPanel project={project} edit={handle.edit} focus={cue} onFocus={setCue} />
              </div>
            )}
          </WidePanel.Provider>
          {filed && <FilesPanel files={handle.files ?? project.files} merged={mergedFiles} />}
          {coded && <CodePanel project={project} file={file} files={handle.files ?? project.files} merged={BUNDLED.get(id)?.files ?? null} edit={handle.edit} seek={codeAt?.file === file ? codeAt : null} />}
        </div>
        {over && panel && <Divider panel={panel} />}
      </aside>
      )}

      <div ref={stageAt} className="studio-stage">
        {stageView}
      </div>

      {chats && <ProjectChat project={project} handle={handle} at={restAt} />}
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
