import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { CEILING, CHANGE_FROM, STILL_MS, THEME_BEAT, THEME_MOTION, type ChangeMotion, type SkinMark } from "@openseas/board";
import { PALETTE, t, type Token } from "@openseas/boards";
import type { Project } from "@openseas/projects";
import { ProjectSkinSchema, type ProjectSkin } from "@openseas/protocol";
import { Add, Pick, Said, said } from "../assets/CueSaid.jsx";
import { BUNDLED } from "./bundle.js";
import { Adder, Remove } from "./edits.jsx";
import { Glyph } from "./glyphs.js";
import type { Place } from "./modes.js";
import { Back, type Edit } from "./panels.jsx";
import {
  BEAT_BAR,
  EASES,
  EVENT_MARKS_MOST,
  MOTION_CHANGES,
  MOTION_MOST,
  STAGGER_BAR,
  changeMotion,
  lengthProblem,
  lengthsAsked,
  markMade,
  markOf,
  placeFields,
  withBeat,
  withChangeMotion,
  withEventMarks,
  withEventPoints,
  withLength,
  withStagger,
  type MotionChange,
} from "./skinEdit.js";

/**
 * Motion, the fourth part of Skin (ADR 0161, ADR 0176): how each board change plays, where the skin says so and by
 * the theme where it does not; what plays across an event, the stagger between its places and the beat's pulse; the
 * lengths the board file plays its own motion by, each under a name; and the events, each with the marks it draws
 * and where its points rise. A change is written to the skin file, and the board on the bench plays it from the next move.
 */

/** What is picked: one of the four board changes, the stagger, the beat, or an event. */
type Picked = { readonly kind: "change"; readonly change: MotionChange } | { readonly kind: "stagger" } | { readonly kind: "beat" } | { readonly kind: "event"; readonly id: string };
/** What the strip plays for what is picked. */
type Shown =
  | { readonly kind: MotionChange; readonly motion: ChangeMotion }
  | { readonly kind: "stagger"; readonly gap: number; readonly motion: ChangeMotion }
  | { readonly kind: "beat"; readonly ms: number; readonly color: string }
  | { readonly kind: "event"; readonly marks: readonly SkinMark[] };
const COLOURS = Object.keys(PALETTE) as Token[];
const hue = (color: string | undefined): string => PALETTE[(color ?? "amber") as Token] ?? PALETTE.cream;
/** The three places a strip shows an event on. */
const SPOTS = [0, 1, 2] as const;

const CSS_EASE: Readonly<Record<(typeof EASES)[number], string>> = {
  linear: "linear",
  in: "cubic-bezier(0.55, 0, 1, 0.45)",
  out: "cubic-bezier(0, 0.55, 0.45, 1)",
  "in-out": "cubic-bezier(0.65, 0, 0.35, 1)",
};
/** How far the length's bar reads: past it a length is typed. */
const BAR = 400;

function mergedSkin(id: string): ProjectSkin | null {
  try {
    const read = ProjectSkinSchema.safeParse(
      JSON.parse(BUNDLED.get(id)?.files["skin.json"] ?? "null"),
    );
    return read.success ? read.data : null;
  } catch {
    return null;
  }
}
const same = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

function PlayMark() {
  return (
    <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true">
      <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
    </svg>
  );
}

/** A whole number of milliseconds, typed. Kept as typed while it is no number, and written once it is. */
function Ms({
  value,
  label,
  onChange,
  testId,
}: {
  value: number;
  label: string;
  onChange(ms: number): void;
  testId: string;
}) {
  const [text, setText] = useState(String(value));
  const [was, setWas] = useState(value);
  if (value !== was) {
    setWas(value);
    if (Number(text) !== value) setText(String(value));
  }
  const n = /^\d+$/.test(text.trim()) ? Number(text) : null;
  return (
    <span className="mo-ms">
      <input
        type="text"
        inputMode="numeric"
        className="tune-number mono"
        value={text}
        aria-label={label}
        aria-invalid={n === null || n > MOTION_MOST}
        onChange={(e) => {
          setText(e.target.value);
          const typed = /^\d+$/.test(e.target.value.trim())
            ? Number(e.target.value)
            : null;
          if (typed !== null && typed <= MOTION_MOST && typed !== value)
            onChange(typed);
        }}
        data-testid={testId}
      />
      <span className="ch-dim">{t("workspace.motion.ms")}</span>
    </span>
  );
}

/** What is picked played on a strip, as near as a panel can show it: the board on the bench plays the real one. */
function Preview({
  shown,
  run,
  loop,
  slow,
  reduced,
}: {
  shown: Shown;
  run: number;
  loop: boolean;
  slow: boolean;
  reduced: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(shown);
  useEffect(() => {
    const strip = ref.current;
    if (!strip || typeof strip.animate !== "function" || shown.kind === "event") return;
    const rate = slow ? 4 : 1;
    const more = loop ? { iterations: Infinity, endDelay: 400 } : { iterations: 1 };
    if (shown.kind === "beat") {
      // Reduced motion keeps the beat as a still flash: the wash stands a moment and is gone.
      const wash = strip.querySelector<HTMLElement>(".mo-wash");
      if (!wash || shown.ms <= 0) return;
      const full = THEME_BEAT.strength.to * 2;
      const played = reduced
        ? wash.animate([{ opacity: full }, { opacity: full }], { duration: Math.min(shown.ms, STILL_MS) * rate, fill: "none", ...more })
        : wash.animate([{ opacity: full }, { opacity: 0 }], { duration: Math.min(shown.ms, CEILING) * rate, easing: "cubic-bezier(0.33, 1, 0.68, 1)", fill: "none", ...more });
      return () => played.cancel();
    }
    const { motion } = shown;
    const frames: Keyframe[] =
      shown.kind === "travel"
        ? [
            { transform: "translateX(0)" },
            { transform: "translateX(var(--mo-run))" },
          ]
        : shown.kind === "arrive" || shown.kind === "stagger"
          ? [{ transform: "translateY(-150%)" }, { transform: "translateY(0)" }]
          : shown.kind === "change"
            ? [{ transform: `scale(${CHANGE_FROM})` }, { transform: "scale(1)" }]
            : motion.as === "fade"
              ? [{ opacity: 1 }, { opacity: 0 }]
              : [
                  { transform: "scale(1)", opacity: 1 },
                  { transform: "scale(0.05)", opacity: 0.4 },
                ];
    const duration = reduced ? 0 : Math.min(motion.ms, CEILING) * rate;
    const gap = shown.kind === "stagger" && !reduced ? shown.gap * rate : 0;
    const pieces = [...strip.querySelectorAll<HTMLElement>(".mo-piece")];
    const played = pieces.map((el, i) =>
      el.animate(frames, {
        duration: Math.max(1, duration),
        delay: gap * i,
        // Every piece of a loop comes round together, whatever its turn.
        ...(loop ? { iterations: Infinity, endDelay: 400 + gap * (pieces.length - 1 - i) } : { iterations: 1 }),
        easing: CSS_EASE[motion.ease ?? "out"],
        fill: shown.kind === "leave" ? "none" : "both",
      }),
    );
    return () => played.forEach((a) => a.cancel());
    // What is shown is read by its text, so a new object of the same motion never plays it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, run, loop, slow, reduced]);
  const many = shown.kind === "stagger" || shown.kind === "event";
  return (
    <div className="mo-strip" data-testid="mo-preview" data-kind={shown.kind} ref={ref}>
      {shown.kind === "beat" && <span className="mo-wash" style={{ background: hue(shown.color) }} />}
      {(many ? SPOTS : [0]).map((i) => (
        <span key={i} className="mo-piece" style={many ? { left: 8 + i * 48 } : undefined} />
      ))}
      {shown.kind === "event" &&
        shown.marks.map((m, i) => {
          const mark = markOf(m);
          return mark.shape === "line" ? (
            <span key={i} className="mo-mark-line" style={{ background: hue(mark.color) }} data-testid="mo-preview-line" />
          ) : (
            <span key={i} className="mo-mark-ring" style={{ borderColor: hue(mark.color) }} data-testid="mo-preview-ring" />
          );
        })}
    </div>
  );
}

/** A length on a ruler, with the theme's marked on it, and the number typed beside its name. */
function Ruler({
  name,
  value,
  theme,
  most,
  themeSays,
  onSet,
}: {
  name: string;
  value: number;
  theme: number;
  most: number;
  themeSays: string;
  onSet(ms: number): void;
}) {
  return (
    <section className="ch-sec">
      <div className="mo-len-head">
        <h3 className="ch-h">{t("workspace.motion.length_word")}</h3>
        <Ms
          value={value}
          label={t("workspace.motion.length_of", { name })}
          onChange={onSet}
          testId="mo-ms"
        />
      </div>
      <div
        className="mo-bar"
        style={
          {
            "--mo-at": `${(Math.min(value, most) / most) * 100}%`,
            "--mo-theme": `${(Math.min(theme, most) / most) * 100}%`,
          } as CSSProperties
        }
      >
        <input
          type="range"
          min={0}
          max={most}
          step={5}
          value={Math.min(value, most)}
          aria-label={t("workspace.motion.length_of", { name })}
          onChange={(e) => onSet(Number(e.target.value))}
          data-testid="mo-slider"
        />
        <span className="mo-theme-mark">{themeSays}</span>
      </div>
    </section>
  );
}

export function MotionPanel({
  project,
  edit,
  onGoto,
}: {
  project: Project;
  edit: Edit;
  onGoto(place: Place): void;
}) {
  const merged = useMemo(() => mergedSkin(project.id), [project.id]);
  const [pick, setPick] = useState<Picked>({ kind: "change", change: "travel" });
  const [run, setRun] = useState(0);
  const [loop, setLoop] = useState(false);
  const [slow, setSlow] = useState(false);
  const [reduced, setReduced] = useState(false);
  const text = project.files["skin.json"];
  const skin = project.skin;
  const doc = project.document;
  // The events a skin dresses: each that moves a piece, or carries a place to draw a mark from.
  const events = (doc?.events ?? []).filter((e) => (e.changes ?? []).length > 0 || placeFields(e).length > 0);
  // An event that has gone from the document is no longer picked.
  const at: Picked = pick.kind === "event" && !events.some((e) => e.id === pick.id) ? { kind: "change", change: "travel" } : pick;
  const picked: MotionChange = at.kind === "change" ? at.change : "arrive";
  const own = changeMotion(skin, picked);
  const theme: ChangeMotion = THEME_MOTION[picked];
  const now: ChangeMotion = own ?? theme;
  const set = (to: Partial<ChangeMotion>, summary: string): void =>
    edit(
      "skin.json",
      withChangeMotion(text, picked, { ...now, ...to }),
      `motion ${picked}: ${summary}`,
    );
  const stagger = skin.motion?.stagger;
  const beat = skin.motion?.beat;
  const pulse = beat ?? THEME_BEAT;
  const moment = doc?.moment;
  const event = at.kind === "event" ? events.find((e) => e.id === at.id) : undefined;
  const dress = event ? skin.events?.[event.id] : undefined;
  const marks = dress?.marks ?? [];
  const places = placeFields(event);
  const lined = places.filter((f) => f.many);
  const setMarks = (next: readonly SkinMark[], summary: string): void => {
    if (event) edit("skin.json", withEventMarks(text, event.id, next), `${event.id}: ${summary}`);
  };
  const lengths = skin.motion?.lengths ?? {};
  const asked = lengthsAsked(project.files["board.ts"]);
  const names = [...new Set([...asked, ...Object.keys(lengths)])];
  const playedBy = events
    .filter((e) => (e.changes ?? []).includes(picked))
    .map((e) => e.id);
  const play = (to: Picked): void => {
    setPick(to);
    setRun((n) => n + 1);
  };
  const shown: Shown =
    at.kind === "stagger"
      ? { kind: "stagger", gap: stagger ?? 0, motion: changeMotion(skin, "arrive") ?? THEME_MOTION.arrive }
      : at.kind === "beat"
        ? { kind: "beat", ms: pulse.ms, color: pulse.color }
        : at.kind === "event"
          ? { kind: "event", marks }
          : { kind: picked, motion: now };
  const ownDot = (mine: unknown, was: unknown, id: string) =>
    mine !== undefined ? (
      !same(mine, was) && <i className="ch-changed" data-testid={`mo-dot-${id}`} />
    ) : (
      <span className="ch-dim">{t("workspace.motion.theme")}</span>
    );
  const colourPick = (value: string, onSet: (v: string) => void, testId: string) => (
    <>
      <i className="mo-swatch" style={{ background: hue(value) }} />
      <Pick value={value} options={COLOURS.map((c) => [c, c] as const)} label={t("workspace.motion.colour")} onSet={onSet} testId={testId} />
    </>
  );
  return (
    <div className="ws-motion st" data-testid="motion">
      {/* What is picked plays in a strip that stands still at the head; the lists and what is picked scroll under it, or beside it when wide (ADR 0169). */}
      <div className="mo-stage">
        <Preview
          shown={shown}
          run={run}
          loop={loop}
          slow={slow}
          reduced={reduced}
        />
        <div className="mo-tools">
          <button
            type="button"
            className="btn btn-mini"
            onClick={() => setRun((n) => n + 1)}
            data-testid="mo-play"
          >
            <PlayMark /> {t("workspace.motion.play_word")}
          </button>
          <button
            type="button"
            className="btn btn-mini btn-quiet"
            aria-pressed={loop}
            onClick={() => setLoop((x) => !x)}
            data-testid="mo-loop"
          >
            {t("workspace.motion.loop")}
          </button>
          <span
            className="ch-choice"
            role="radiogroup"
            aria-label={t("workspace.motion.speed")}
          >
            <button
              type="button"
              role="radio"
              aria-checked={!slow}
              className="ch-opt"
              onClick={() => setSlow(false)}
              data-testid="mo-speed-1"
            >
              1×
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={slow}
              className="ch-opt"
              onClick={() => setSlow(true)}
              data-testid="mo-speed-quarter"
            >
              ¼×
            </button>
          </span>
          <label className="mo-reduced">
            <span>{t("workspace.motion.reduced")}</span>
            <input
              type="checkbox"
              role="switch"
              className="switch"
              checked={reduced}
              onChange={(e) => setReduced(e.target.checked)}
              data-testid="mo-reduced"
            />
          </label>
        </div>
      </div>
      <div className="mo-scroll">
      <div className="mo-lists">
      <section className="ch-sec mo-changes" data-testid="mo-changes">
        <h3 className="ch-h">
          {t("workspace.motion.changes")}
          <span className="ch-n">{MOTION_CHANGES.length}</span>
        </h3>
        <p className="ch-says">{t("workspace.motion.changes_says")}</p>
        <div className="mo-list">
          {MOTION_CHANGES.map((kind) => {
            const mine = changeMotion(skin, kind);
            const row: ChangeMotion = mine ?? THEME_MOTION[kind];
            const on = at.kind === "change" && kind === picked;
            return (
              <div
                key={kind}
                className={`mo-row${on ? " is-on" : ""}`}
                data-testid={`mo-change-${kind}`}
                data-own={mine ? "1" : "0"}
              >
                <button
                  type="button"
                  className="cue-play"
                  onClick={() => play({ kind: "change", change: kind })}
                  aria-label={t("workspace.motion.play", { change: kind })}
                  title={t("workspace.motion.play", { change: kind })}
                  data-testid={`mo-play-${kind}`}
                >
                  <PlayMark />
                </button>
                <button
                  type="button"
                  className="mo-pick"
                  aria-pressed={on}
                  onClick={() => setPick({ kind: "change", change: kind })}
                  data-testid={`mo-pick-${kind}`}
                >
                  <Glyph group="events.changes" value={kind} size={14} />
                  <span className="mono">{kind}</span>
                  {ownDot(mine, merged?.motion?.changes?.[kind], kind)}
                  {row.ms === 0 ? (
                    <span className="mo-row-end ch-dim">{t("workspace.motion.at_once")}</span>
                  ) : (
                    <span className="mo-row-end">
                      <Glyph
                        group="motion.ease"
                        value={row.ease ?? "out"}
                        size={14}
                      />
                      <span className="mono">{row.ms}</span>
                      <span className="ch-dim">{t("workspace.motion.ms")}</span>
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>
      <section className="ch-sec mo-across" data-testid="mo-across">
        <h3 className="ch-h">{t("workspace.motion.across")}</h3>
        <p className="ch-says">{t("workspace.motion.across_says")}</p>
        <div className="mo-list">
          <div className={`mo-row${at.kind === "stagger" ? " is-on" : ""}`} data-testid="mo-across-stagger" data-own={stagger === undefined ? "0" : "1"}>
            <button type="button" className="cue-play" onClick={() => play({ kind: "stagger" })} aria-label={t("workspace.motion.play", { change: "stagger" })} title={t("workspace.motion.play", { change: "stagger" })} data-testid="mo-play-stagger">
              <PlayMark />
            </button>
            <button type="button" className="mo-pick" aria-pressed={at.kind === "stagger"} onClick={() => setPick({ kind: "stagger" })} data-testid="mo-pick-stagger">
              <span className="mono">stagger</span>
              {ownDot(stagger, merged?.motion?.stagger, "stagger")}
              {(stagger ?? 0) === 0 ? (
                <span className="mo-row-end ch-dim">{t("workspace.motion.together")}</span>
              ) : (
                <span className="mo-row-end">
                  <span className="mono">{stagger}</span>
                  <span className="ch-dim">{t("workspace.motion.ms")}</span>
                </span>
              )}
            </button>
          </div>
          <div className={`mo-row${at.kind === "beat" ? " is-on" : ""}`} data-testid="mo-across-beat" data-own={beat ? "1" : "0"}>
            <button type="button" className="cue-play" onClick={() => play({ kind: "beat" })} aria-label={t("workspace.motion.play", { change: "beat" })} title={t("workspace.motion.play", { change: "beat" })} data-testid="mo-play-beat">
              <PlayMark />
            </button>
            <button type="button" className="mo-pick" aria-pressed={at.kind === "beat"} onClick={() => setPick({ kind: "beat" })} data-testid="mo-pick-beat">
              <span className="mono">beat</span>
              {ownDot(beat, merged?.motion?.beat, "beat")}
              <span className="mo-row-end">
                <i className="mo-swatch" style={{ background: hue(pulse.color) }} />
                <span className="mono">{pulse.ms}</span>
                <span className="ch-dim">{t("workspace.motion.ms")}</span>
              </span>
            </button>
          </div>
        </div>
      </section>
      <section className="ch-sec mo-lengths" data-testid="mo-lengths">
        <h3 className="ch-h">
          {t("workspace.motion.lengths")}
          <span className="ch-n">{names.length}</span>
        </h3>
        <p className="ch-says">{t("workspace.motion.lengths_says")}</p>
        {names.length === 0 && (
          <p className="ch-desc ch-dim">
            {t(
              project.files["board.ts"] === undefined
                ? "workspace.motion.lengths_no_file"
                : "workspace.motion.lengths_none",
            )}
          </p>
        )}
        <div className="mo-list">
          {names.map((name) => {
            const has = name in lengths;
            const was = merged?.motion?.lengths?.[name];
            return (
              <div
                key={name}
                className="mo-length"
                data-testid={`mo-length-${name}`}
              >
                <span className="ch-id mono">{name}</span>
                {has ? (
                  <>
                    <Ms
                      value={lengths[name]!}
                      label={t("workspace.motion.length_of", { name })}
                      onChange={(ms) =>
                        edit(
                          "skin.json",
                          withLength(text, name, ms),
                          `length ${name}: ${ms} ms`,
                        )
                      }
                      testId={`mo-length-ms-${name}`}
                    />
                    {was !== undefined && was !== lengths[name] && (
                      <span
                        className="ch-was"
                        data-testid={`mo-length-was-${name}`}
                      >
                        {t("workspace.was", { value: String(was) })}
                        <Back
                          name={name}
                          value={String(was)}
                          onReset={() =>
                            edit(
                              "skin.json",
                              withLength(text, name, was),
                              `length ${name}: as merged`,
                            )
                          }
                          testId={`mo-length-reset-${name}`}
                        />
                      </span>
                    )}
                    {!asked.includes(name) && (
                      <Remove
                        what={name}
                        onPress={() =>
                          edit(
                            "skin.json",
                            withLength(text, name, null),
                            `length ${name}: removed`,
                          )
                        }
                        testId={`mo-length-remove-${name}`}
                      />
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    className="ch-add"
                    onClick={() =>
                      edit(
                        "skin.json",
                        withLength(text, name, THEME_MOTION.travel.ms),
                        `length ${name}: named`,
                      )
                    }
                    data-testid={`mo-length-set-${name}`}
                  >
                    {t("workspace.motion.length_set")}
                  </button>
                )}
                {!has && (
                  <p className="ch-desc is-owed">
                    {t("workspace.motion.length_owed", { name })}
                  </p>
                )}
                {has &&
                  !asked.includes(name) &&
                  project.files["board.ts"] !== undefined && (
                    <p className="ch-desc ch-dim">
                      {t("workspace.motion.length_unasked")}
                    </p>
                  )}
              </div>
            );
          })}
        </div>
        <div className="ch-foot">
          <Adder
            what={t("workspace.motion.length")}
            check={(name) => lengthProblem(names, name)}
            onAdd={(name) =>
              edit(
                "skin.json",
                withLength(text, name, THEME_MOTION.travel.ms),
                `length ${name}: named`,
              )
            }
            testId="length"
          />
          {project.files["board.ts"] !== undefined && (
            <button
              type="button"
              className="ch-chip ch-link is-link"
              onClick={() => onGoto({ chapter: "code", file: "board.ts", find: "length(" })}
              data-testid="mo-board-file"
            >
              <span className="ch-link-what">board.ts</span>
            </button>
          )}
        </div>
      </section>
      <section className="ch-sec mo-played-sec" data-testid="mo-played">
        <h3 className="ch-h">
          {t("workspace.motion.played_on")}
          <span className="ch-n">{events.length}</span>
        </h3>
        <p className="ch-says">{t("workspace.motion.played_says")}</p>
        {events.length === 0 && (
          <p className="ch-desc ch-dim">{t("workspace.motion.played_none")}</p>
        )}
        <div className="mo-played">
          {events.map((e) => {
            const on = at.kind === "event" && at.id === e.id;
            return (
              <button
                key={e.id}
                type="button"
                className={`mo-event${on ? " is-on" : ""}`}
                aria-pressed={on}
                onClick={() => setPick({ kind: "event", id: e.id })}
                data-testid={`mo-event-${e.id}`}
              >
                <span className="mono">{e.id}</span>
                <span className="ch-fields">
                  {(e.changes ?? []).map((c) => (
                    <span
                      key={c}
                      className={`ch-chip${at.kind === "change" && c === picked ? " is-on" : ""}`}
                    >
                      <Glyph group="events.changes" value={c} size={13} />
                      <span className="mono">{c}</span>
                    </span>
                  ))}
                  {(skin.events?.[e.id]?.marks ?? []).map((m, i) => (
                    <span key={`mark-${i}`} className="ch-chip mo-mark-chip" data-testid={`mo-event-mark-${e.id}-${i}`}>
                      <i className={`mo-mark-dot is-${markOf(m).shape}`} style={{ color: hue(markOf(m).color) }} />
                      <span className="mono">{markOf(m).field}</span>
                    </span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="ch-chip ch-link is-link"
          onClick={() => onGoto({ chapter: "round" })}
          data-testid="mo-round"
        >
          {t("workspace.motion.set_in_round")}
        </button>
      </section>
      </div>
      <div className="mo-main" data-testid="mo-detail" data-change={at.kind === "change" ? picked : at.kind === "event" ? `event:${at.id}` : at.kind}>
        {at.kind === "change" && (
          <>
            <div className="mo-head">
              <div>
                <h3 className="mo-title">{t(`workspace.motion.kind.${picked}`)}</h3>
                <p className="ch-desc">
                  {playedBy.length > 0
                    ? t(`workspace.motion.says.${picked}`, {
                        events: playedBy.join(", "),
                      })
                    : t(`workspace.motion.says_none.${picked}`)}
                </p>
              </div>
              {own && (
                <button
                  type="button"
                  className="ch-add"
                  onClick={() =>
                    edit(
                      "skin.json",
                      withChangeMotion(text, picked, null),
                      `motion ${picked}: left to the theme`,
                    )
                  }
                  data-testid="mo-to-theme"
                >
                  {t("workspace.motion.to_theme")}
                </button>
              )}
            </div>
            <Ruler
              name={picked}
              value={now.ms}
              theme={theme.ms}
              most={BAR}
              themeSays={theme.ms === 0 ? t("workspace.motion.theme_at_once") : t("workspace.motion.theme_at", { ms: String(theme.ms) })}
              onSet={(ms) => set({ ms }, `${ms} ms`)}
            />
            <section className="ch-sec mo-pair">
          <div>
            <h3 className="ch-h">{t("workspace.motion.ease")}</h3>
            <span
              className="ch-choice"
              role="radiogroup"
              aria-label={t("workspace.motion.ease")}
              data-testid="mo-ease"
              data-value={now.ease ?? "out"}
            >
              {EASES.map((e) => (
                <button
                  key={e}
                  type="button"
                  role="radio"
                  aria-checked={(now.ease ?? "out") === e}
                  aria-label={e}
                  className="ch-opt mo-ease"
                  onClick={() => set({ ease: e }, `eases ${e}`)}
                  data-testid={`mo-ease-${e}`}
                >
                  <Glyph group="motion.ease" value={e} />
                  <span className="mono">{e}</span>
                </button>
              ))}
            </span>
          </div>
          {picked === "leave" && (
            <div>
              <h3 className="ch-h">{t("workspace.motion.leaves_by")}</h3>
              <span
                className="ch-choice"
                role="radiogroup"
                aria-label={t("workspace.motion.leaves_by")}
                data-testid="mo-as"
                data-value={now.as ?? "shrink"}
              >
                {(["shrink", "fade"] as const).map((as) => (
                  <button
                    key={as}
                    type="button"
                    role="radio"
                    aria-checked={(now.as ?? "shrink") === as}
                    aria-label={as}
                    className="ch-opt"
                    onClick={() => set({ as }, `leaves by ${as}`)}
                    data-testid={`mo-as-${as}`}
                  >
                    <Glyph group="motion.as" value={as} />
                    <span>{as}</span>
                  </button>
                ))}
              </span>
            </div>
          )}
        </section>
            <ul className="mo-notes" data-testid="mo-notes">
              <li className={own ? "" : "is-dim"}>
                {!own
                  ? t("workspace.motion.note_theme")
                  : picked === "change"
                    ? t(now.ms === 0 ? "workspace.motion.note_change_none" : "workspace.motion.note_change")
                    : now.ms === theme.ms
                      ? t("workspace.motion.note_same", { ms: String(theme.ms) })
                      : t(
                          now.ms < theme.ms
                            ? "workspace.motion.note_shorter"
                            : "workspace.motion.note_longer",
                          { ms: String(theme.ms) },
                        )}
              </li>
              <li className={now.ms > CEILING ? "is-owed" : ""}>
                {t(
                  now.ms > CEILING
                    ? "workspace.motion.note_over"
                    : "workspace.motion.note_ceiling",
                  { ms: String(CEILING) },
                )}
              </li>
              <li className="is-dim">{t("workspace.motion.note_board")}</li>
            </ul>
          </>
        )}
        {at.kind === "stagger" && (
          <>
            <div className="mo-head">
              <div>
                <h3 className="mo-title">{t("workspace.motion.stagger")}</h3>
                <p className="ch-desc">{t("workspace.motion.stagger_says")}</p>
              </div>
              {stagger !== undefined && (
                <button type="button" className="ch-add" onClick={() => edit("skin.json", withStagger(text, null), "stagger: left to the theme")} data-testid="mo-to-theme">
                  {t("workspace.motion.to_theme")}
                </button>
              )}
            </div>
            <Ruler name="stagger" value={stagger ?? 0} theme={0} most={STAGGER_BAR} themeSays={t("workspace.motion.theme_none")} onSet={(ms) => edit("skin.json", withStagger(text, ms), `stagger: ${ms} ms`)} />
            <ul className="mo-notes" data-testid="mo-notes">
              <li className={stagger === undefined ? "is-dim" : ""}>{t(stagger === undefined ? "workspace.motion.note_theme" : stagger === 0 ? "workspace.motion.note_stagger_none" : "workspace.motion.note_stagger")}</li>
              <li className="is-dim">{t("workspace.motion.note_stagger_board")}</li>
              <li className="is-dim">{t("workspace.motion.note_board")}</li>
            </ul>
          </>
        )}
        {at.kind === "beat" && (
          <>
            <div className="mo-head">
              <div>
                <h3 className="mo-title">{t("workspace.motion.beat")}</h3>
                <p className="ch-desc" data-testid="mo-beat-says">
                  {moment
                    ? t(moment.when ? "workspace.motion.beat_on_when" : "workspace.motion.beat_on", { event: moment.event, when: moment.when ?? "" })
                    : t("workspace.motion.beat_none")}
                </p>
              </div>
              {beat && (
                <button type="button" className="ch-add" onClick={() => edit("skin.json", withBeat(text, null), "beat: left to the theme")} data-testid="mo-to-theme">
                  {t("workspace.motion.to_theme")}
                </button>
              )}
            </div>
            <Ruler name="beat" value={pulse.ms} theme={THEME_BEAT.ms} most={BEAT_BAR} themeSays={t("workspace.motion.theme_at", { ms: String(THEME_BEAT.ms) })} onSet={(ms) => edit("skin.json", withBeat(text, { ms, color: pulse.color }), `beat: ${ms} ms`)} />
            <section className="ch-sec">
              <h3 className="ch-h">{t("workspace.motion.colour")}</h3>
              <div className="mo-says">
                <Said testId="mo-beat-colour">{said("workspace.motion.beat_said", { color: colourPick(pulse.color, (color) => edit("skin.json", withBeat(text, { ms: pulse.ms, color }), `beat: pulses in ${color}`), "mo-beat-color") })}</Said>
              </div>
            </section>
            <ul className="mo-notes" data-testid="mo-notes">
              <li className={beat ? "" : "is-dim"}>{t(beat ? "workspace.motion.note_beat" : "workspace.motion.note_theme")}</li>
              <li className="is-dim">{t("workspace.motion.note_beat_size")}</li>
              <li className="is-dim">{t("workspace.motion.note_beat_reduced")}</li>
            </ul>
            <button type="button" className="ch-chip ch-link is-link" onClick={() => onGoto({ chapter: "scoring" })} data-testid="mo-scoring">
              {t("workspace.motion.set_in_scoring")}
            </button>
          </>
        )}
        {at.kind === "event" && event && (
          <>
            <div className="mo-head">
              <div>
                <h3 className="mo-title mono">{event.id}</h3>
                <p className="ch-desc">{event.description}</p>
              </div>
            </div>
            <section className="ch-sec" data-testid="mo-marks">
              <h3 className="ch-h">
                {t("workspace.motion.marks")}
                <span className="ch-n">{marks.length}</span>
              </h3>
              <p className="ch-says">{t("workspace.motion.marks_says")}</p>
              {places.length === 0 ? (
                <p className="ch-desc ch-dim">{t("workspace.motion.marks_no_places")}</p>
              ) : (
                <div className="mo-says">
                  {marks.map((m, i) => {
                    const mark = markOf(m);
                    const swap = (next: SkinMark, summary: string): void => setMarks(marks.map((x, j) => (j === i ? next : x)), summary);
                    return (
                      <Said key={i} testId={`mo-mark-${i}`} what={t("workspace.motion.mark")} onRemove={() => setMarks(marks.filter((_, j) => j !== i), `no ${mark.shape} at ${mark.field}`)}>
                        {said("workspace.motion.mark_said", {
                          shape: (
                            <Pick
                              value={mark.shape}
                              options={[["ring", t("workspace.motion.mark_ring")] as const, ...(lined.length > 0 ? [["line", t("workspace.motion.mark_line")] as const] : [])]}
                              label={t("workspace.motion.mark_shape")}
                              onSet={(v) => {
                                const shape = v === "line" ? "line" : "ring";
                                const field = shape === "line" && !lined.some((f) => f.name === mark.field) ? lined[0]!.name : mark.field;
                                swap(markMade(shape, field, mark.color), `a ${shape} at ${field}`);
                              }}
                              testId={`mo-mark-shape-${i}`}
                            />
                          ),
                          field: (
                            <Pick
                              value={mark.field}
                              options={(mark.shape === "line" ? lined : places).map((f) => [f.name, f.name] as const)}
                              label={t("workspace.motion.mark_field")}
                              onSet={(field) => swap(markMade(mark.shape, field, mark.color), `a ${mark.shape} at ${field}`)}
                              testId={`mo-mark-field-${i}`}
                            />
                          ),
                          color: colourPick(mark.color ?? "amber", (color) => swap(markMade(mark.shape, mark.field, color), `a ${mark.shape} in ${color}`), `mo-mark-color-${i}`),
                        })}
                      </Said>
                    );
                  })}
                  {marks.length < EVENT_MARKS_MOST && <Add label={t("workspace.motion.mark_add")} onPress={() => setMarks([...marks, markMade("ring", places[0]!.name)], `a ring at ${places[0]!.name}`)} testId="mo-mark-add" />}
                </div>
              )}
            </section>
            <section className="ch-sec" data-testid="mo-rise">
              <h3 className="ch-h">{t("workspace.motion.rise")}</h3>
              {!Object.values(event.fields ?? {}).includes("points") ? (
                <p className="ch-desc ch-dim">{t("workspace.motion.rise_no_points")}</p>
              ) : (
                <>
                  <p className="ch-says">{t("workspace.motion.rise_says")}</p>
                  <span className="ch-choice" role="radiogroup" aria-label={t("workspace.motion.rise")} data-value={dress?.points ?? ""}>
                    {[null, ...places.map((f) => f.name)].map((field) => (
                      <button
                        key={field ?? ""}
                        type="button"
                        role="radio"
                        aria-checked={(dress?.points ?? null) === field}
                        className="ch-opt"
                        onClick={() => edit("skin.json", withEventPoints(text, event.id, field), `${event.id}: points rise from ${field ?? "what changed"}`)}
                        data-testid={`mo-rise-${field ?? "changed"}`}
                      >
                        {field === null ? t("workspace.motion.rise_changed") : <span className="mono">{field}</span>}
                      </button>
                    ))}
                  </span>
                </>
              )}
            </section>
            <ul className="mo-notes" data-testid="mo-notes">
              <li className="is-dim">{t("workspace.motion.note_marks")}</li>
              <li className="is-dim">{t("workspace.motion.note_callout")}</li>
            </ul>
          </>
        )}
      </div>
      </div>
    </div>
  );
}
