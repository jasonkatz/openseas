import { Fragment, useState, type ReactNode } from "react";
import { LIMITS, NOTES, t, type CueParam } from "@openseas/boards";
import type { CueData, VoiceData, When } from "@openseas/protocol";
import { noteName } from "./cues.js";

/**
 * A cue's voice and its rules as the studio's design canvas draws them (ADR 0175): a time is dragged on a slider or
 * typed, in milliseconds; a note is stepped along the scale; and a rule is a sentence whose values are set in it.
 * The cue's file still holds seconds: only what is shown is milliseconds.
 */

/** A voice's sound as a mark. */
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

const Step = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={back ? "M14.5 6l-6 6 6 6" : "M9.5 6l6 6-6 6"} />
  </svg>
);

const hold = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));
const ms = (seconds: number): number => Math.round(seconds * 1000);
const seconds = (millis: number): number => Number((millis / 1000).toFixed(3));
/** A number as it is shown: no more places than it has. */
const shown = (v: number): string => String(Number(v.toFixed(3)));

/** A number typed, kept as typed while it is no number in its bounds, and written once it is. */
function Typed({ value, min, max, whole = false, label, onSet, testId, className, blank }: { value: number | undefined; min: number; max: number; whole?: boolean; label: string; onSet(v: number | undefined): void; testId?: string | undefined; className: string; blank?: string }) {
  const text = value === undefined ? "" : shown(value);
  const [typed, setTyped] = useState(text);
  const [was, setWas] = useState(text);
  if (text !== was) {
    setWas(text);
    if (typed.trim() === "" ? value !== undefined : Number(typed) !== value) setTyped(text);
  }
  const read = (s: string): number | undefined | null => {
    if (s.trim() === "") return blank === undefined ? null : undefined;
    const v = Number(s);
    return Number.isFinite(v) && v >= min && v <= max && (!whole || Number.isInteger(v)) ? v : null;
  };
  return (
    <input
      type="text"
      inputMode={whole && min >= 0 ? "numeric" : "decimal"}
      className={`${className} mono`}
      style={className === "cue-say-num" ? { width: `${Math.max(1, typed.length || (blank ?? "").length) + 1.6}ch` } : undefined}
      value={typed}
      placeholder={blank}
      aria-label={label}
      aria-invalid={read(typed) === null}
      onChange={(e) => {
        setTyped(e.target.value);
        const v = read(e.target.value);
        if (v !== null && v !== value) onSet(v);
      }}
      onBlur={() => read(typed) === null && setTyped(text)}
      data-testid={testId}
    />
  );
}

/** One number dragged on a slider or typed beside it. A drag is heard and written when it is let go, so it is one step back. */
function Slide({ label, value, min, max, step, most = max, unit = "", whole = false, onHold, onSettle, onSet, testId }: { label: string; value: number; min: number; max: number; step: number; /** The most a typed number may be, where the slider stops short of it. */ most?: number; unit?: string; whole?: boolean; onHold(v: number): void; onSettle(): void; onSet(v: number): void; testId: string }) {
  const at = max > min ? (hold(value, min, max) - min) / (max - min) : 0;
  return (
    <label className="cue-slide">
      <span className="cue-slide-name">{label}</span>
      <input type="range" min={min} max={max} step={step} value={hold(value, min, max)} style={{ ["--at" as string]: `${at * 100}%` }} aria-label={label} onChange={(e) => onHold(Number(e.target.value))} onPointerUp={onSettle} onKeyUp={onSettle} onBlur={onSettle} data-testid={`${testId}-slider`} />
      <Typed className="cue-slide-num" value={value} min={min} max={most} whole={whole} label={t("workspace.sounds.typed", { label })} onSet={(v) => v !== undefined && onSet(v)} testId={testId} />
      <span className="cue-slide-unit">{unit}</span>
    </label>
  );
}

/** A message with controls set in it: each `{name}` of the message is the control of that name. */
export function said(key: string, parts: Readonly<Record<string, ReactNode>>): ReactNode[] {
  const marked = t(key, Object.fromEntries(Object.keys(parts).map((name) => [name, `\u0000${name}\u0000`])));
  return marked.split("\u0000").map((piece, i) => <Fragment key={i}>{i % 2 === 1 ? parts[piece] : piece}</Fragment>);
}
const Num = (p: { value: number | undefined; min: number; max: number; whole?: boolean; label: string; onSet(v: number | undefined): void; testId?: string; blank?: string }) => <Typed className="cue-say-num" {...p} />;
export function Pick({ value, options, label, onSet, testId }: { value: string; options: readonly (readonly [string, string])[]; label: string; onSet(v: string): void; testId?: string }) {
  return (
    <select className="cue-say-pick mono" value={value} aria-label={label} onChange={(e) => onSet(e.target.value)} data-testid={testId}>
      {options.map(([v, text]) => (
        <option key={v} value={v}>
          {text}
        </option>
      ))}
    </select>
  );
}
/** One rule as a sentence, with a button that takes it out where it can be. */
export function Said({ children, onRemove, what, testId }: { children: ReactNode; onRemove?: (() => void) | undefined; what?: string; testId: string }) {
  return (
    <div className="cue-say" data-testid={testId}>
      <span className="cue-say-words">{children}</span>
      {onRemove && (
        <button type="button" className="btn btn-mini btn-sq btn-quiet" aria-label={t("workspace.sounds.say.remove", { rule: what ?? "" })} title={t("workspace.sounds.say.remove", { rule: what ?? "" })} onClick={onRemove} data-testid={`${testId}-remove`}>
          ×
        </button>
      )}
    </div>
  );
}
export const Add = ({ label, onPress, testId }: { label: string; onPress(): void; testId: string }) => (
  <button type="button" className="ch-add" onClick={onPress} data-testid={testId}>
    + {label}
  </button>
);
const paramOptions = (params: readonly CueParam[]): [string, string][] => params.map((p) => [p.name, p.name]);

/** When a voice plays, or when the cue takes its other level: on every row, or while one value is in a range. */
function WhenSaid({ when, params, every, held, onSet, testId }: { when: When | undefined; params: readonly CueParam[]; every: string; held: string; onSet(w: When | undefined): void; testId: string }) {
  const pick = <Pick value={when?.param ?? ""} options={[["", t("workspace.sounds.say.every")], ...paramOptions(params)]} label={t("workspace.sounds.say.by")} onSet={(p) => onSet(p ? { param: p, from: 1 } : undefined)} testId={`${testId}-param`} />;
  if (!when) return <>{said(every, { when: pick })}</>;
  return (
    <>
      {said(held, {
        param: pick,
        from: <Num value={when.from} min={-100} max={100} label={t("studio.sounds.from")} blank={t("workspace.sounds.say.any")} onSet={(v) => onSet({ ...when, from: v })} testId={`${testId}-from`} />,
        to: <Num value={when.to} min={-100} max={100} label={t("studio.sounds.to")} blank={t("workspace.sounds.say.any")} onSet={(v) => onSet({ ...when, to: v })} testId={`${testId}-to`} />,
      })}
    </>
  );
}

export interface VoiceSaidProps {
  readonly voice: VoiceData;
  readonly params: readonly CueParam[];
  /** The longest the cue may last, in seconds: how far the sliders for a time reach. */
  readonly limit: number;
  /** A slider is being dragged: shown and not yet written. */
  onHold(v: VoiceData): void;
  /** The drag is let go: what is held is written and heard. */
  onSettle(): void;
  onChange(v: VoiceData): void;
  onRemove?: (() => void) | undefined;
}

/** The open voice: its sound, its note, its four numbers on sliders, and its rules as sentences. */
export function VoiceSaid({ voice, params, limit, onHold, onSettle, onChange, onRemove }: VoiceSaidProps) {
  const sound = (k: "sine" | "triangle" | "air"): void => {
    const base = { at: voice.at, attack: voice.attack, release: voice.release, level: voice.level, when: voice.when, repeat: voice.repeat };
    if (k === "air") onChange({ ...base, kind: "air", from: 1600, to: 500, band: false });
    else onChange({ ...base, kind: "tone", wave: k, note: voice.kind === "tone" ? voice.note : 10, fixed: voice.kind === "tone" ? voice.fixed : undefined });
  };
  const now = voice.kind === "tone" ? voice.wave : "air";
  const most = ms(limit);
  const time = (label: string, key: "at" | "attack" | "release", min: number, max: number, testId: string) => (
    <Slide label={label} value={ms(voice[key])} min={min} max={Math.max(max, min)} step={key === "attack" ? 1 : 5} most={1000} unit={t("workspace.sounds.ms")} whole onHold={(v) => onHold({ ...voice, [key]: seconds(v) })} onSettle={onSettle} onSet={(v) => onChange({ ...voice, [key]: seconds(v) })} testId={testId} />
  );
  const r = voice.repeat;
  return (
    <section className="cue-voice-sec" data-testid="voice-inspector">
      <div className="cue-voice-head">
        <div className="ch-choice" role="radiogroup" aria-label={t("studio.sounds.sound")} data-testid="voice-sound" data-value={now}>
          {(["sine", "triangle", "air"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={k === now} className="ch-opt" onClick={() => k !== now && sound(k)} data-testid={`voice-sound-${k}`}>
              <WaveMark wave={k} />
              {t(`studio.sounds.${k}`)}
            </button>
          ))}
        </div>
        {voice.kind === "tone" && (
          <span className="cue-note" role="group" aria-label={t("studio.sounds.note_name")} data-testid="voice-note" data-value={voice.note}>
            <span className="cue-note-name">{t("studio.sounds.note_name")}</span>
            <button type="button" className="btn btn-mini btn-sq btn-quiet" disabled={voice.note <= 0} aria-label={t("workspace.sounds.note_down")} title={t("workspace.sounds.note_down")} onClick={() => onChange({ ...voice, note: voice.note - 1 })} data-testid="voice-note-down">
              <Step back />
            </button>
            <span className="mono cue-note-at">{t("workspace.sounds.note_at", { note: noteName(voice.note), hz: Math.round(NOTES[voice.note] ?? 0) })}</span>
            <button type="button" className="btn btn-mini btn-sq btn-quiet" disabled={voice.note >= NOTES.length - 1} aria-label={t("workspace.sounds.note_up")} title={t("workspace.sounds.note_up")} onClick={() => onChange({ ...voice, note: voice.note + 1 })} data-testid="voice-note-up">
              <Step />
            </button>
          </span>
        )}
        {onRemove && (
          <button type="button" className="btn btn-mini btn-sq btn-quiet cue-voice-remove" aria-label={t("studio.sounds.remove_voice")} title={t("studio.sounds.remove_voice")} onClick={onRemove} data-testid="voice-remove">
            ×
          </button>
        )}
      </div>
      <div className="cue-slides">
        {time(t("workspace.sounds.starts"), "at", 0, most, "voice-at")}
        {time(t("workspace.sounds.rise"), "attack", ms(LIMITS.attack), Math.min(200, most), "voice-attack")}
        {time(t("workspace.sounds.fall"), "release", 5, most, "voice-release")}
        <Slide label={t("studio.sounds.level")} value={voice.level} min={0.01} max={1} step={0.01} onHold={(v) => onHold({ ...voice, level: v })} onSettle={onSettle} onSet={(v) => onChange({ ...voice, level: v })} testId="voice-level" />
      </div>
      <div className="cue-says">
        {voice.kind === "air" && (
          <Said testId="say-sweeps">
            {said("workspace.sounds.say.sweeps", {
              from: <Num value={voice.from} min={40} max={LIMITS.cutoff} label={t("studio.sounds.from_hz")} onSet={(v) => v !== undefined && onChange({ ...voice, from: v })} testId="voice-from" />,
              to: <Num value={voice.to} min={40} max={LIMITS.cutoff} label={t("studio.sounds.to_hz")} onSet={(v) => v !== undefined && onChange({ ...voice, to: v })} testId="voice-to" />,
              filter: <Pick value={voice.band ? "band" : "low"} options={[["low", t("workspace.sounds.say.low_pass")], ["band", t("workspace.sounds.say.band_pass")]]} label={t("studio.sounds.band")} onSet={(v) => onChange({ ...voice, band: v === "band" })} testId="voice-band" />,
            })}
          </Said>
        )}
        {params.length > 0 && (
          <>
            <Said testId="say-plays">
              <WhenSaid when={voice.when} params={params} every="workspace.sounds.say.plays_on" held="workspace.sounds.say.plays_when" onSet={(w) => onChange({ ...voice, when: w })} testId="voice-when" />
            </Said>
            {r && (
              <Said testId="say-repeats" what={t("studio.sounds.repeat")} onRemove={() => onChange({ ...voice, repeat: undefined })}>
                {said("workspace.sounds.say.repeats", {
                  param: <Pick value={r.param} options={paramOptions(params)} label={t("workspace.sounds.say.by")} onSet={(p) => onChange({ ...voice, repeat: { ...r, param: p } })} testId="voice-repeat-param" />,
                  min: <Num value={r.min} min={0} max={8} whole label={t("studio.sounds.min")} onSet={(v) => v !== undefined && onChange({ ...voice, repeat: { ...r, min: v } })} testId="voice-repeat-min" />,
                  max: <Num value={r.max} min={0} max={8} whole label={t("studio.sounds.max")} onSet={(v) => v !== undefined && onChange({ ...voice, repeat: { ...r, max: v } })} testId="voice-repeat-max" />,
                  note: <Num value={r.note} min={-8} max={8} whole label={t("studio.sounds.step_note")} onSet={(v) => v !== undefined && onChange({ ...voice, repeat: { ...r, note: v } })} testId="voice-repeat-note" />,
                  gap: <Num value={ms(r.at)} min={0} max={400} whole label={t("workspace.sounds.say.apart")} onSet={(v) => v !== undefined && onChange({ ...voice, repeat: { ...r, at: seconds(v) } })} testId="voice-repeat-gap" />,
                })}
              </Said>
            )}
            {voice.kind === "tone" && (
              <Said testId="say-fixed">
                {said("workspace.sounds.say.fixed", {
                  fixed: <Pick value={voice.fixed ? "fixed" : "climbs"} options={[["climbs", t("workspace.sounds.say.climbs_too")], ["fixed", t("workspace.sounds.say.stays")]]} label={t("studio.sounds.fixed")} onSet={(v) => onChange({ ...voice, fixed: v === "fixed" || undefined })} testId="voice-fixed" />,
                })}
              </Said>
            )}
            {!r && (
              <div className="cue-say-adds">
                <Add label={t("workspace.sounds.say.add_repeat")} onPress={() => onChange({ ...voice, repeat: { param: params[0]!.name, min: 0, max: 3, note: 1, at: 0.05 } })} testId="voice-repeat-add" />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** What is the whole cue's: its level and cutoff on sliders, and how it climbs, swells or changes its level, each a sentence. */
export function CueSaid({ data, params, onHold, onSettle, onChange }: { data: CueData; params: readonly CueParam[]; onHold(d: CueData): void; onSettle(): void; onChange(d: CueData): void }) {
  const s = data.shift;
  const first = params[0]?.name ?? "";
  return (
    <>
      <div className="cue-slides">
        <Slide label={t("studio.sounds.level")} value={data.level} min={0.01} max={2} step={0.01} most={4} onHold={(v) => onHold({ ...data, level: v })} onSettle={onSettle} onSet={(v) => onChange({ ...data, level: v })} testId="cue-level" />
        <Slide label={t("workspace.sounds.cutoff")} value={data.cutoff} min={100} max={LIMITS.cutoff} step={50} unit={t("workspace.sounds.hz")} whole onHold={(v) => onHold({ ...data, cutoff: v })} onSettle={onSettle} onSet={(v) => onChange({ ...data, cutoff: v })} testId="cue-cutoff" />
      </div>
      {params.length > 0 && (
        <div className="cue-says" data-testid="cue-rules">
          {s && (
            <Said testId="say-climbs" what={t("studio.sounds.shift")} onRemove={() => onChange({ ...data, shift: undefined })}>
              {said("workspace.sounds.say.climbs", {
                per: <Num value={s.per} min={-16} max={16} label={t("studio.sounds.per")} onSet={(v) => v !== undefined && onChange({ ...data, shift: { ...s, per: v } })} testId="rule-shift-per" />,
                param: <Pick value={s.param} options={paramOptions(params)} label={t("workspace.sounds.say.by")} onSet={(p) => onChange({ ...data, shift: { ...s, param: p } })} testId="rule-shift" />,
                past: <Num value={-s.offset} min={-100} max={100} label={t("workspace.sounds.say.past")} onSet={(v) => v !== undefined && onChange({ ...data, shift: { ...s, offset: -v } })} testId="rule-shift-past" />,
                min: <Num value={s.min} min={-16} max={16} label={t("studio.sounds.min")} onSet={(v) => v !== undefined && onChange({ ...data, shift: { ...s, min: v } })} testId="rule-shift-min" />,
                max: <Num value={s.max} min={-16} max={16} label={t("studio.sounds.max")} onSet={(v) => v !== undefined && onChange({ ...data, shift: { ...s, max: v } })} testId="rule-shift-max" />,
              })}
            </Said>
          )}
          {data.swell && (
            <Said testId="say-swells" what={t("studio.sounds.swell")} onRemove={() => onChange({ ...data, swell: undefined })}>
              {said("workspace.sounds.say.swells", {
                param: <Pick value={data.swell.param} options={paramOptions(params)} label={t("workspace.sounds.say.by")} onSet={(p) => onChange({ ...data, swell: { ...data.swell!, param: p } })} testId="rule-swell" />,
                from: <Num value={data.swell.from} min={0} max={2} label={t("studio.sounds.from")} onSet={(v) => v !== undefined && onChange({ ...data, swell: { ...data.swell!, from: v } })} testId="rule-swell-from" />,
                to: <Num value={data.swell.to} min={0} max={2} label={t("studio.sounds.to")} onSet={(v) => v !== undefined && onChange({ ...data, swell: { ...data.swell!, to: v } })} testId="rule-swell-to" />,
              })}
            </Said>
          )}
          {data.alt && (
            <Said testId="say-alt" what={t("studio.sounds.alt")} onRemove={() => onChange({ ...data, alt: undefined })}>
              {said("workspace.sounds.say.alt", {
                param: <Pick value={data.alt.when.param} options={paramOptions(params)} label={t("workspace.sounds.say.by")} onSet={(p) => onChange({ ...data, alt: { ...data.alt!, when: { ...data.alt!.when, param: p } } })} testId="rule-alt" />,
                from: <Num value={data.alt.when.from} min={-100} max={100} blank={t("workspace.sounds.say.any")} label={t("studio.sounds.from")} onSet={(v) => onChange({ ...data, alt: { ...data.alt!, when: { ...data.alt!.when, from: v } } })} testId="rule-alt-from" />,
                to: <Num value={data.alt.when.to} min={-100} max={100} blank={t("workspace.sounds.say.any")} label={t("studio.sounds.to")} onSet={(v) => onChange({ ...data, alt: { ...data.alt!, when: { ...data.alt!.when, to: v } } })} testId="rule-alt-to" />,
                level: <Num value={data.alt.level} min={0.01} max={4} label={t("studio.sounds.alt_level")} onSet={(v) => v !== undefined && onChange({ ...data, alt: { ...data.alt!, level: v } })} testId="rule-alt-level" />,
                cutoff: <Num value={data.alt.cutoff} min={100} max={LIMITS.cutoff} whole label={t("studio.sounds.alt_cutoff")} onSet={(v) => v !== undefined && onChange({ ...data, alt: { ...data.alt!, cutoff: v } })} testId="rule-alt-cutoff" />,
              })}
            </Said>
          )}
          {(!s || !data.swell || !data.alt) && (
            <div className="cue-say-adds">
              {!s && <Add label={t("workspace.sounds.say.add_climb")} onPress={() => onChange({ ...data, shift: { param: first, per: 1, offset: 0, min: 0, max: 8, round: "floor" } })} testId="rule-add-shift" />}
              {!data.swell && <Add label={t("workspace.sounds.say.add_swell")} onPress={() => onChange({ ...data, swell: { param: first, from: 0.75, to: 1 } })} testId="rule-add-swell" />}
              {!data.alt && <Add label={t("workspace.sounds.say.add_alt")} onPress={() => onChange({ ...data, alt: { when: { param: first, from: 1 }, level: data.level, cutoff: data.cutoff } })} testId="rule-add-alt" />}
            </div>
          )}
        </div>
      )}
    </>
  );
}
