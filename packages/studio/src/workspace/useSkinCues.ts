import { useEffect, useRef } from "react";
import { MOTION } from "@openseas/boards/look";
import { cueArgsOf, playSkinCue, skinCueProblems } from "@openseas/boards/skin-cues";
import type { CueData, ProjectSkin } from "@openseas/protocol";
import type { Event } from "@openseas/puzzle";

/** How long the board takes to play one event, as it draws them one at a time: a cue sounds as its event is seen. */
const seenFor = (e: Event): number => (e.changes.length === 0 ? 0 : (e.changes.some((c) => c.change === "leave") ? MOTION.clear : MOTION.move) + 40);

/** The cues a skin plays for a moment, each as its data. A cue that breaks a rule of the brand book's sound is not played. */
export function cuesFor(skin: ProjectSkin, moment: string): CueData[] {
  const out: CueData[] = [];
  for (const name of skin.events?.[moment]?.cues ?? []) {
    const data = skin.cues?.[name];
    if (data && skinCueProblems(data).length === 0) out.push(data);
  }
  return out;
}

/**
 * The page's side of a skin's sound (ADR 0136): each event of the round sounds the cues the skin names for
 * it, in step with the board, which draws the events one after another; and the host's own moments, a
 * round's start and its end, sound theirs. The deal a round opens with is not a move and sounds only the
 * start. A playhead that jumps (`seek`, ADR 0147) sounds nothing. Nothing here reads the round's state or changes it.
 */
export function useSkinCues(skin: ProjectSkin, round: string, events: readonly Event[], ended: boolean, seek = 0): void {
  const at = useRef<{ round: string; played: number; due: number; ended: boolean; seek: number }>({ round: "", played: 0, due: 0, ended: false, seek: 0 });
  const timers = useRef<number[]>([]);
  const latest = useRef(skin);
  latest.current = skin;

  useEffect(() => {
    const now = performance.now();
    if (at.current.round !== round) {
      for (const id of timers.current) window.clearTimeout(id);
      timers.current = [];
      // The events a round starts with are its deal: seen, and voiced by the start alone.
      at.current = { round, played: events.length, due: now, ended, seek };
      for (const data of cuesFor(latest.current, "start")) playSkinCue(data);
      return;
    }
    // A timeline's playhead that jumps is seen at once, and heard not at all: only what plays out sounds.
    if (at.current.seek !== seek) {
      for (const id of timers.current) window.clearTimeout(id);
      timers.current = [];
      at.current = { round, played: events.length, due: now, ended, seek };
      return;
    }
    let due = Math.max(at.current.due, now);
    for (const event of events.slice(at.current.played)) {
      const wait = due - now;
      const sound = (): void => {
        for (const data of cuesFor(latest.current, event.event)) playSkinCue(data, cueArgsOf(event));
      };
      if (wait <= 0) sound();
      else timers.current.push(window.setTimeout(sound, wait));
      due += seenFor(event);
    }
    at.current.played = events.length;
    at.current.due = due;
    if (ended && !at.current.ended) {
      at.current.ended = true;
      timers.current.push(window.setTimeout(() => cuesFor(latest.current, "end").forEach((data) => playSkinCue(data)), Math.max(0, due - now)));
    }
  }, [round, events, ended, seek]);

  useEffect(
    () => () => {
      for (const id of timers.current) window.clearTimeout(id);
    },
    [],
  );
}
