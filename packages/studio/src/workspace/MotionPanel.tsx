import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { CEILING, THEME_MOTION, type ChangeMotion } from "@openseas/board";
import { t } from "@openseas/boards";
import type { Project } from "@openseas/projects";
import { ProjectSkinSchema, type ProjectSkin } from "@openseas/protocol";
import { BUNDLED } from "./bundle.js";
import { Adder, Remove } from "./edits.jsx";
import { Glyph } from "./glyphs.js";
import type { Place } from "./modes.js";
import { Back, type Edit } from "./panels.jsx";
import {
  EASES,
  MOTION_CHANGES,
  MOTION_MOST,
  changeMotion,
  lengthProblem,
  lengthsAsked,
  withChangeMotion,
  withLength,
  type MotionChange,
} from "./skinEdit.js";

/**
 * Motion, the fourth part of Skin (ADR 0161): how each board change plays, where the skin says so and by the theme
 * where it does not; the lengths the board file plays its own motion by, each under a name; and the events that
 * move pieces. A change is written to the skin file, and the board on the bench plays it from the next move.
 */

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

/** One board change played on a strip, as near as a panel can show it: the board on the bench plays the real one. */
function Preview({
  kind,
  motion,
  run,
  loop,
  slow,
  reduced,
}: {
  kind: MotionChange;
  motion: ChangeMotion;
  run: number;
  loop: boolean;
  slow: boolean;
  reduced: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof el.animate !== "function") return;
    const frames: Keyframe[] =
      kind === "travel"
        ? [
            { transform: "translateX(0)" },
            { transform: "translateX(var(--mo-run))" },
          ]
        : kind === "arrive"
          ? [{ transform: "translateY(-150%)" }, { transform: "translateY(0)" }]
          : motion.as === "fade"
            ? [{ opacity: 1 }, { opacity: 0 }]
            : [
                { transform: "scale(1)", opacity: 1 },
                { transform: "scale(0.05)", opacity: 0.4 },
              ];
    const duration = reduced
      ? 0
      : Math.min(motion.ms, CEILING) * (slow ? 4 : 1);
    const played = el.animate(frames, {
      duration: Math.max(1, duration),
      easing: CSS_EASE[motion.ease ?? "out"],
      fill: kind === "leave" ? "none" : "forwards",
      iterations: loop ? Infinity : 1,
      ...(loop ? { endDelay: 400 } : {}),
    });
    return () => played.cancel();
  }, [kind, motion.ms, motion.ease, motion.as, run, loop, slow, reduced]);
  return (
    <div className="mo-strip" data-testid="mo-preview" data-kind={kind}>
      <span ref={ref} className="mo-piece" />
    </div>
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
  const [picked, setPicked] = useState<MotionChange>("travel");
  const [run, setRun] = useState(0);
  const [loop, setLoop] = useState(false);
  const [slow, setSlow] = useState(false);
  const [reduced, setReduced] = useState(false);
  const text = project.files["skin.json"];
  const skin = project.skin;
  const own = changeMotion(skin, picked);
  const theme: ChangeMotion = THEME_MOTION[picked];
  const now: ChangeMotion = own ?? theme;
  const set = (to: Partial<ChangeMotion>, summary: string): void =>
    edit(
      "skin.json",
      withChangeMotion(text, picked, { ...now, ...to }),
      `motion ${picked}: ${summary}`,
    );
  const lengths = skin.motion?.lengths ?? {};
  const asked = lengthsAsked(project.files["board.ts"]);
  const names = [...new Set([...asked, ...Object.keys(lengths)])];
  const moving = (project.document?.events ?? []).filter(
    (e) => (e.changes ?? []).length > 0,
  );
  const playedBy = moving
    .filter((e) => e.changes!.includes(picked))
    .map((e) => e.id);
  const play = (kind: MotionChange): void => {
    setPicked(kind);
    setRun((n) => n + 1);
  };
  return (
    <div className="ws-motion st" data-testid="motion">
      {/* The three lists are one column that scrolls on its own when wide; as a sidebar they are laid out with the rest. */}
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
            const shown: ChangeMotion = mine ?? THEME_MOTION[kind];
            return (
              <div
                key={kind}
                className={`mo-row${kind === picked ? " is-on" : ""}`}
                data-testid={`mo-change-${kind}`}
                data-own={mine ? "1" : "0"}
              >
                <button
                  type="button"
                  className="cue-play"
                  onClick={() => play(kind)}
                  aria-label={t("workspace.motion.play", { change: kind })}
                  title={t("workspace.motion.play", { change: kind })}
                  data-testid={`mo-play-${kind}`}
                >
                  <PlayMark />
                </button>
                <button
                  type="button"
                  className="mo-pick"
                  aria-pressed={kind === picked}
                  onClick={() => setPicked(kind)}
                  data-testid={`mo-pick-${kind}`}
                >
                  <Glyph group="events.changes" value={kind} size={14} />
                  <span className="mono">{kind}</span>
                  {mine ? (
                    !same(mine, merged?.motion?.changes?.[kind]) && (
                      <i
                        className="ch-changed"
                        data-testid={`mo-dot-${kind}`}
                      />
                    )
                  ) : (
                    <span className="ch-dim">
                      {t("workspace.motion.theme")}
                    </span>
                  )}
                  <span className="mo-row-end">
                    <Glyph
                      group="motion.ease"
                      value={shown.ease ?? "out"}
                      size={14}
                    />
                    <span className="mono">{shown.ms}</span>
                    <span className="ch-dim">{t("workspace.motion.ms")}</span>
                  </span>
                </button>
              </div>
            );
          })}
          <div className="mo-row is-read" data-testid="mo-change-change">
            <span className="mo-pick">
              <Glyph group="events.changes" value="change" size={14} />
              <span className="mono">change</span>
              <span className="mo-row-end ch-dim">
                {t("workspace.motion.at_once")}
              </span>
            </span>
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
        <h3 className="ch-h">{t("workspace.motion.played_on")}</h3>
        <p className="ch-says">{t("workspace.motion.played_says")}</p>
        {moving.length === 0 && (
          <p className="ch-desc ch-dim">{t("workspace.motion.played_none")}</p>
        )}
        <div className="mo-played">
          {moving.map((e) => (
            <div
              key={e.id}
              className="mo-event"
              data-testid={`mo-event-${e.id}`}
            >
              <span className="mono">{e.id}</span>
              <span className="ch-fields">
                {e.changes!.map((c) => (
                  <span
                    key={c}
                    className={`ch-chip${c === picked ? " is-on" : ""}`}
                  >
                    <Glyph group="events.changes" value={c} size={13} />
                    <span className="mono">{c}</span>
                  </span>
                ))}
              </span>
            </div>
          ))}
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
      <div className="mo-main" data-testid="mo-detail" data-change={picked}>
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
        <div className="mo-stage">
          <Preview
            kind={picked}
            motion={now}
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
        <section className="ch-sec">
          <div className="mo-len-head">
            <h3 className="ch-h">{t("workspace.motion.length_word")}</h3>
            <Ms
              value={now.ms}
              label={t("workspace.motion.length_of", { name: picked })}
              onChange={(ms) => set({ ms }, `${ms} ms`)}
              testId="mo-ms"
            />
          </div>
          <div
            className="mo-bar"
            style={
              {
                "--mo-at": `${(Math.min(now.ms, BAR) / BAR) * 100}%`,
                "--mo-theme": `${(Math.min(theme.ms, BAR) / BAR) * 100}%`,
              } as CSSProperties
            }
          >
            <input
              type="range"
              min={0}
              max={BAR}
              step={5}
              value={Math.min(now.ms, BAR)}
              aria-label={t("workspace.motion.length_of", { name: picked })}
              onChange={(e) =>
                set({ ms: Number(e.target.value) }, `${e.target.value} ms`)
              }
              data-testid="mo-slider"
            />
            <span className="mo-theme-mark">
              {t("workspace.motion.theme_at", { ms: String(theme.ms) })}
            </span>
          </div>
        </section>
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
      </div>
    </div>
  );
}
