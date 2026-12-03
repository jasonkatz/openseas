import { t } from "@openseas/boards";
import { Tool } from "../studio/icons.jsx";
import { SPEEDS } from "../studio/roundClock.js";
import { useAltKey } from "../studio/Transport.jsx";
import { HintIcon } from "./icons.jsx";
import { GAPS, type RoundClock } from "./useRound.js";

const speedLabel = (s: number): string => (s === 0.5 ? "½×" : `${s}×`);

/**
 * The transport bar under a project's board (ADR 0138), the older page's bar (ADR 0068) for a project's
 * round: a new round, the same round again and a hint for every puzzle, and for one that runs on a clock
 * the clock too, held, stepped on a tick while held, and run at half or twice its speed. Each key the older
 * bar has does here what it does there. It deals rounds and drives time: no move is made or taken back here.
 * What a round is dealt on is here too (ADR 0141): the stage, where the ladder has more than one, and the seed.
 * Neither keeps the focus: a stage picked, or a seed entered, hands it back to the page, so the board reads the keys.
 */
export interface TransportProps {
  clock: RoundClock | null;
  over: boolean;
  /** The timeline's playhead is away from the end (ADR 0147): the clock is the end's, and stands till it is back there. */
  reviewing: boolean;
  canHint: boolean;
  /** The ladder's stages, each with the name the puzzle's words give it, and the one the round is dealt on. */
  stages: readonly { stage: string; name: string }[];
  stage: string;
  seed: string;
  setStage(stage: string): void;
  setSeed(seed: string): void;
  onNew(): void;
  onAgain(): void;
  onHint(): void;
  /** A still take's pace of playback on the timeline (ADR 0147): the wait between two moves, in milliseconds. */
  gap?: { readonly value: number; set(ms: number): void } | undefined;
}

export function ProjectTransport({ clock, over, reviewing, canHint, stages, stage, seed, setStage, setSeed, onNew, onAgain, onHint, gap }: TransportProps) {
  const held = clock !== null && clock.paused && !over;
  const toggle = (): void => {
    if (!clock || over || reviewing) return;
    if (clock.paused) clock.resume();
    else clock.pause();
  };
  useAltKey("KeyP", toggle);
  useAltKey("KeyR", onAgain);
  useAltKey("KeyN", onNew);
  useAltKey("KeyH", () => canHint && onHint());

  const playLabel = held ? t("studio.transport.resume") : t("studio.transport.pause");
  return (
    // A press does not take focus, as on the older page: the board reads the keys.
    <div className="transport ws-transport st" role="toolbar" onMouseDown={(e) => !(e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) && e.preventDefault()} aria-label={t("workspace.transport")} data-testid="ws-transport" data-paused={held ? "1" : "0"}>
      {stages.length > 1 && (
        <label className="tp-field tp-stage">
          <span className="tp-cap">{t("workspace.stage")}</span>
          <select
            value={stage}
            aria-label={t("workspace.stage")}
            onChange={(e) => {
              setStage(e.target.value);
              e.currentTarget.blur();
            }}
            data-testid="ws-stage"
          >
            {stages.map((s, i) => (
              <option key={s.stage} value={s.stage}>
                {`${i + 1}. ${s.name}`}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="tp-field tp-seed" title={t("workspace.seed_note")}>
        <span className="tp-cap">{t("workspace.seed")}</span>
        <input
          type="text"
          className="mono"
          value={seed}
          style={{ width: `${Math.min(14, Math.max(3, seed.length)) + 1.5}ch` }}
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="off"
          aria-label={t("workspace.seed")}
          onChange={(e) => setSeed(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => (e.key === "Enter" || e.key === "Escape") && e.currentTarget.blur()}
          data-testid="ws-seed"
        />
      </label>
      <span className="tp-gap" aria-hidden="true" />
      {clock && (
        <>
          <button type="button" className="tp-btn tp-main" disabled={over || reviewing} onClick={toggle} aria-label={playLabel} data-tip={`${playLabel} · Alt P`} data-testid="ws-play">
            <Tool icon={held || over ? "play" : "pause"} />
          </button>
          <button type="button" className="tp-btn" disabled={!held || reviewing} onClick={() => clock.step()} aria-label={t("studio.transport.step")} data-tip={t("studio.transport.step")} data-testid="ws-step">
            <Tool icon="step" />
          </button>
          <span className="tp-gap" aria-hidden="true" />
        </>
      )}
      <button type="button" className={`tp-btn${clock ? "" : " tp-main"}`} onClick={onNew} aria-label={t("workspace.new_round")} data-tip={`${t("workspace.new_round")} · Alt N`} data-testid="ws-new-round">
        <Tool icon="deal" />
      </button>
      <button type="button" className="tp-btn" onClick={onAgain} aria-label={t("workspace.same_round")} data-tip={`${t("workspace.same_round")} · Alt R`} data-testid="ws-restart">
        <Tool icon="restart" />
      </button>
      <span className="tp-gap" aria-hidden="true" />
      <button type="button" className="tp-btn" disabled={!canHint} onClick={onHint} aria-label={t("workspace.hint")} data-tip={`${t("workspace.hint")} · Alt H`} data-testid="ws-hint">
        <HintIcon />
      </button>
      {!clock && gap && (
        <>
          <span className="tp-gap" aria-hidden="true" />
          <label className="tp-field tp-pace" title={t("workspace.timeline.gap_note")}>
            <span className="tp-cap">{t("workspace.timeline.gap")}</span>
            <select
              value={gap.value}
              aria-label={t("workspace.timeline.gap_note")}
              onChange={(e) => {
                gap.set(Number(e.target.value));
                e.currentTarget.blur();
              }}
              data-testid="ws-gap"
            >
              {[...new Set([...GAPS, gap.value])].sort((a, b) => a - b).map((g) => (
                <option key={g} value={g}>
                  {t("workspace.timeline.seconds", { s: String(g / 1000) })}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {clock && (
        <>
          <span className="tp-gap" aria-hidden="true" />
          <div className="tp-speed" role="radiogroup" aria-label={t("studio.transport.speed")}>
            {SPEEDS.map((s) => (
              <button key={s} type="button" role="radio" className="tp-seg mono" aria-checked={clock.speed === s} onClick={() => clock.setSpeed(s)} data-testid={`ws-speed-${s}`}>
                {speedLabel(s)}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
