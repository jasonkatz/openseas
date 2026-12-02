import { type KeyboardEvent, type PointerEvent } from "react";
import { t } from "@openseas/boards";
import { Tool } from "../studio/icons.jsx";
import { useAltKey } from "../studio/Transport.jsx";
import { secondsOf } from "./takes.js";
import type { Timeline as Line } from "./useRound.js";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The timeline's own marks: to the deal, a move back, a move on, to the end, and a branch. */
const MARKS = {
  start: <path d="M6 5v14M18 5l-9 7 9 7z" {...stroke} />,
  prev: <path d="M15 5l-7 7 7 7" {...stroke} strokeWidth={2.4} />,
  next: <path d="M9 5l7 7-7 7" {...stroke} strokeWidth={2.4} />,
  end: <path d="M18 5v14M6 5l9 7-9 7z" {...stroke} />,
  branch: <path d="M6 4v16M6 14c0-4 12-2 12-8M18 6V4M15 7l3-3 3 3" {...stroke} />,
} as const;
function Mark({ mark }: { mark: keyof typeof MARKS }) {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true">
      {MARKS[mark]}
    </svg>
  );
}

/**
 * The timeline under the board (ADR 0146 decision 6, ADR 0147): the take on the board laid out from its deal
 * to its end, a still take a cell a move and a ticking one in time with a tick at each move, and a playhead
 * set on it by a press, a drag or the keys. Away from the end the board is reviewed and takes no touch;
 * Branch starts a new take there. The takes kept of the project are picked from at its left. It plays a
 * take back at the bench's pace, a gap between moves or the clock's speed, and computes nothing of a round:
 * it moves the playhead, and the round shown is the engine's replay.
 */
export function Timeline({ line }: { line: Line }) {
  const still = line.unit === "moves";
  const { take, head, end, reach } = line;
  const span = Math.max(end, 1);
  const atEnd = !line.reviewing;
  useAltKey("KeyJ", () => line.step(-1));
  useAltKey("KeyL", () => line.step(1));
  useAltKey("KeyK", () => line.toggle());
  useAltKey("KeyB", () => line.reviewing && line.branch());

  /** Where on the take a point of the track falls, in the take's own measure. */
  /**
   * Where on the take a press of the track falls, in the take's own measure. A still take is cut into cells that
   * need not fill the track, so a press picks the cell nearest it; a ticking take is the strip of time itself.
   */
  const at = (e: PointerEvent<HTMLDivElement>): number => {
    if (still) {
      let best = 0;
      let gap = Infinity;
      e.currentTarget.querySelectorAll<HTMLElement>(".tl-cell").forEach((cell, i) => {
        const r = cell.getBoundingClientRect();
        const d = Math.abs(e.clientX - (r.left + r.width / 2));
        if (d < gap) [best, gap] = [i, d];
      });
      return best;
    }
    const box = (e.currentTarget.querySelector(".tl-time") ?? e.currentTarget).getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - box.left) / Math.max(1, box.width))) * end;
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const go: Record<string, () => void> = { ArrowLeft: () => line.step(-1), ArrowRight: () => line.step(1), Home: () => line.to(0), End: () => line.to(end) };
    const f = go[e.key];
    if (!f) return;
    e.preventDefault();
    f();
  };
  const where = still ? (head === 0 ? t("workspace.timeline.dealt") : t("workspace.timeline.at_move", { head: String(head), end: String(end) })) : t("workspace.timeline.at_time", { head: secondsOf(head), end: secondsOf(end) });
  const label = (n: number): string => (n === 0 ? t("workspace.timeline.dealt") : t("workspace.timeline.move", { n: String(n) }));
  const playLabel = line.playing ? t("workspace.timeline.hold") : t("workspace.timeline.play");
  const canPlay = line.reviewing ? head < reach : end > 0;

  return (
    <div className="ws-timeline st" data-testid="ws-timeline" data-head={Math.round(head)} data-end={Math.round(end)} data-reviewing={line.reviewing ? "1" : "0"} data-playing={line.playing ? "1" : "0"} data-take={take.n} data-unit={line.unit} onMouseDown={(e) => !(e.target instanceof HTMLSelectElement) && e.preventDefault()}>
      <div className="tl-bar" role="toolbar" aria-label={t("workspace.timeline")}>
        <label className="tp-field tl-take">
          <span className="tp-cap">{t("workspace.timeline.takes")}</span>
          <select
            value={take.id}
            aria-label={t("workspace.timeline.takes")}
            onChange={(e) => {
              line.open(e.target.value);
              e.currentTarget.blur();
            }}
            data-testid="tl-take"
          >
            {[...line.takes].reverse().map((k) => {
              const moves = String(k.log.length);
              return (
                <option key={k.id} value={k.id}>
                  {k.from ? t("workspace.timeline.take_from", { n: String(k.n), seed: k.seed, moves, from: String(k.from.n), at: String(k.from.at) }) : t("workspace.timeline.take_option", { n: String(k.n), seed: k.seed, moves })}
                </option>
              );
            })}
          </select>
        </label>
        <span className="tp-gap" aria-hidden="true" />
        <button type="button" className="tp-btn" disabled={head <= 0} onClick={() => line.to(0)} aria-label={t("workspace.timeline.start")} data-tip={t("workspace.timeline.start")} data-testid="tl-start">
          <Mark mark="start" />
        </button>
        <button type="button" className="tp-btn" disabled={head <= 0} onClick={() => line.step(-1)} aria-label={t("workspace.timeline.prev")} data-tip={`${t("workspace.timeline.prev")} · Alt J`} data-testid="tl-prev">
          <Mark mark="prev" />
        </button>
        <button type="button" className="tp-btn tp-main" disabled={!canPlay} onClick={() => line.toggle()} aria-label={playLabel} data-tip={`${playLabel} · Alt K`} data-testid="tl-play">
          <Tool icon={line.playing ? "pause" : "play"} />
        </button>
        <button type="button" className="tp-btn" disabled={atEnd || head >= reach} onClick={() => line.step(1)} aria-label={t("workspace.timeline.next")} data-tip={`${t("workspace.timeline.next")} · Alt L`} data-testid="tl-next">
          <Mark mark="next" />
        </button>
        <button type="button" className="tp-btn" disabled={atEnd || line.broke !== null} onClick={() => line.to(end)} aria-label={t("workspace.timeline.end")} data-tip={t("workspace.timeline.end")} data-testid="tl-end">
          <Mark mark="end" />
        </button>
        <span className="tl-where mono" data-testid="tl-where">
          {where}
        </span>
        <span className="tl-grow" aria-hidden="true" />
        <button type="button" className="tp-btn tl-branch" disabled={!line.reviewing} onClick={() => line.branch()} aria-label={t("workspace.timeline.branch_hint")} data-tip={`${t("workspace.timeline.branch_hint")} · Alt B`} data-testid="tl-branch">
          <Mark mark="branch" />
          <span>{t("workspace.timeline.branch")}</span>
        </button>
      </div>
      <div
        className={`tl-track${still ? " is-still" : " is-time"}`}
        role="slider"
        tabIndex={0}
        aria-label={t("workspace.timeline.take", { n: String(take.n) })}
        aria-valuemin={0}
        aria-valuemax={Math.round(end)}
        aria-valuenow={Math.round(head)}
        aria-valuetext={where}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.focus();
          line.to(at(e));
        }}
        onPointerMove={(e) => e.buttons === 1 && e.currentTarget.hasPointerCapture(e.pointerId) && line.to(at(e))}
        data-testid="tl-track"
      >
        {still ? (
          <span className="tl-cells">
            {Array.from({ length: end + 1 }, (_, i) => (
              <i key={i} className={`tl-cell${i === 0 ? " is-deal" : ""}${i > reach ? " is-lost" : ""}${i > head ? " is-after" : ""}${i === head ? " is-head" : ""}${take.from && i <= take.from.at && i > 0 ? " is-shared" : ""}`} title={label(i)} data-testid="tl-cell" />
            ))}
          </span>
        ) : (
          <span className="tl-time">
            <i className="tl-fill" style={{ width: `${(Math.min(head, end) / span) * 100}%` }} />
            {reach < end && <i className="tl-lost" style={{ left: `${(reach / span) * 100}%` }} />}
            {line.marks.map((m, i) => (
              <i key={i} className={`tl-tick${m > reach ? " is-lost" : ""}`} style={{ left: `${(m / span) * 100}%` }} />
            ))}
            <i className="tl-head" style={{ left: `${(Math.min(head, end) / span) * 100}%` }} />
          </span>
        )}
      </div>
    </div>
  );
}

/** What the line under the board says while a take is reviewed: that it takes no touch, or where the rules now refuse it. */
export function timelineNote(line: Line | null): string | null {
  if (!line) return null;
  if (line.broke !== null) return t("workspace.timeline.broke", { n: String(line.broke + 1) });
  return line.reviewing ? t("workspace.timeline.reviewing") : null;
}
