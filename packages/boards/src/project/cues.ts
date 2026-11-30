import type { CueData, VoiceData, When } from "@openseas/protocol";
import type { Event } from "@openseas/puzzle";
import { playCueData } from "../audio.js";
import { CUE_PARAMS, LIMITS, PROBES, SHIPPED_CUES, cueFrom, cueLength, type CueName, type CueParam } from "../cues.js";
import { cueProblemsWith, type LookProblem } from "../look/rules.js";

/**
 * A skin's cues (DOMAIN.md, "The skin", ADR 0136). A skin holds its own copy of every cue it plays and
 * names, for each event, the cues that event sounds. A skin's cue is played with what every event can
 * say of itself: which step of a cascade it is, and how many places it touched. Its rules name those two.
 */
export const SKIN_CUE_PARAMS = [
  { name: "step", kind: "count" },
  { name: "size", kind: "count" },
] as const satisfies readonly CueParam[];

/** What a skin's cue is played with when it is only listened to or measured: the first row is what the studio plays. */
export const SKIN_CUE_PROBES: readonly (readonly [number, number])[] = [[1, 3], [2, 4], [3, 3], [6, 8], [12, 20], [0, 0]];

/** What an event says of itself to a cue: its step of the cascade (0 when it is none), and the places its changes touched. */
export const cueArgsOf = (e: Pick<Event, "step" | "changes">): readonly [number, number] => [e.step ?? 0, e.changes.length];

/** The cue the page plays for a skin's cue's data and what an event said. */
export const skinCue = (data: CueData, args: readonly unknown[]) => cueFrom(data, SKIN_CUE_PARAMS, args);

/** Problems with a skin's cue, over every row a board may ask it with: the rules of docs/BRAND.md section 8, as the game's own cues are held to. */
export const skinCueProblems = (data: CueData): LookProblem[] => cueProblemsWith(data, SKIN_CUE_PARAMS, SKIN_CUE_PROBES, LIMITS.cue);

/** How long a skin's cue lasts at its longest, in seconds. */
export const skinCueLength = (data: CueData): number => SKIN_CUE_PROBES.reduce((most, args) => Math.max(most, cueLength(skinCue(data, args))), 0);

/** A parameter of one of the theme's cues, as a skin's cue hears the same thing: a cascade's step, or how much there was. */
const AS_SKIN: Readonly<Record<string, string>> = { chain: "step", steps: "step", pieces: "size", groups: "size", rows: "size" };

/**
 * One of the theme's starting cues as a new skin copies it (DOMAIN.md, "The theme"). The theme's cue was
 * written for a board that passed it parameters of its own; a rule naming one a skin's cue also hears is
 * kept under the skin's name for it, and a rule naming any other is settled as the cue first sounded:
 * a voice that would not sound then is left out, and the rule is dropped.
 */
export function starterCue(name: CueName): CueData {
  const data = SHIPPED_CUES[name];
  const params: readonly CueParam[] = CUE_PARAMS[name];
  const first = (PROBES[name] as readonly (readonly unknown[])[])[0] ?? [];
  const at = (param: string): number => {
    const a = first[params.findIndex((p) => p.name === param)];
    return typeof a === "boolean" ? (a ? 1 : 0) : typeof a === "number" ? a : 0;
  };
  const holds = (w: When): boolean => (w.from === undefined || at(w.param) >= w.from) && (w.to === undefined || at(w.param) <= w.to);
  const voices: VoiceData[] = [];
  for (const v of data.voices) {
    let next: VoiceData = v;
    if (v.when) {
      const as = AS_SKIN[v.when.param];
      if (as) next = { ...next, when: { ...v.when, param: as } };
      else if (!holds(v.when)) continue;
      else next = { ...next, when: undefined };
    }
    if (v.repeat) next = { ...next, repeat: AS_SKIN[v.repeat.param] ? { ...v.repeat, param: AS_SKIN[v.repeat.param]! } : undefined };
    voices.push(JSON.parse(JSON.stringify(next)) as VoiceData);
  }
  const alt = data.alt && !AS_SKIN[data.alt.when.param] && holds(data.alt.when) ? data.alt : null;
  return {
    level: alt ? alt.level : data.level,
    cutoff: alt ? alt.cutoff : data.cutoff,
    voices: voices.length > 0 ? voices : [JSON.parse(JSON.stringify({ ...data.voices[0]!, when: undefined, repeat: undefined })) as VoiceData],
    ...(data.shift && AS_SKIN[data.shift.param] ? { shift: { ...data.shift, param: AS_SKIN[data.shift.param]! } } : {}),
    ...(data.swell && AS_SKIN[data.swell.param] ? { swell: { ...data.swell, param: AS_SKIN[data.swell.param]! } } : {}),
    ...(data.alt && AS_SKIN[data.alt.when.param] ? { alt: { ...data.alt, when: { ...data.alt.when, param: AS_SKIN[data.alt.when.param]! } } } : {}),
  };
}

/** The theme's starting cues a skin may copy, by name. The beat's is the host's own and is not among them. */
export const STARTER_CUES: readonly CueName[] = (Object.keys(CUE_PARAMS) as CueName[]).filter((n) => n !== "beat");

/** Plays a skin's cue now, as an event with these arguments sounds it. Silent when the page is muted. */
export function playSkinCue(data: CueData, args: readonly unknown[] = SKIN_CUE_PROBES[0]!): void {
  playCueData(skinCue(data, args));
}
