import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { t } from "@openseas/boards";
import { Tool } from "../studio/icons.jsx";
import { Menu, MenuButton, useMenu } from "../studio/Menu.jsx";
import { useAltKey } from "../studio/Transport.jsx";
import { endOf, entriesAt, repaid, secondsOf, stacked, type Row, type Standing, type Take } from "./takes.js";
import type { Timeline as Line } from "./useRound.js";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The timeline's own marks: to the deal, a move back, a move on, to the end, a branch, a pin, the snippet on repeat, and a take dropped. */
const MARKS = {
  start: <path d="M6 5v14M18 5l-9 7 9 7z" {...stroke} />,
  prev: <path d="M15 5l-7 7 7 7" {...stroke} strokeWidth={2.4} />,
  next: <path d="M9 5l7 7-7 7" {...stroke} strokeWidth={2.4} />,
  end: <path d="M18 5v14M6 5l9 7-9 7z" {...stroke} />,
  // A line that forks: two ends of one line and a third that leaves it.
  branch: (
    <>
      <path d="M6 3v12M18 9a9 9 0 0 1-9 9" {...stroke} />
      <circle cx="18" cy="6" r="3" {...stroke} />
      <circle cx="6" cy="18" r="3" {...stroke} />
    </>
  ),
  accept: <path d="M5 12.5l4.5 4.5L19 7.5" {...stroke} />,
  unpin: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" {...stroke} />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.6" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <circle cx="19" cy="12" r="1.6" fill="currentColor" />
    </>
  ),
  pin: <path d="M12 21v-7M7 3h10l-1 6 3 5H5l3-5z" {...stroke} />,
  loop: <path d="M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3" {...stroke} />,
  discard: <path d="M6 6l12 12M18 6L6 18" {...stroke} />,
  scenarios: <path d="M6 3h12v18l-6-4-6 4z" {...stroke} />,
} as const;
function Mark({ mark }: { mark: keyof typeof MARKS }) {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true">
      {MARKS[mark]}
    </svg>
  );
}

/** A scenario as the timeline lists it: its name, how it stands on the project as it is now, and where that shows. */
export interface ScenarioRow {
  readonly name: string;
  readonly state: "holds" | "diverges" | "breaks";
  /** The move it diverges or breaks at, counted from 1; null where it holds. */
  readonly at: number | null;
  readonly entries: number;
}

/** The project's scenarios as the timeline uses them (ADR 0147 decision 14): listed, opened as a take, saved from a pin, removed, and rewritten on Accept. */
export interface Scenarios {
  readonly list: readonly ScenarioRow[];
  open(name: string): void;
  /** Saves a take up to a pin under a name; a scenario of that name is replaced. */
  save(take: Take, at: number, name: string): void;
  remove(name: string): void;
  /** A take opened from a scenario was accepted: what it does now is the scenario's record. */
  accepted(take: Take, stands: Standing): void;
}

/** How a row's own stretch is laid on the stack's common measure: where it leaves the take it was branched from, and where it ends. */
function stretch(row: Row, live: boolean): { start: number; end: number } {
  const { take, parent } = row;
  const start = parent && take.from ? (live ? (take.from.ms ?? take.log[take.from.at - 1]?.at ?? 0) : take.from.at) : 0;
  return { start, end: Math.max(start, endOf(take, live)) };
}

/**
 * One take as a track (ADR 0147 decision 9). A still take is a cell a move, a ticking one a strip of its own
 * time with a tick at each move. A branch is drawn from where it left its parent, joined by an elbow, so the
 * start the two share is drawn once. The track of the take on the board carries the playhead and is scrubbed;
 * a press on any other puts that take on the board at the move pressed. Where a take diverges or breaks is
 * marked on it, and its pins stand over it.
 */
function Track({ line, row, span, now, accept, onPin }: { line: Line; row: Row; span: number; now: { score: number; tier: string | null } | null; accept(take: Take): void; onPin(take: Take, at: number, pin: HTMLElement): void }) {
  const { take } = row;
  const still = line.unit === "moves";
  const live = !still;
  const on = take.id === line.take.id;
  const stands: Standing | undefined = line.stands[take.id];
  const { start, end: own } = stretch(row, live);
  const end = on ? Math.max(own, line.end) : own;
  const head = on ? line.head : null;
  const broke = on ? line.broke : (stands?.broke ?? null);
  const diverged = stands?.diverged ?? null;
  // In the track's own measure: the first point that diverged, and the last the rules still take.
  const divergedAt = diverged === null ? null : still ? diverged + 1 : take.log[diverged]!.at;
  const reach = broke === null ? end : still ? broke : take.log[broke]!.at;
  const pays = stands ? repaid(take, stands) : null;
  const score = on && now ? now.score : stands?.score;
  const tier = on && now ? now.tier : (stands?.tier ?? null);
  const name = take.name ?? String(take.n);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (on) ref.current?.scrollIntoView({ block: "nearest" });
  }, [on]);

  /** Where on the take a press falls. A still take is cut into cells, so a press picks the cell nearest it. */
  const at = (e: PointerEvent<HTMLDivElement>): number => {
    if (still) {
      let best = start;
      let gap = Infinity;
      e.currentTarget.querySelectorAll<HTMLElement>("[data-i]").forEach((cell) => {
        const r = cell.getBoundingClientRect();
        const d = Math.abs(e.clientX - (r.left + r.width / 2));
        if (d < gap) [best, gap] = [Number(cell.dataset.i), d];
      });
      return best;
    }
    const box = e.currentTarget.getBoundingClientRect();
    return Math.max(start, Math.min(end, (Math.max(0, Math.min(1, (e.clientX - box.left) / Math.max(1, box.width))) * span)));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (!on) {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      return line.open(take.id);
    }
    const go: Record<string, () => void> = { ArrowLeft: () => line.step(-1), ArrowRight: () => line.step(1), Home: () => line.to(0), End: () => line.to(line.end) };
    const f = go[e.key];
    if (!f) return;
    e.preventDefault();
    f();
  };
  const where = still ? (line.head === 0 ? t("workspace.timeline.dealt") : t("workspace.timeline.at_move", { head: String(line.head), end: String(line.end) })) : t("workspace.timeline.at_time", { head: secondsOf(line.head), end: secondsOf(line.end) });
  const label = (n: number): string => (n === 0 ? t("workspace.timeline.dealt") : t("workspace.timeline.move", { n: String(n) }));
  const pct = (v: number): string => `${(Math.min(v, span) / span) * 100}%`;
  const divergedTip = divergedAt === null ? "" : still ? t("workspace.timeline.diverged", { n: String(divergedAt) }) : t("workspace.timeline.diverged_at", { s: secondsOf(divergedAt) });
  const brokeTip = broke === null ? "" : t("workspace.timeline.broke_at", { n: String(broke + 1) });
  const snippet = on && line.loop ? line.snippet : null;
  const pins = take.pins ?? [];
  /** A pin pressed: the playhead goes to it, and its card opens. */
  const pinProps = (at: number) => ({
    role: "button" as const,
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.stopPropagation();
      if (on) line.to(at);
      else line.open(take.id, at);
      onPin(take, at, e.currentTarget);
    },
  });
  const pinTip = (p: { at: number; name?: string }, where: string): string => (p.name ? t("workspace.timeline.pin_named", { name: p.name, where }) : t("workspace.timeline.pin_at", { where }));

  const slider = on
    ? ({ role: "slider", "aria-label": t("workspace.timeline.take", { n: name }), "aria-valuemin": 0, "aria-valuemax": Math.round(line.end), "aria-valuenow": Math.round(line.head), "aria-valuetext": where } as const)
    : ({ role: "button", "aria-label": t("workspace.timeline.open", { n: name }) } as const);

  return (
    <div ref={ref} className={`tl-row${on ? " is-on" : ""}${take.name ? " is-named" : ""}`} data-testid="tl-row" data-take={take.n} data-on={on ? "1" : "0"} data-state={broke !== null ? "breaks" : diverged !== null ? "diverges" : "holds"} data-pins={pins.length}>
      <button type="button" className="tl-n mono" tabIndex={-1} onClick={() => line.open(take.id)} title={take.from ? t("workspace.timeline.row_from", { n: String(take.n), seed: take.seed, from: String(take.from.n), at: String(take.from.at) }) : t("workspace.timeline.row", { n: String(take.n), seed: take.seed })}>
        {name}
      </button>
      <div
        className={`tl-track${still ? " is-still" : " is-time"}`}
        tabIndex={0}
        {...slider}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.focus();
          if (on) line.to(at(e));
          else line.open(take.id, at(e));
        }}
        onPointerMove={(e) => on && e.buttons === 1 && e.currentTarget.hasPointerCapture(e.pointerId) && line.to(at(e))}
        data-testid={on ? "tl-track" : "tl-track-off"}
      >
        {still ? (
          <span className="tl-cells" style={{ "--cols": span } as CSSProperties}>
            {Array.from({ length: end - start + 1 }, (_, k) => {
              const i = start + k;
              const first = k === 0;
              const cls = first ? (row.parent ? " is-elbow" : " is-deal") : `${i > reach ? " is-lost" : divergedAt !== null && i >= divergedAt ? " is-diverged" : ""}${head !== null && i > head ? " is-after" : ""}`;
              return (
                <i key={i} className={`tl-cell${cls}${head === i ? " is-head" : ""}`} style={{ gridColumn: i + 1 }} title={label(i)} data-i={i} data-testid={on ? "tl-cell" : "tl-cell-off"}>
                  {!first && divergedAt === i && <b className="tl-mark is-diverged" title={divergedTip} data-testid="tl-diverged" />}
                  {!first && broke !== null && i === broke + 1 && <b className="tl-mark is-broke" title={brokeTip} data-testid="tl-broke" />}
                  {pins.filter((p) => p.at === i).map((p) => (
                    <b key={p.at} className={`tl-pin${p.name ? " is-named" : ""}`} title={pinTip(p, label(i))} data-testid="tl-pin" {...pinProps(p.at)} />
                  ))}
                </i>
              );
            })}
            {snippet && <i className="tl-snip" style={{ gridColumn: `${Math.max(snippet[0], start) + 1} / ${snippet[1] + 2}` }} data-testid="tl-snip" />}
          </span>
        ) : (
          <span className="tl-strip">
            {row.parent && <i className="tl-elbow" style={{ left: pct(start) }} />}
            <i className="tl-time" style={{ left: pct(start), width: `${((end - start) / span) * 100}%` }} />
            {head !== null ? <i className="tl-fill" style={{ left: pct(start), width: `${((Math.min(Math.max(head, start), end) - start) / span) * 100}%` }} /> : <i className="tl-fill is-off" style={{ left: pct(start), width: `${((reach - start) / span) * 100}%` }} />}
            {divergedAt !== null && <i className="tl-band is-diverged" style={{ left: pct(divergedAt), width: `${((Math.max(reach, divergedAt) - divergedAt) / span) * 100}%` }} />}
            {reach < end && <i className="tl-lost" style={{ left: pct(reach), width: `${((end - reach) / span) * 100}%` }} />}
            {take.log.map((e, i) => (e.at > start ? <i key={i} className={`tl-tick${e.at > reach ? " is-lost" : ""}`} style={{ left: pct(e.at) }} /> : null))}
            {divergedAt !== null && <b className="tl-mark is-diverged" style={{ left: pct(divergedAt) }} title={divergedTip} data-testid="tl-diverged" />}
            {broke !== null && <b className="tl-mark is-broke" style={{ left: pct(reach) }} title={brokeTip} data-testid="tl-broke" />}
            {pins.map((p) => (
              <b key={p.at} className={`tl-pin${p.name ? " is-named" : ""}`} style={{ left: pct(p.at) }} title={pinTip(p, t("workspace.timeline.seconds", { s: secondsOf(p.at) }))} data-testid="tl-pin" {...pinProps(p.at)} />
            ))}
            {snippet && <i className="tl-snip" style={{ left: pct(snippet[0]), width: `${((snippet[1] - snippet[0]) / span) * 100}%` }} data-testid="tl-snip" />}
            {head !== null && <i className="tl-head" style={{ left: pct(Math.min(head, end)) }} />}
          </span>
        )}
      </div>
      <span className="tl-end">
        {pays && diverged === null && broke === null && (
          <button type="button" className="tl-pays" tabIndex={-1} onClick={() => accept(take)} title={t("workspace.timeline.pays", { then: String(pays.then), now: String(pays.now) })} aria-label={t("workspace.timeline.pays", { then: String(pays.then), now: String(pays.now) })} data-testid="tl-pays" />
        )}
        <span className="tl-score" data-testid="tl-score">
          {broke !== null ? t("workspace.timeline.no_round") : score === undefined ? "" : tier ? t("workspace.timeline.ends", { score: String(score), tier: t(`workspace.tier.${tier}`) }) : String(score)}
        </span>
        <button type="button" className="tl-drop" tabIndex={-1} onClick={() => line.discard(take.id)} title={t("workspace.timeline.discard", { n: name })} aria-label={t("workspace.timeline.discard", { n: name })} data-testid="tl-discard">
          <Mark mark="discard" />
        </button>
      </span>
    </div>
  );
}

/**
 * The timeline under the board (ADR 0146 decision 6, ADR 0147, ADR 0148): every take kept of the project as a
 * track, stacked, a branch under the take it left, and a playhead on the one on the board, set by a press, a
 * drag or the keys. Away from the end the board is reviewed and takes no touch; Branch starts a new take
 * there. Pin marks the playhead, and with Loop on playback repeats the snippet between the pins around it. A
 * take that diverges is marked where, and Accept makes what it does now its record. It plays a take back at
 * the bench's pace and computes nothing of a round: it moves the playhead, and the round shown is the engine's
 * replay. `fold` is what the readouts say in a line, where there is no room for them beside the board. `deal`
 * is the round's transport (ADR 0152): it stands in the bar, and where the bar is short of room it, the pace,
 * the scenarios and Loop fold behind More, so the bar is one line at any width. `rich` says the transport is a
 * long one, a clock or a ladder of stages, and the bar folds sooner.
 */
export function Timeline({ line, now, fold, scenarios, deal, rich = false }: { line: Line; now?: { score: number; tier: string | null } | null; fold?: ReactNode; scenarios?: Scenarios; deal?: ReactNode; rich?: boolean }) {
  const still = line.unit === "moves";
  const live = !still;
  const { take, head, end, reach } = line;
  const atEnd = !line.reviewing;
  useAltKey("KeyJ", () => line.step(-1));
  useAltKey("KeyL", () => line.step(1));
  useAltKey("KeyK", () => line.toggle());
  useAltKey("KeyB", () => line.reviewing && line.branch());
  useAltKey("KeyM", () => line.pin());
  useAltKey("KeyO", () => line.snippet && line.setLoop(!line.loop));

  const menu = useMenu();
  // What the bar folds behind More where it is short of room: open till a press outside it, or Escape.
  const [more, setMore] = useState(false);
  const moreAt = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!more) return;
    const out = (e: globalThis.PointerEvent): void => {
      if (!moreAt.current?.contains(e.target as Node)) setMore(false);
    };
    const key = (e: globalThis.KeyboardEvent): void => {
      if (e.key === "Escape") setMore(false);
    };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", key);
    };
  }, [more]);
  // The pin whose card is open: its take and where it stands. Saving over a scenario of its name takes a second press.
  const [card, setCard] = useState<{ id: string; at: number; x: number; y: number } | null>(null);
  const whole = useRef<HTMLDivElement>(null);
  const [replacing, setReplacing] = useState(false);
  const cardTake = card ? line.takes.find((k) => k.id === card.id) : undefined;
  const cardPin = card ? cardTake?.pins?.find((p) => p.at === card.at) : undefined;
  const cardName = cardPin?.name ?? "";
  const taken = scenarios?.list.some((r) => r.name === cardName.trim()) ?? false;
  /** Accept (ADR 0147 decision 6): what the take does now is its record, and the record of the scenario it was opened from. */
  const accept = (k: Take): void => {
    const st = line.stands[k.id];
    if (st && k.scenario !== undefined) scenarios?.accepted(k, st);
    line.accept(k.id);
  };

  const rows = stacked(line.takes);
  // One measure for every track, so a branch stands under the move it left.
  const span = Math.max(1, end, ...rows.map((r) => stretch(r, live).end));
  const where = still ? (head === 0 ? t("workspace.timeline.dealt") : t("workspace.timeline.at_move", { head: String(head), end: String(end) })) : t("workspace.timeline.at_time", { head: secondsOf(head), end: secondsOf(end) });
  const note = timelineNote(line);
  const playLabel = line.playing ? t("workspace.timeline.hold") : t("workspace.timeline.play");
  const canPlay = line.reviewing ? head < reach || (line.loop && line.snippet !== null) : end > 0;
  const stands = line.stands[take.id];
  const diverged = stands?.diverged ?? null;
  const pinnedHere = (take.pins ?? []).some((p) => p.at === Math.round(head));
  const canPin = live ? head > 0 : entriesAt(take, false, head) > 0;
  const loopTip = line.snippet ? (still ? t("workspace.timeline.loop_moves", { from: String(line.snippet[0]), to: String(line.snippet[1]) }) : t("workspace.timeline.loop_time", { from: secondsOf(line.snippet[0]), to: secondsOf(line.snippet[1]) })) : t("workspace.timeline.loop_none");
  const divergedTip = diverged === null ? "" : t("workspace.timeline.accept_hint", { n: String(diverged + 1) });

  return (
    <div ref={whole} className={`ws-timeline st${rich ? " is-rich" : ""}`} data-testid="ws-timeline" data-head={Math.round(head)} data-end={Math.round(end)} data-reviewing={line.reviewing ? "1" : "0"} data-playing={line.playing ? "1" : "0"} data-take={take.n} data-unit={line.unit} data-takes={rows.length} data-loop={line.loop ? "1" : "0"} onMouseDown={(e) => !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) && e.preventDefault()}>
      <div className="tl-bar" role="toolbar" aria-label={t("workspace.timeline")}>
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
        <span className={`tl-where${line.broke !== null ? " is-broke" : ""}${note ? " tip" : ""}`} data-tip={note ?? undefined} data-testid="tl-where">
          {line.broke !== null ? t("workspace.timeline.broke_badge", { n: String(line.broke + 1) }) : line.reviewing ? t("workspace.timeline.reviewing_at", { where: lower(where) }) : where}
        </span>
        <span className="tl-grow" aria-hidden="true" />
        {diverged !== null && (
          <button type="button" className="tp-btn tl-accept" onClick={() => accept(take)} aria-label={divergedTip} data-tip={divergedTip} data-testid="tl-accept">
            <Mark mark="accept" />
          </button>
        )}
        <span ref={moreAt} className="tl-more" data-open={more ? "1" : "0"}>
          <span className="tl-extra" data-testid="tl-extra">
            {deal}
        {scenarios && scenarios.list.length > 0 && (
          <Menu
            id="scenarios"
            menu={menu}
            align="right"
            trigger={
              <MenuButton id="scenarios" menu={menu} className="tp-btn" aria-label={t("workspace.timeline.scenarios")} data-tip={menu.open ? undefined : t("workspace.timeline.scenarios")}>
                <Mark mark="scenarios" />
              </MenuButton>
            }
          >
            <ul className="tl-scenarios" data-testid="tl-scenarios">
              {scenarios.list.map((r) => (
                <li key={r.name} data-state={r.state} data-testid="tl-scenario">
                  <button
                    type="button"
                    className="tl-scenario"
                    onClick={() => {
                      scenarios.open(r.name);
                      menu.setOpen(false);
                    }}
                    title={r.state === "diverges" ? t("workspace.timeline.diverged", { n: String(r.at) }) : r.state === "breaks" ? t("workspace.timeline.broke_at", { n: String(r.at) }) : t("workspace.timeline.holds")}
                  >
                    <i className={`tl-stands is-${r.state}`} aria-hidden="true" />
                    <span>{r.name}</span>
                    <span>{t("workspace.timeline.entries", { n: String(r.entries) })}</span>
                  </button>
                  <button type="button" className="tl-drop" onClick={() => scenarios.remove(r.name)} title={t("workspace.timeline.scenario_remove", { name: r.name })} aria-label={t("workspace.timeline.scenario_remove", { name: r.name })} data-testid="tl-scenario-remove">
                    <Mark mark="discard" />
                  </button>
                </li>
              ))}
            </ul>
          </Menu>
        )}
        <button type="button" className={`tp-btn tl-toggle${line.loop ? " is-on" : ""}`} disabled={!line.snippet} aria-pressed={line.loop} onClick={() => line.setLoop(!line.loop)} aria-label={t("workspace.timeline.loop")} data-tip={`${loopTip} · Alt O`} data-testid="tl-loop">
          <Mark mark="loop" />
        </button>
          </span>
          <button type="button" className={`tp-btn tl-more-btn${more ? " is-on" : ""}`} aria-expanded={more} onClick={() => setMore(!more)} aria-label={t("workspace.timeline.more")} data-tip={more ? undefined : t("workspace.timeline.more")} data-testid="tl-more">
            <Mark mark="more" />
          </button>
        </span>
        <button type="button" className={`tp-btn tl-toggle${pinnedHere ? " is-on" : ""}`} disabled={!canPin} aria-pressed={pinnedHere} onClick={() => line.pin()} aria-label={pinnedHere ? t("workspace.timeline.unpin") : t("workspace.timeline.pin")} data-tip={`${pinnedHere ? t("workspace.timeline.unpin") : t("workspace.timeline.pin")} · Alt M`} data-testid="tl-pin-here">
          <Mark mark="pin" />
        </button>
        <button type="button" className="tp-btn tl-branch" disabled={!line.reviewing} onClick={() => line.branch()} aria-label={t("workspace.timeline.branch_hint")} data-tip={`${t("workspace.timeline.branch_hint")} · Alt B`} data-testid="tl-branch">
          <Mark mark="branch" />
        </button>
      </div>
      {card && cardTake && cardPin && (
        <form
          className="tl-card"
          style={{ "--tl-x": `${card.x}px`, "--tl-y": `${card.y}px` } as CSSProperties}
          data-testid="tl-card"
          onSubmit={(e) => {
            e.preventDefault();
            const name = cardName.trim();
            if (!scenarios || name === "") return;
            if (taken && !replacing) return setReplacing(true);
            scenarios.save(cardTake, card.at, name);
            setReplacing(false);
            setCard(null);
          }}
        >
          <b className="tl-pin is-static" aria-hidden="true" />
          <input
            type="text"
            value={cardName}
            maxLength={40}
            placeholder={t("workspace.timeline.pin_name")}
            aria-label={t("workspace.timeline.pin_name")}
            onChange={(e) => {
              setReplacing(false);
              line.repin(card.id, card.at, e.target.value);
            }}
            data-testid="tl-card-name"
          />
          {scenarios && (
            <button type="submit" className={`tp-btn${taken && replacing ? " tl-accept" : ""}`} disabled={cardName.trim() === ""} aria-label={taken && replacing ? t("workspace.timeline.scenario_replace") : t("workspace.timeline.scenario_save")} data-tip={taken && replacing ? t("workspace.timeline.scenario_replace") : t("workspace.timeline.scenario_save")} data-replacing={taken && replacing ? "1" : "0"} data-testid="tl-card-save">
              <Mark mark="scenarios" />
            </button>
          )}
          <button
            type="button"
            className="tp-btn"
            aria-label={t("workspace.timeline.unpin")}
            data-tip={t("workspace.timeline.unpin")}
            onClick={() => {
              line.repin(card.id, card.at, null);
              setCard(null);
            }}
            data-testid="tl-card-remove"
          >
            <Mark mark="unpin" />
          </button>
          <button type="button" className="tp-btn" onClick={() => setCard(null)} aria-label={t("workspace.timeline.card_close")} data-testid="tl-card-close">
            <Mark mark="discard" />
          </button>
        </form>
      )}
      <div className={`tl-stack${rows.some((r) => r.take.name) ? " has-names" : ""}`} data-testid="tl-stack">
        {rows.map((row) => (
          <Track
            key={row.take.id}
            line={line}
            row={row}
            span={span}
            now={now && !line.reviewing ? now : null}
            accept={accept}
            onPin={(k, at, pin) => {
              // The card opens at its pin: where the pin stands in the timeline, measured as it is pressed.
              const box = whole.current?.getBoundingClientRect();
              const mark = pin.getBoundingClientRect();
              setReplacing(false);
              setCard({ id: k.id, at, x: box ? mark.left + mark.width / 2 - box.left : 0, y: box ? mark.top - box.top : 0 });
            }}
          />
        ))}
      </div>
      {fold && (
        <div className="tl-fold" data-testid="tl-fold">
          {fold}
        </div>
      )}
    </div>
  );
}

/** A label set after another: its first letter small, as it no longer starts the line. */
const lower = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

/** What the line under the board says while a take is reviewed: that it takes no touch, or where the rules now refuse it. */
export function timelineNote(line: Line | null): string | null {
  if (!line) return null;
  if (line.broke !== null) return t("workspace.timeline.broke", { n: String(line.broke + 1) });
  return line.reviewing ? t("workspace.timeline.reviewing") : null;
}
