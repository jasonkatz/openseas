import { useMemo, useState } from "react";
import { LIMITS, SKIN_CUE_PARAMS, SKIN_CUE_PROBES, STARTER_CUES, playSkinCue, skinCueProblems, starterCue, t } from "@openseas/boards";
import { drawingsNeeded, nameOf, type Project } from "@openseas/projects";
import { ProjectSkinSchema, type CueData, type Drawing, type ProjectSkin } from "@openseas/protocol";
import { CueEditor } from "../assets/SoundPanel.jsx";
import { PiecesPanel } from "../assets/SpritePanel.jsx";
import { useWidePanel } from "../studio/wide.js";
import { BUNDLED } from "./bundle.js";
import type { Edit } from "./panels.jsx";
import { EVENT_CUES_MOST, voicedMoments, withCue, withEventCues, withPiece } from "./skinEdit.js";

/** A project's skin as it is merged: what a piece or a cue is put back to. Null for a project that is not merged yet. */
function useMerged(id: string): ProjectSkin | null {
  return useMemo(() => {
    try {
      const read = ProjectSkinSchema.safeParse(JSON.parse(BUNDLED.get(id)?.files["skin.json"] ?? "null"));
      return read.success ? read.data : null;
    } catch {
      return null;
    }
  }, [id]);
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
/** What a piece the skin has no drawing for starts as: a disc, to be redrawn. */
const BLANK: Drawing = { tint: "cream", layers: [{ kind: "disc", x: 12, y: 12, r: 8 }] };

/**
 * The Sprites mode of a project's page (ADR 0136): every drawing in the project's skin, and the older
 * page's editor for one of them. A change is written to the skin file, as a number is to the document: the
 * board draws it at once. A piece is put back to what is merged.
 */
export function SpritesPanel({ project, edit, focus, onFocus }: { project: Project; edit: Edit; focus: string | null; onFocus(name: string): void }) {
  const merged = useMerged(project.id);
  const pieces = project.skin.pieces;
  // What each piece is put back to: as merged, or, for one that is new here, as it stands.
  const shipped = useMemo(() => Object.fromEntries(Object.entries(pieces).map(([n, d]) => [n, merged?.pieces[n] ?? d])), [pieces, merged]);
  const drawn = useMemo(() => Object.fromEntries(Object.entries(pieces).filter(([n, d]) => !same(d, shipped[n]))), [pieces, shipped]);
  const undrawn = project.document ? drawingsNeeded(project.document).filter((k) => !pieces[k]) : [];
  const write = (name: string, drawing: Drawing, summary: string): void => edit("skin.json", withPiece(project.files["skin.json"], name, drawing), summary);
  return (
    <>
      {undrawn.length > 0 && (
        <section className="panel-sec" data-testid="ws-undrawn">
          <h3 className="panel-cap">{t("workspace.sprites.undrawn", { count: undrawn.length })}</h3>
          <p className="panel-note small">{t("workspace.sprites.undrawn_note")}</p>
          <div className="layer-add">
            {undrawn.map((k) => (
              <button
                key={k}
                type="button"
                className="btn btn-mini"
                onClick={() => {
                  write(k, BLANK, `piece ${k}: drawn`);
                  onFocus(k);
                }}
                data-testid={`ws-draw-${k}`}
              >
                + <code className="mono">{k}</code>
              </button>
            ))}
          </div>
        </section>
      )}
      <PiecesPanel designed id={project.id} shipped={shipped} drawn={drawn} focus={focus} onFocus={onFocus} onChange={(name, d) => write(name, d ?? shipped[name]!, d ? `piece ${name}: redrawn` : `piece ${name}: reset`)} />
    </>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true">
      <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
    </svg>
  );
}

/**
 * The Sounds mode of a project's page (ADR 0136): the cues the project's skin holds, what each event of the
 * puzzle plays, and the older page's editor for one cue. A skin starts silent. A cue joins it as a copy of
 * one of its theme's, is the skin's own from then on, and is heard on the board as soon as an event names it.
 */
export function SoundsPanel({ project, edit, focus, onFocus }: { project: Project; edit: Edit; focus: string | null; onFocus(name: string | null): void }) {
  const merged = useMerged(project.id);
  const cues = project.skin.cues ?? {};
  const names = Object.keys(cues);
  const name = focus && focus in cues ? focus : (names[0] ?? null);
  const spare = STARTER_CUES.filter((n) => !(n in cues));
  const [adding, setAdding] = useState<string>("");
  const pick = adding !== "" && spare.includes(adding as (typeof spare)[number]) ? (adding as (typeof spare)[number]) : spare[0];
  const text = project.files["skin.json"];
  const moments = project.document ? voicedMoments(project.document) : [];
  const described = new Map(project.document?.events.map((e) => [e.id, e.description]) ?? []);
  const voice = (cue: string, data: CueData | null, summary: string): void => edit("skin.json", withCue(text, cue, data), summary);

  // As a sidebar the open cue's row and roll stand still above the rest, which scrolls under them (ADR 0169).
  const wide = useWidePanel();
  const [pin, setPin] = useState<HTMLElement | null>(null);
  return (
    <>
    <div ref={setPin} className="cue-pin" />
    <div className="tune assets ws-sounds is-designed" data-testid="sounds">
      <div className="cue-list-sec">
        <section className="panel-sec">
          <h3 className="ch-h">
            {t("workspace.sounds.cues")}
            <span className="ch-n" data-testid="ws-cues-count">{names.length}</span>
          </h3>
          <p className="ch-says">{t("workspace.sounds.cues_says")}</p>
          {names.length === 0 && (
            <p className="ch-says is-owed" data-testid="ws-cues-none">
              {t("workspace.sounds.none")}
            </p>
          )}
          <div className="cue-rows">
            {names.map((cue) => {
              const data = cues[cue]!;
              const lasts = Math.max(0, ...data.voices.map((v) => v.at + v.attack + v.release));
              return (
                <div key={cue} className={`cue-row${cue === name ? " is-on" : ""}`} data-testid={`cue-${cue}`}>
                  <button type="button" className="cue-play" onClick={() => playSkinCue(data)} aria-label={t("studio.sounds.play", { cue })} title={t("studio.sounds.play", { cue })} data-testid={`cue-play-${cue}`}>
                    <PlayIcon />
                  </button>
                  <button type="button" className="cue-row-pick" onClick={() => onFocus(cue)} aria-pressed={cue === name} data-testid={`cue-edit-${cue}`}>
                    <span className="cue-row-name mono">
                      {cue}
                      {skinCueProblems(data).length > 0 ? <i className="rail-dot ws-rail-wrong" data-testid={`cue-wrong-${cue}`} /> : !same(data, merged?.cues?.[cue]) && <i className="rail-dot" data-testid={`cue-dot-${cue}`} />}
                    </span>
                    <svg className="cue-row-shape" viewBox="0 0 80 20" preserveAspectRatio="none" aria-hidden="true">
                      {lasts > 0 && data.voices.map((v, i) => <path key={i} d={`M${(v.at / lasts) * 80},20 L${((v.at + v.attack) / lasts) * 80},${20 - 18 * Math.min(1, v.level)} L${((v.at + v.attack + v.release) / lasts) * 80},20 Z`} />)}
                    </svg>
                    <span className="cue-row-ms">
                      <span className="mono">{Math.round(lasts * 1000)}</span> ms
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-mini btn-sq btn-quiet"
                    aria-label={t("workspace.sounds.remove", { cue })}
                    title={t("workspace.sounds.remove", { cue })}
                    onClick={() => {
                      voice(cue, null, `cue ${cue}: removed`);
                      if (cue === name) onFocus(null);
                    }}
                    data-testid={`cue-remove-${cue}`}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
          {pick && (
            <>
              <p className="ch-label">{t("workspace.sounds.copy")}</p>
              <div className="ws-cue-add">
                <select value={pick} aria-label={t("workspace.sounds.from_theme")} onChange={(e) => setAdding(e.target.value)} data-testid="ws-cue-pick">
                  {spare.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-mini cue-go"
                  onClick={() => {
                    voice(pick, starterCue(pick), `cue ${pick}: copied from the theme`);
                    onFocus(pick);
                  }}
                  data-testid="ws-cue-add"
                >
                  + {t("workspace.sounds.add_short")}
                </button>
              </div>
            </>
          )}
        </section>
        <section className="panel-sec" data-testid="ws-voiced">
          <h3 className="ch-h">
            {t("workspace.sounds.played")}
            <span className="ch-n">{moments.length}</span>
          </h3>
          <p className="ch-says">{t("workspace.sounds.played_says", { most: EVENT_CUES_MOST })}</p>
          <ul className="ws-voiced">
            {moments.map((moment) => {
              const plays = project.skin.events?.[moment]?.cues ?? [];
              const left = names.filter((n) => !plays.includes(n));
              const hosts = !described.has(moment);
              const set = (next: readonly string[], summary: string): void => edit("skin.json", withEventCues(text, moment, next), summary);
              return (
                <li key={moment} data-testid={`voiced-${moment}`}>
                  <span className="ws-voiced-name" title={described.get(moment) ?? t(`workspace.sounds.moment.${moment}`)}>
                    <code className="mono">{moment}</code>
                    {hosts && <small>{t("workspace.sounds.host")}</small>}
                  </span>
                  <span className="ws-voiced-cues">
                    {plays.length === 0 && <span className="ws-voiced-silent">{t("workspace.sounds.silent")}</span>}
                    {plays.map((cue) => (
                      <button key={cue} type="button" className={`ch-chip ${cues[cue] ? "is-on" : "is-bad"}`} title={t("workspace.sounds.unplay", { cue, event: moment })} onClick={() => set(plays.filter((c) => c !== cue), `${moment}: no longer plays ${cue}`)} data-testid={`voiced-${moment}-${cue}`}>
                        <span className="mono">{cue}</span> ×
                      </button>
                    ))}
                  </span>
                  {left.length > 0 && plays.length < EVENT_CUES_MOST && (
                    <select className="ws-voiced-add" value="" aria-label={t("workspace.sounds.play_for", { event: moment })} title={t("workspace.sounds.play_for", { event: moment })} onChange={(e) => e.target.value && set([...plays, e.target.value], `${moment}: plays ${e.target.value}`)} data-testid={`voiced-add-${moment}`}>
                      <option value="">+</option>
                      {left.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      {name && (
        <CueEditor
          key={name}
          name={name}
          data={cues[name]!}
          shipped={merged?.cues?.[name] ?? null}
          params={SKIN_CUE_PARAMS}
          probes={SKIN_CUE_PROBES}
          limit={LIMITS.cue}
          note={t("workspace.sounds.own", { name: nameOf(project) })}
          designed
          pin={wide ? null : pin}
          onChange={(d) => {
            const next = d ?? merged?.cues?.[name];
            if (next) voice(name, next, d ? `cue ${name}: revoiced` : `cue ${name}: reset`);
          }}
        />
      )}
    </div>
    </>
  );
}
