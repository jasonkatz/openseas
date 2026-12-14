import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import type { EnginePuzzleId } from "@openseas/engine";
import { CUE_PARAMS, LIMITS, NOTES, PROBES, auditionCue, auditionData, cueFrom, cueProblemsWith, playCueData, shippedCueOf, t, type CueName, type CueParam } from "@openseas/boards";
import { CueDataSchema, type CueData, type VoiceData, type When } from "@openseas/protocol";
import { useFrame } from "../frame/RoundFrame.jsx";
import { Tool } from "../studio/icons.js";
import { useBodyHeight, useBox } from "../studio/useBox.js";
import { useWidePanel } from "../studio/wide.js";
import { OWN_CUE_FALLBACKS, cuesOf, noteName } from "./cues.js";

/**
 * The Sounds mode (DESIGN.md 3.14, ADR 0065): every cue the puzzle's board plays, each with a
 * button that plays it, and an editor for one. A cue is a few voices on the notes of one key, with
 * rules that move them by what the board says (a cascade's depth, a streak's length), as
 * `boards/data/cues.json` holds it. A change is part of the draft: the board plays it at once
 * unless it breaks a rule of the brand book's sound (docs/BRAND.md section 8), a link carries it,
 * and Save writes it into the cues file. A cue is the game's: changing one changes it on every
 * board that plays it.
 */

const isCue = (name: string): name is CueName => name in CUE_PARAMS;
/** The puzzles that play a cue: who else hears a change to it. */

function Play({ label, onPlay, testId }: { label: string; onPlay(): void; testId?: string }) {
  return (
    <button type="button" className="cue-play" onClick={onPlay} aria-label={label} title={label} data-testid={testId}>
      <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true">
        <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
      </svg>
    </button>
  );
}

export function SoundPanel({ puzzle, focus, onFocus }: { puzzle: EnginePuzzleId; focus: string | null; onFocus(cue: string): void }) {
  const { look } = useFrame();
  const fallbacks = OWN_CUE_FALLBACKS[puzzle] ?? {};
  const cues = cuesOf(puzzle);
  const editable = cues.filter(isCue);
  const name = focus && isCue(focus) && cues.includes(focus) ? focus : (editable[0] ?? null);
  return (
    <div className="tune assets" data-testid="sounds">
      <section className="panel-sec cue-list-sec">
        <h3 className="panel-cap">{t("studio.sounds.cues", { count: cues.length })}</h3>
        <div className="cue-list">
          {cues.map((cue) => (
            <div key={cue} className={`cue ${cue === name ? "is-selected" : ""}`} data-testid={`cue-${cue}`}>
              <div className="cue-head">
                <Play label={t("studio.sounds.play", { cue })} onPlay={() => (isCue(cue) && look.cues[cue] ? auditionData(cue, look.cues[cue]!, PROBES[cue][0] ?? []) : auditionCue(cue, fallbacks[cue]))} testId={`cue-play-${cue}`} />
                {isCue(cue) ? (
                  <button type="button" className="cue-name cue-pick" onClick={() => onFocus(cue)} aria-pressed={cue === name} data-testid={`cue-edit-${cue}`}>
                    <code className="mono">{cue}</code>
                    {cue in look.cues && <i className="rail-dot" data-testid={`cue-dot-${cue}`} />}
                  </button>
                ) : (
                  <span className="cue-name">
                    <code className="mono">{cue}</code>
                    {/* A puzzle's own cue has no voice of its name: it says which cues it plays. */}
                    {fallbacks[cue] && <span className="cue-voice">{t("studio.sounds.own", { fallback: fallbacks[cue].join(" + ") })}</span>}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
      {name && <OwnCueEditor key={name} name={name} />}
      <p className="panel-note panel-foot">{t("studio.sounds.note")}</p>
    </div>
  );
}

/** The roll's measures: beside the list, and as a timeline in a panel opened wide (ADR 0068), with a ruler of milliseconds over it. */
const NARROW_ROLL = { W: 420, ROW: 11, AIR: 22, TOP: 4 } as const;
const WIDE_ROLL = { W: 760, ROW: 15, AIR: 30, TOP: 18 } as const;
const ROLL_MIN = 420;
/** What the pinned editor holds besides the roll: its head, the rows to play, and the tabs under it. */
const ROLL_CHROME = 330;
const voiceEnd = (v: VoiceData): number => v.at + v.attack + v.release;

/** A puzzle's own copy of one of the game's cues (ADR 0070), in the draft: a change here is heard on its board and no other. */
function OwnCueEditor({ name }: { name: CueName }) {
  const { look, setCue, puzzle } = useFrame();
  const own = puzzle.id as EnginePuzzleId;
  return (
    <CueEditor
      name={name}
      data={look.cues[name] ?? shippedCueOf(own, name)}
      shipped={shippedCueOf(own, name)}
      params={CUE_PARAMS[name]}
      probes={PROBES[name] as readonly (readonly unknown[])[]}
      limit={name === "beat" ? LIMITS.beat : LIMITS.cue}
      note={t("studio.sounds.own_copy", { puzzle: t(`${own}.title`) })}
      onChange={(d) => setCue(name, d)}
    />
  );
}

export interface CueEditorProps {
  readonly name: string;
  /** The cue as it now stands. */
  readonly data: CueData;
  /** The cue as it was before any change here: what Reset restores. Null when it was not there at all. */
  readonly shipped: CueData | null;
  /** What a board may pass the cue, and the rows it is listened to and measured with. */
  readonly params: readonly CueParam[];
  readonly probes: readonly (readonly unknown[])[];
  /** The longest it may last, in seconds. */
  readonly limit: number;
  /** One line under its name: whose cue this is. */
  readonly note: string;
  /** The cue changed, or reset to what it was (null). */
  onChange(data: CueData | null): void;
  /** Laid out as the studio's design canvas draws Sounds (ADR 0164): the project page's. The older page's is as it was. */
  readonly designed?: boolean;
  /** Designed, a place that stands still above what scrolls: the cue's own row and roll are drawn there (ADR 0169). */
  readonly pin?: HTMLElement | null;
}

/** A voice's sound as a mark, where the design canvas draws one. */
const WAVE_MARK = {
  sine: "M3 12c2.5-7 5.5-7 9 0s6.5 7 9 0",
  triangle: "M3 15l4.5-7 4.5 7 4.5-7 4.5 7",
  air: "M4 8h11M4 12h16M4 16h8",
} as const;
export function WaveMark({ wave, size = 14 }: { wave: keyof typeof WAVE_MARK; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={WAVE_MARK[wave]} />
    </svg>
  );
}
const waveOf = (v: VoiceData): keyof typeof WAVE_MARK => (v.kind === "tone" ? v.wave : "air");

/**
 * One cue's editor (ADR 0065): its voices on a roll of the one key's notes, the rows to hear it with, and
 * its rules. It reads and writes through its props, so a draft's cue and a project's skin's cue (ADR 0136)
 * are edited by the same hands.
 */
export function CueEditor({ name, data, shipped, params, probes, limit, note, onChange, designed = false, pin = null }: CueEditorProps) {
  const wide = useWidePanel();
  const room = useRef<HTMLElement>(null);
  const box = useBox(room, wide);
  // Wide, a unit of the roll is a pixel: the timeline is as long as its room, and its labels keep their size.
  // And the roll's rows grow to fill the height the pinned editor leaves them, over the tabs.
  const bodyH = useBodyHeight(room, wide);
  const rowFit = bodyH > 0 ? Math.floor((bodyH - ROLL_CHROME - WIDE_ROLL.TOP - WIDE_ROLL.AIR - 10) / 16) : WIDE_ROLL.ROW;
  const geo = wide ? { ...WIDE_ROLL, W: box.width > 0 ? Math.max(ROLL_MIN, Math.round(box.width - 32)) : WIDE_ROLL.W, ROW: designed ? WIDE_ROLL.ROW : Math.max(11, Math.min(26, rowFit)) } : NARROW_ROLL;
  const [tab, setTab] = useState<"voice" | "cue" | "rules">("voice");
  const { W, ROW, AIR, TOP } = geo;
  const H = TOP + 16 * ROW + 6 + AIR + 4;
  const hear = (d: CueData, row: readonly unknown[]): void => playCueData(cueFrom(d, params, row));
  const [probe, setProbe] = useState(0);
  const [sel, setSel] = useState(0);
  const [held, setHeld] = useState<CueData | null>(null);
  const [past, setPast] = useState<CueData[]>([]);
  const shown = held ?? data;
  const voice = shown.voices[Math.min(sel, shown.voices.length - 1)];
  const span = limit * 1.15;
  const x = (s: number): number => (s / span) * W;
  const y = (note: number): number => TOP + (15 - note) * ROW;
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ edge: boolean; start: VoiceData; ox: number; oy: number } | null>(null);
  const args = probes[probe] ?? [];
  const heard = useMemo(() => cueFrom(shown, params, args), [shown, params, args]);
  const problems = useMemo(() => cueProblemsWith(shown, params, probes, limit).map((p) => t(p.key, p.vars)), [shown, params, probes, limit]);
  const changed = shipped !== null && JSON.stringify(data) !== JSON.stringify(shipped);

  const commit = (next: CueData): void => {
    const ok = CueDataSchema.safeParse(next);
    if (!ok.success) return;
    setPast((p) => [...p.slice(-49), data]);
    onChange(ok.data);
  };
  const setVoice = (i: number, v: VoiceData): void => commit({ ...data, voices: data.voices.map((w, k) => (k === i ? v : w)) });
  const undo = (): void => {
    const last = past[past.length - 1];
    if (!last) return;
    setPast(past.slice(0, -1));
    onChange(last);
  };
  const play = (row = probe): void => hear(shown, probes[row] ?? []);

  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const box = svg.current!.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * W, ((e.clientY - box.top) / box.height) * H];
  };
  const down = (e: ReactPointerEvent, i: number, edge: boolean): void => {
    e.stopPropagation();
    setSel(i);
    setTab("voice");
    (e.target as Element).setPointerCapture(e.pointerId);
    const [px, py] = at(e);
    drag.current = { edge, start: data.voices[i]!, ox: px, oy: py };
  };
  const move = (e: ReactPointerEvent): void => {
    const d = drag.current;
    if (!d) return;
    const [px, py] = at(e);
    const dt = ((px - d.ox) / W) * span;
    const s = d.start;
    let next: VoiceData;
    if (d.edge) next = { ...s, release: Number(Math.max(0.01, s.release + dt).toFixed(3)) };
    else {
      const when = Number(Math.max(0, s.at + dt).toFixed(3));
      next = s.kind === "tone" ? { ...s, at: when, note: Math.max(0, Math.min(15, s.note - Math.round((py - d.oy) / ROW))) } : { ...s, at: when };
    }
    setHeld({ ...data, voices: data.voices.map((v, k) => (k === sel ? next : v)) });
  };
  const up = (): void => {
    if (!drag.current) return;
    drag.current = null;
    if (held) {
      commit(held);
      hear(held, args);
    }
    setHeld(null);
  };

  /** A voice as a block on the roll: its rise and fall drawn inside it, as tall as it is loud. */
  const block = (v: VoiceData, i: number, ghost: boolean) => {
    const top = v.kind === "tone" ? y(v.note) : TOP + 16 * ROW + 6;
    const h = v.kind === "tone" ? ROW - 1 : AIR;
    const x0 = x(v.at);
    const x1 = x(voiceEnd(v));
    const peak = x(v.at + v.attack);
    const env = `M${x0},${top + h} L${peak},${top + h - h * v.level} L${x1},${top + h} Z`;
    if (ghost) return <path key={`g${i}`} d={env} className="roll-heard" />;
    return (
      <g key={i} className={`roll-voice ${i === sel ? "is-selected" : ""} ${v.kind}`} data-testid={`voice-${i}`}>
        <rect x={x0} y={top} width={Math.max(2, x1 - x0)} height={h} rx={2} onPointerDown={(e) => down(e, i, false)} />
        <path d={env} pointerEvents="none" />
        <rect x={x1 - 3} y={top} width={6} height={h} className="roll-edge" onPointerDown={(e) => down(e, i, true)} data-testid={`voice-edge-${i}`} />
      </g>
    );
  };

  const tools = (
    <div className="sprite-tools">
      <button type="button" className="btn btn-mini btn-sq tip" disabled={past.length === 0} onClick={undo} aria-label={t("studio.sprites.undo")} data-tip={t("studio.sprites.undo")} data-testid="cue-undo">
        <Tool icon="undo" size={14} />
      </button>
      <button type="button" className="btn btn-mini btn-sq tip" disabled={!changed} onClick={() => onChange(null)} aria-label={t("studio.reset")} data-tip={t("studio.reset")} data-testid="cue-reset">
        <Tool icon="reset" size={14} />
      </button>
    </div>
  );
  const head = (
    <div className="sprite-head">
      <h3 className="panel-cap">
        <code className="mono">{name}</code>
      </h3>
      {tools}
    </div>
  );
  const probeRow = (
    <div className="probe-row">
      {probes.map((p, i) => (
        <button key={i} type="button" className={`chip probe ${i === probe ? "is-changed" : ""}`} onClick={() => { setProbe(i); play(i); }} data-testid={`probe-${i}`}>
          ▶ {params.length === 0 ? t("studio.sounds.as_is") : params.map((q, k) => `${q.name} ${String(p[k])}`).join(", ")}
        </button>
      ))}
    </div>
  );
  const roll = (
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className={`roll ${wide ? "is-wide" : ""}`} onPointerMove={move} onPointerUp={up} onPointerCancel={up} data-testid="roll" aria-label={t("studio.sounds.roll", { cue: name })}>
      {Array.from({ length: 16 }, (_, n) => (
        <g key={n} className={n % 5 === 0 ? "roll-root" : "roll-row"}>
          <line x1={0} x2={W} y1={y(n) + ROW - 0.5} y2={y(n) + ROW - 0.5} />
          {n % 5 === 0 && (
            <text x={2} y={y(n) + ROW - 2}>
              {noteName(n)}
            </text>
          )}
        </g>
      ))}
      <text x={2} y={TOP + 16 * ROW + 6 + AIR - 6} className="roll-label">
        {t("studio.sounds.air")}
      </text>
      {wide && (
        <g className="roll-ruler" data-testid="roll-ruler">
          {Array.from({ length: Math.floor((span * 1000) / 50) + 1 }, (_, k) => k * 50).map((ms) => (
            <g key={ms}>
              <line x1={x(ms / 1000)} x2={x(ms / 1000)} y1={ms % 100 === 0 ? 8 : 12} y2={TOP} />
              {ms % 100 === 0 && (
                <text x={x(ms / 1000) + 2} y={8}>
                  {ms === 0 ? t("studio.sounds.ms", { ms }) : ms}
                </text>
              )}
            </g>
          ))}
        </g>
      )}
      {/* How long a cue may last. */}
      <line x1={x(limit)} x2={x(limit)} y1={0} y2={H} className="roll-limit" />
      {heard.voices.map((v, i) => block(v as VoiceData, i, true))}
      {shown.voices.map((v, i) => block(v, i, false))}
    </svg>
  );
  const problemList = problems.length > 0 && (
    <ul className="sprite-notes is-hard" role="alert" data-testid="cue-problems">
      {problems.map((p, i) => (
        <li key={i}>{p}</li>
      ))}
    </ul>
  );
  const cueFields = (
    <div className="insp-grid">
      <Num label={t("studio.sounds.level")} value={data.level} min={0.01} max={4} step={0.01} onSet={(v) => commit({ ...data, level: v })} testId="cue-level" />
      <Num label={t("studio.sounds.cutoff")} value={data.cutoff} min={100} max={LIMITS.cutoff} step={50} onSet={(v) => commit({ ...data, cutoff: v })} testId="cue-cutoff" />
    </div>
  );
  const voiceButtons = (
    <div className="layer-add">
      <button type="button" className="btn btn-mini" onClick={() => { commit({ ...data, voices: [...data.voices, { kind: "tone", note: 10, wave: "sine", at: 0, attack: 0.01, release: 0.1, level: 0.8 }] }); setSel(data.voices.length); setTab("voice"); }} data-testid="voice-add-tone">
        + {t("studio.sounds.tone")}
      </button>
      <button type="button" className="btn btn-mini" onClick={() => { commit({ ...data, voices: [...data.voices, { kind: "air", at: 0, attack: 0.015, release: 0.1, level: 0.5, from: 1600, to: 500, band: false }] }); setSel(data.voices.length); setTab("voice"); }} data-testid="voice-add-air">
        + {t("studio.sounds.air")}
      </button>
      <button type="button" className="btn btn-mini btn-sq tip" disabled={data.voices.length <= 1} onClick={() => { commit({ ...data, voices: data.voices.filter((_, k) => k !== sel) }); setSel(Math.max(0, sel - 1)); }} aria-label={t("studio.sounds.remove_voice")} data-tip={t("studio.sounds.remove_voice")} data-testid="voice-remove">
        <Tool icon="remove" size={14} />
      </button>
    </div>
  );
  const inspector = voice && <VoiceInspector key={`${name}.${sel}`} index={sel} voice={voice} params={params} onChange={(v) => setVoice(sel, v)} />;
  const rules = <Rules data={data} params={params} onChange={commit} />;

  // As the design canvas draws it (ADR 0164): the cue played as one row hears it and how long it lasts of what
  // it may, then its voices as a strip with one open, then what is the whole cue's. One order, wide or not.
  if (designed) {
    const lasts = Math.round(Math.max(0, ...heard.voices.map((v) => voiceEnd(v as VoiceData))) * 1000);
    const most = Math.round(limit * 1000);
    const label = (p: readonly unknown[]): string => (params.length === 0 ? t("studio.sounds.as_is") : t("workspace.sounds.as", { row: params.map((q, k) => `${q.name} ${String(p[k])}`).join(" · ") }));
    const head = (
      <section className="panel-sec" data-testid="cue-editor">
        <div className="sprite-head">
          <div>
            <h3 className="mo-title mono">{name}</h3>
            <p className="ch-says" data-testid="cue-shared">{note}</p>
          </div>
          {tools}
        </div>
        <div className="cue-audition">
          <button type="button" className="btn btn-mini cue-go" onClick={() => play()} data-testid="cue-audition">
            <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true">
              <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
            </svg>
            {t("workspace.sounds.play")}
          </button>
          {probes.length > 1 && (
            <select value={probe} aria-label={t("workspace.sounds.heard_as")} onChange={(e) => { const i = Number(e.target.value); setProbe(i); play(i); }} data-testid="cue-probe">
              {probes.map((p, i) => (
                <option key={i} value={i}>
                  {label(p)}
                </option>
              ))}
            </select>
          )}
          <span className={`cue-lasts${lasts > most ? " is-over" : ""}`} data-testid="cue-lasts" data-ms={lasts}>
            <i aria-hidden="true">
              <b style={{ width: `${Math.min(100, (lasts / most) * 100)}%` }} />
            </i>
            <span className="mono">{lasts}</span> {t("workspace.sounds.of", { most })}
          </span>
        </div>
        {roll}
        {problemList}
      </section>
    );
    return (
      <div ref={room as unknown as RefObject<HTMLDivElement>} className="cue-stage is-designed">
        {pin ? createPortal(head, pin) : head}
        <section className="panel-sec" data-testid="cue-voices">
          <h3 className="ch-h">
            {t("workspace.sounds.voices")}
            <span className="ch-n">{shown.voices.length}</span>
          </h3>
          <div className="cue-voices" role="tablist" aria-label={t("workspace.sounds.voices")}>
            {shown.voices.map((v, i) => (
              <button key={i} type="button" role="tab" className="ch-chip cue-voice-tab" aria-selected={i === Math.min(sel, shown.voices.length - 1)} onClick={() => setSel(i)} data-testid={`voice-tab-${i}`}>
                <b>{i + 1}</b>
                <WaveMark wave={waveOf(v)} />
                <span className="mono">{v.kind === "tone" ? noteName(v.note) : "air"}</span>
              </button>
            ))}
            <button type="button" className="ch-chip cue-voice-tab is-add" aria-label={t("workspace.sounds.add_tone")} title={t("workspace.sounds.add_tone")} onClick={() => { commit({ ...data, voices: [...data.voices, { kind: "tone", note: 10, wave: "sine", at: 0, attack: 0.01, release: 0.1, level: 0.8 }] }); setSel(data.voices.length); }} data-testid="voice-add-tone">
              + <WaveMark wave="sine" />
            </button>
            <button type="button" className="ch-chip cue-voice-tab is-add" aria-label={t("workspace.sounds.add_air")} title={t("workspace.sounds.add_air")} onClick={() => { commit({ ...data, voices: [...data.voices, { kind: "air", at: 0, attack: 0.015, release: 0.1, level: 0.5, from: 1600, to: 500, band: false }] }); setSel(data.voices.length); }} data-testid="voice-add-air">
              + <WaveMark wave="air" />
            </button>
          </div>
          {voice && (
            <div className="ch-open cue-voice-open">
              <VoiceInspector key={`${name}.${sel}`} designed index={Math.min(sel, shown.voices.length - 1)} voice={voice} params={params} onChange={(v) => setVoice(sel, v)} onRemove={data.voices.length > 1 ? () => { commit({ ...data, voices: data.voices.filter((_, k) => k !== sel) }); setSel(Math.max(0, sel - 1)); } : undefined} />
            </div>
          )}
        </section>
        <section className="panel-sec" data-testid="cue-whole">
          <h3 className="ch-h">{t("workspace.sounds.whole")}</h3>
          {cueFields}
          {params.length > 0 && rules}
        </section>
      </div>
    );
  }

  // Wide (ADR 0068): the roll is the centrepiece, pinned in the panel's view and grown to fill it; what
  // was stacked under it (the picked voice, the cue's own numbers, its rules) is one strip of tabs, so
  // picking a voice turns a tab instead of lengthening the page.
  if (wide) {
    const tabs = (["voice", "cue", ...(params.length > 0 ? (["rules"] as const) : [])] as const).filter((k) => k !== "voice" || voice);
    return (
      <section ref={room} className="panel-sec cue-stage" data-testid="cue-editor">
        {head}
        <div className="cue-stage-sub">
          <p className="panel-note small" data-testid="cue-shared">{note}</p>
          {probeRow}
        </div>
        {roll}
        {problemList}
        <div className="cue-tabs" role="tablist" aria-label={t("studio.sounds.details")}>
          {tabs.map((k) => (
            <button key={k} type="button" role="tab" className="cue-tab" aria-selected={tab === k} onClick={() => setTab(k)} data-testid={`cue-tab-${k}`}>
              {k === "voice" ? t("studio.sounds.voice", { n: sel + 1 }) : k === "cue" ? t("studio.sounds.cue_tab") : t("studio.sounds.rules")}
            </button>
          ))}
          <span className="cue-tabs-gap" />
          {voiceButtons}
        </div>
        <div className="cue-tab-body" role="tabpanel">
          {tab === "voice" && inspector}
          {tab === "cue" && cueFields}
          {tab === "rules" && rules}
        </div>
      </section>
    );
  }

  return (
    <>
      <section ref={room} className="panel-sec" data-testid="cue-editor">
        {head}
        <p className="panel-note small" data-testid="cue-shared">{note}</p>
        {probeRow}
        {roll}
        <p className="panel-note small">{t("studio.sounds.roll_hint")}</p>
        {problemList}
        {cueFields}
        {voiceButtons}
      </section>
      {inspector}
      {rules}
    </>
  );
}

/** A number typed in, held between its bounds: what the brand book allows is all it takes. */
function Num({ label, value, onSet, min, max, step, testId }: { label: string; value: number; onSet(v: number): void; min: number; max: number; step: number; testId?: string }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <label className="insp-field">
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const v = Number(e.target.value);
          if (e.target.value.trim() !== "" && Number.isFinite(v)) onSet(Math.max(min, Math.min(max, v)));
        }}
        data-testid={testId}
      />
    </label>
  );
}

function ParamSelect({ params, value, onSet, testId }: { params: readonly CueParam[]; value: string | undefined; onSet(p: string | undefined): void; testId?: string }) {
  return (
    <select value={value ?? ""} onChange={(e) => onSet(e.target.value || undefined)} data-testid={testId}>
      <option value="">{t("studio.sounds.never")}</option>
      {params.map((p) => (
        <option key={p.name} value={p.name}>
          {p.name}
        </option>
      ))}
    </select>
  );
}

/** A `when` edited: which parameter, and the range it must be in (a flag reads 1 when set). */
function WhenFields({ when, params, onSet, label }: { when: When | undefined; params: readonly CueParam[]; onSet(w: When | undefined): void; label: string }) {
  return (
    <div className="rule">
      <span className="rule-label">{label}</span>
      <ParamSelect params={params} value={when?.param} onSet={(p) => onSet(p ? { param: p, from: 1 } : undefined)} />
      {when && (
        <>
          <Num label={t("studio.sounds.from")} value={when.from ?? 0} min={-100} max={100} step={1} onSet={(v) => onSet({ ...when, from: v })} />
          <Num label={t("studio.sounds.to")} value={when.to ?? 100} min={-100} max={100} step={1} onSet={(v) => onSet({ ...when, to: v >= 100 ? undefined : v })} />
        </>
      )}
    </div>
  );
}

function VoiceInspector({ index, voice, params, onChange, designed = false, onRemove }: { index: number; voice: VoiceData; params: readonly CueParam[]; onChange(v: VoiceData): void; designed?: boolean; onRemove?: (() => void) | undefined }) {
  const sound = (k: string): void => {
    const base = { at: voice.at, attack: voice.attack, release: voice.release, level: voice.level, when: voice.when, repeat: voice.repeat };
    if (k === "air") onChange({ ...base, kind: "air", from: 1600, to: 500, band: false });
    else onChange({ ...base, kind: "tone", wave: k as "sine" | "triangle", note: voice.kind === "tone" ? voice.note : 10, fixed: voice.kind === "tone" ? voice.fixed : undefined });
  };
  const now = voice.kind === "tone" ? voice.wave : "air";
  return (
    <section className={designed ? "cue-voice-sec" : "panel-sec"} data-testid="voice-inspector">
      {designed ? (
        <div className="cue-voice-head">
          <div className="ch-choice" role="radiogroup" aria-label={t("studio.sounds.sound")} data-testid="voice-sound" data-value={now}>
            {(["sine", "triangle", "air"] as const).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={k === now} className="ch-opt" onClick={() => k !== now && sound(k)} data-testid={`voice-sound-${k}`}>
                <WaveMark wave={k} />
                {t(`studio.sounds.${k}`)}
              </button>
            ))}
          </div>
          {onRemove && (
            <button type="button" className="btn btn-mini btn-sq btn-quiet" aria-label={t("studio.sounds.remove_voice")} title={t("studio.sounds.remove_voice")} onClick={onRemove} data-testid="voice-remove">
              ×
            </button>
          )}
        </div>
      ) : (
        <h3 className="panel-cap">{t("studio.sounds.voice", { n: index + 1 })}</h3>
      )}
      <div className="insp-grid">
        {!designed && (
          <label className="insp-field">
            <span>{t("studio.sounds.sound")}</span>
            <select value={now} onChange={(e) => sound(e.target.value)} data-testid="voice-sound">
              <option value="sine">{t("studio.sounds.sine")}</option>
              <option value="triangle">{t("studio.sounds.triangle")}</option>
              <option value="air">{t("studio.sounds.air")}</option>
            </select>
          </label>
        )}
        {voice.kind === "tone" && (
          <label className="insp-field">
            <span>{t("studio.sounds.note_name")}</span>
            <select value={voice.note} onChange={(e) => onChange({ ...voice, note: Number(e.target.value) })} data-testid="voice-note">
              {NOTES.map((hz, n) => (
                <option key={n} value={n}>
                  {noteName(n)} · {Math.round(hz)} Hz
                </option>
              ))}
            </select>
          </label>
        )}
        <Num label={t("studio.sounds.at")} value={voice.at} min={0} max={1} step={0.005} onSet={(v) => onChange({ ...voice, at: v })} testId="voice-at" />
        <Num label={t("studio.sounds.attack")} value={voice.attack} min={LIMITS.attack} max={1} step={0.001} onSet={(v) => onChange({ ...voice, attack: v })} testId="voice-attack" />
        <Num label={t("studio.sounds.release")} value={voice.release} min={0.005} max={1} step={0.005} onSet={(v) => onChange({ ...voice, release: v })} testId="voice-release" />
        <Num label={t("studio.sounds.level")} value={voice.level} min={0.01} max={1} step={0.05} onSet={(v) => onChange({ ...voice, level: v })} testId="voice-level" />
        {voice.kind === "air" && (
          <>
            <Num label={t("studio.sounds.from_hz")} value={voice.from} min={40} max={LIMITS.cutoff} step={50} onSet={(v) => onChange({ ...voice, from: v })} />
            <Num label={t("studio.sounds.to_hz")} value={voice.to} min={40} max={LIMITS.cutoff} step={50} onSet={(v) => onChange({ ...voice, to: v })} />
          </>
        )}
      </div>
      <div className="insp-flags">
        {voice.kind === "air" && (
          <label className="switch-label">
            {t("studio.sounds.band")}
            <input type="checkbox" role="switch" className="switch" checked={voice.band} onChange={(e) => onChange({ ...voice, band: e.target.checked })} />
          </label>
        )}
        {voice.kind === "tone" && (
          <label className="switch-label" title={t("studio.sounds.fixed_hint")}>
            {t("studio.sounds.fixed")}
            <input type="checkbox" role="switch" className="switch" checked={voice.fixed ?? false} onChange={(e) => onChange({ ...voice, fixed: e.target.checked || undefined })} />
          </label>
        )}
      </div>
      {params.length > 0 && (
        <>
          <WhenFields label={t("studio.sounds.only_when")} when={voice.when} params={params} onSet={(w) => onChange({ ...voice, when: w })} />
          <div className="rule">
            <span className="rule-label">{t("studio.sounds.repeat")}</span>
            <ParamSelect params={params} value={voice.repeat?.param} onSet={(p) => onChange({ ...voice, repeat: p ? { param: p, min: 0, max: 3, note: 1, at: 0.05 } : undefined })} />
            {voice.repeat && (
              <>
                <Num label={t("studio.sounds.min")} value={voice.repeat.min} min={0} max={8} step={1} onSet={(v) => onChange({ ...voice, repeat: { ...voice.repeat!, min: Math.round(v) } })} />
                <Num label={t("studio.sounds.max")} value={voice.repeat.max} min={0} max={8} step={1} onSet={(v) => onChange({ ...voice, repeat: { ...voice.repeat!, max: Math.round(v) } })} />
                <Num label={t("studio.sounds.step_note")} value={voice.repeat.note} min={-8} max={8} step={1} onSet={(v) => onChange({ ...voice, repeat: { ...voice.repeat!, note: Math.round(v) } })} />
                <Num label={t("studio.sounds.step_at")} value={voice.repeat.at} min={0} max={0.4} step={0.01} onSet={(v) => onChange({ ...voice, repeat: { ...voice.repeat!, at: v } })} />
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** The cue's rules: how it climbs the scale, swells, or changes its level, by what the board passes. */
function Rules({ data, params, onChange }: { data: CueData; params: readonly CueParam[]; onChange(d: CueData): void }) {
  if (params.length === 0) return null;
  const s = data.shift;
  return (
    <section className="panel-sec" data-testid="cue-rules">
      <h3 className="panel-cap">{t("studio.sounds.rules")}</h3>
      <div className="rule">
        <span className="rule-label">{t("studio.sounds.shift")}</span>
        <ParamSelect params={params} value={s?.param} onSet={(p) => onChange({ ...data, shift: p ? { param: p, per: 1, offset: 0, min: 0, max: 8, round: "floor" } : undefined })} testId="rule-shift" />
        {s && (
          <>
            <Num label={t("studio.sounds.per")} value={s.per} min={-16} max={16} step={0.25} onSet={(v) => onChange({ ...data, shift: { ...s, per: v } })} />
            <Num label={t("studio.sounds.offset")} value={s.offset} min={-100} max={100} step={1} onSet={(v) => onChange({ ...data, shift: { ...s, offset: v } })} />
            <Num label={t("studio.sounds.min")} value={s.min} min={-16} max={16} step={1} onSet={(v) => onChange({ ...data, shift: { ...s, min: v } })} />
            <Num label={t("studio.sounds.max")} value={s.max} min={-16} max={16} step={1} onSet={(v) => onChange({ ...data, shift: { ...s, max: v } })} />
          </>
        )}
      </div>
      <div className="rule">
        <span className="rule-label">{t("studio.sounds.swell")}</span>
        <ParamSelect params={params} value={data.swell?.param} onSet={(p) => onChange({ ...data, swell: p ? { param: p, from: 0.75, to: 1 } : undefined })} />
        {data.swell && (
          <>
            <Num label={t("studio.sounds.from")} value={data.swell.from} min={0} max={2} step={0.05} onSet={(v) => onChange({ ...data, swell: { ...data.swell!, from: v } })} />
            <Num label={t("studio.sounds.to")} value={data.swell.to} min={0} max={2} step={0.05} onSet={(v) => onChange({ ...data, swell: { ...data.swell!, to: v } })} />
          </>
        )}
      </div>
      <WhenFields label={t("studio.sounds.alt")} when={data.alt?.when} params={params} onSet={(w) => onChange({ ...data, alt: w ? { when: w, level: data.alt?.level ?? data.level, cutoff: data.alt?.cutoff ?? data.cutoff } : undefined })} />
      {data.alt && (
        <div className="insp-grid">
          <Num label={t("studio.sounds.alt_level")} value={data.alt.level} min={0.01} max={4} step={0.01} onSet={(v) => onChange({ ...data, alt: { ...data.alt!, level: v } })} />
          <Num label={t("studio.sounds.alt_cutoff")} value={data.alt.cutoff} min={100} max={LIMITS.cutoff} step={50} onSet={(v) => onChange({ ...data, alt: { ...data.alt!, cutoff: v } })} />
        </div>
      )}
    </section>
  );
}
