import type { ReactNode } from "react";

/**
 * The glyph of every fixed choice in the document's shape (`packages/puzzle/src/shape.ts`), as the studio's design
 * canvas draws them on its Components page: built in gets a picture, the same for any project (ADR 0156). A group is
 * one choice and holds a drawing for each value it may take, on a 24 unit square in the stroke the rail's marks have.
 * `test/chapters.test.ts` walks the shape and fails on a choice that has neither a group here nor a reason to be words.
 */
export const GLYPHS = {
  "board.shape": {
    "grid": <path d="M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16" />,
    "rings": <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 3v4.5M12 16.5V21M3 12h4.5M16.5 12H21" />,
  },
  "board.touch": {
    "4": <path d="M9 9h6v6H9zM12 2v5M12 17v5M2 12h5M17 12h5" />,
    "8": <path d="M9 9h6v6H9zM12 2v5M12 17v5M2 12h5M17 12h5M4.5 4.5l4 4M15.5 15.5l4 4M19.5 4.5l-4 4M8.5 15.5l-4 4" />,
  },
  "round.tempo.kind": {
    "still": <><path d="M3 12h18" /><circle cx="7" cy="12" r="2" fill="currentColor" stroke="none" /><circle cx="10" cy="12" r="2" fill="currentColor" stroke="none" /><circle cx="17" cy="12" r="2" fill="currentColor" stroke="none" /></>,
    "ticking": <path d="M3 12h18M5 9v6M9.5 9v6M14 9v6M18.5 9v6" />,
  },
  "round.ends.by": {
    "budget": <path d="M4 8h16v8H4zM8 8v8M12 8v8" />,
    "clock": <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2" />,
    "stock": <path d="M5 4v16h14V4M8 16h8M8 12h8M8 8h8" />,
  },
  "moves.gesture": {
    "tap": <><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" /><path d="M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z" /></>,
    "long-press": <><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" /><path d="M12 4a8 8 0 1 1-8 8" /></>,
    "draw": <path d="M3 17c3-6 5 2 8-4s5 3 10-6" />,
    "drag": <><circle cx="6" cy="18" r="2.6" fill="currentColor" stroke="none" /><path d="M8 16l10-10M12 6h6v6" /></>,
    "swipe": <path d="M4 12h14M14 7l5 5-5 5M4 8h4M4 16h4" />,
    "slice": <path d="M4 20L20 4M6 10h4M14 14h4" />,
    "turn": <path d="M19 12a7 7 0 1 1-3-5.7M19 4v4h-4" />,
    "hold": <><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" /><path d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z" /></>,
  },
  "fields": {
    "place": <><path d="M4 4h16v16H4z" /><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" /></>,
    "places": <><path d="M4 4h16v16H4z" /><circle cx="8.5" cy="8.5" r="2" fill="currentColor" stroke="none" /><circle cx="15.5" cy="15.5" r="2" fill="currentColor" stroke="none" /><circle cx="15.5" cy="8.5" r="2" fill="currentColor" stroke="none" /></>,
    "direction": <path d="M12 20V4M6 10l6-6 6 6" />,
    "number": <path d="M9 4L7 20M17 4l-2 16M4 9h16M3 15h16" />,
    "flag": <path d="M5 21V4M5 4h12l-3 4 3 4H5" />,
    "points": <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 12h6M12 9v6" />,
  },
  "events.changes": {
    "arrive": <path d="M12 3v9M8 8l4 4 4-4M6 14h12v6H6z" />,
    "leave": <path d="M12 21v-9M8 16l4-4 4 4M6 4h12v6H6z" />,
    "travel": <path d="M4 12h12M12 8l4 4-4 4M18 8h3v8h-3z" />,
    "change": <path d="M5 5h6v6H5zM13 13h6v6h-6zM14 6h4v4M10 18H6v-4" />,
  },
  "events.marks": {
    "step": <path d="M3 18h5v-5h5V8h5V4" />,
    "mistake": <><path d="M12 3l9 16H3zM12 10v4" /><circle cx="12" cy="17" r="1.2" fill="currentColor" stroke="none" /></>,
  },
  "motion.ease": {
    "linear": <path d="M4 20L20 4" />,
    "in": <path d="M4 20c9 0 16-6 16-16" />,
    "out": <path d="M4 20C4 11 11 4 20 4" />,
    "in-out": <path d="M4 20c9 0 7-16 16-16" />,
  },
  "motion.as": {
    "shrink": <path d="M4 4l5 5M9 5v4H5M20 20l-5-5M15 19v-4h4M10 10h4v4h-4z" />,
    "fade": <path d="M9 4a8 8 0 1 0 0 16zM13 5v14M17 7.5v9M20.5 11v2" />,
  },
  "ladder.measure": {
    "best-round": <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4" />,
    "average": <path d="M4 20V10M9 20V5M14 20v-8M19 20V8M3 13h18" />,
    "wins": <path d="M5 12.5l4.5 4.5L19 7.5" />,
    "rounds": <path d="M19 12a7 7 0 1 1-2.2-5.1M19 4v4h-4" />,
  },
  "deal.draws.gives": {
    "kind": <><path d="M5 5h6v6H5zM13 13h6v6h-6zM17 4l3 3-3 3-3-3z" /><circle cx="8" cy="17" r="3" fill="currentColor" stroke="none" /></>,
    "piece": <><path d="M6 6h12v12H6z" /><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" /></>,
    "place": <><path d="M4 4h16v16H4zM12 4v16M4 12h16" /><circle cx="16" cy="16" r="2.4" fill="currentColor" stroke="none" /></>,
    "map": <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" />,
    "number": <path d="M9 4L7 20M17 4l-2 16M4 9h16M3 15h16" />,
  },
  "deal.draws.by": {
    "even": <path d="M4 20V10M9 20V10M14 20V10M19 20V10M2 20h20" />,
    "weighted": <path d="M4 20v-4M9 20V6M14 20v-8M19 20v-12M2 20h20" />,
    "bag": <><path d="M6 9h12l-1.5 11h-9zM9 9V6a3 3 0 0 1 6 0v3" /><circle cx="10.5" cy="14" r="1.3" fill="currentColor" stroke="none" /><circle cx="13.5" cy="16" r="1.3" fill="currentColor" stroke="none" /></>,
    "pick": <><path d="M6 3v10M3 6l3-3 3 3M10 9h10v10H10z" /><circle cx="15" cy="14" r="1.8" fill="currentColor" stroke="none" /></>,
  },
  "deal.draws.when": {
    "start": <path d="M6 4v16M6 5h11l-3 4 3 4H6" />,
    "refill": <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />,
    "task": <path d="M5 12l4 4 10-10M4 4h7M4 20h16" />,
    "tick": <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v3M12 18v3M3 12h3M18 12h3" />,
    "every": <path d="M4 12h16M4 8v8M10 8v8M16 8v8M20 8v8" />,
  },
  "payouts.growth": {
    "flat": <path d="M3 15h18M3 20h18" />,
    "linear": <path d="M3 20L21 4M3 20h18" />,
    "superlinear": <path d="M3 20C12 19 17 13 21 3M3 20h18" />,
    "stepped": <path d="M3 20h4v-5h5v-5h5V4h4M3 20h18" />,
  },
  "multipliers.by": {
    "percent": <><path d="M19 5L5 19" /><circle cx="7" cy="7" r="2.2" fill="currentColor" stroke="none" /><circle cx="17" cy="17" r="2.2" fill="currentColor" stroke="none" /></>,
    "table.streak": <path d="M4 20v-4M9 20v-7M14 20v-10M19 20V4M2 20h20" />,
    "table.step": <path d="M3 20h6v-6h6V8h6" />,
    "table.field": <><path d="M4 6h16M4 12h10M4 18h6" /><circle cx="19" cy="15" r="2.2" fill="currentColor" stroke="none" /></>,
  },
  "streak.counts": {
    "moves": <><path d="M4 12h16" /><circle cx="6" cy="12" r="2" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" /><circle cx="18" cy="12" r="2" fill="currentColor" stroke="none" /></>,
    "events": <path d="M4 12h16M6 9v6M18 9v6" />,
  },
  "tasks.ends": {
    "done": <path d="M4 12l5 5L20 6" />,
    "given-up": <><path d="M6 21V4" /><path d="M6 5h12l-3 4 3 4H6" /></>,
    "out-of-time": <><circle cx="12" cy="13" r="7" /><path d="M12 9v4l3 2M10 3h4" /></>,
  },
  "tasks.graded": {
    "none": <><circle cx="12" cy="12" r="8" /><path d="M6.5 17.5l11-11" /></>,
    "par": <><path d="M4 20h16" /><path d="M8 20V6" /><path d="M8 6l8 3-8 3" /></>,
    "best": <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z" />,
  },
  "texts.form": {
    "line": <path d="M4 12h16" />,
    "prose": <path d="M4 6h16M4 10h16M4 14h16M4 18h10" />,
  },
  "signals": {
    "in": <path d="M3 12h12M11 8l4 4-4 4M17 4v16" />,
    "out": <path d="M9 12h12M17 8l4 4-4 4M7 4v16" />,
  },
  "signals.type": {
    "number": <path d="M9 4L7 20M17 4l-2 16M4 9h16M3.5 15h16" />,
    "flag": <path d="M6 21V4h11l-2 4 2 4H6" />,
  },
  "signals.when": {
    "on-change": <path d="M3 16h6V8h6v8h6" />,
    "sampled": <><path d="M3 10c3-5 6 5 9 0s6 5 9 0" /><path d="M6 15v4M12 15v4M18 15v4" /></>,
    "at-end": <path d="M3 12h13M19 5v14M12 8l4 4-4 4" />,
  },
  "zones.player": {
    "watches": <><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" /><circle cx="12" cy="12" r="2.5" /></>,
    "takes": <path d="M12 15V4M8 8l4-4 4 4M5 14v5h14v-5" />,
  },
  "zones.each": {
    "round": <circle cx="12" cy="12" r="8" />,
    "seat": <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1-4 4-6 7-6s6 2 7 6" /></>,
    "side": <><circle cx="8.5" cy="9" r="3" /><circle cx="16" cy="9" r="3" /><path d="M2.5 19c.8-3 3-5 6-5s5.2 2 6 5M15 14c3 0 5.2 2 6 5" /></>,
  },
  "zones.seenBy": {
    "everyone": <><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" /><circle cx="12" cy="12" r="2.5" /></>,
    "seat": <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1-4 4-6 7-6s6 2 7 6" /></>,
    "side": <><circle cx="8.5" cy="9" r="3" /><circle cx="16" cy="9" r="3" /><path d="M2.5 19c.8-3 3-5 6-5s5.2 2 6 5M15 14c3 0 5.2 2 6 5" /></>,
    "nobody": <><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" /><path d="M4 4l16 16" /></>,
  },
  "relations.is": {
    "at-most": <path d="M17 5L7 10l10 5M7 19h10" />,
    "below": <path d="M17 6L7 12l10 6" />,
    "ascending": <path d="M4 19h5v-5h5V9h5V5" />,
    "fits": <><path d="M4 4h16v16H4z" /><path d="M9 9h6v6H9z" /></>,
  },
} as const satisfies Readonly<Record<string, Readonly<Record<string, ReactNode>>>>;
export type GlyphGroup = keyof typeof GLYPHS;

/**
 * Where in the document's shape each group is the choice: a list is `[]` and a table `{}`. A choice of `true` alone, a
 * mark an event may wear, is drawn by its own key.
 */
export const GLYPH_AT: Readonly<Record<string, GlyphGroup>> = {
  "board.shape": "board.shape",
  "board.touch": "board.touch",
  "round.tempo.kind": "round.tempo.kind",
  "round.ends[].by": "round.ends.by",
  "moves[].gesture": "moves.gesture",
  "moves[].fields{}": "fields",
  "events[].fields{}": "fields",
  "events[].changes[]": "events.changes",
  "events[].step": "events.marks",
  "events[].mistake": "events.marks",
  "deal.draws[].gives": "deal.draws.gives",
  "deal.draws[].by": "deal.draws.by",
  "deal.draws[].when": "deal.draws.when",
  "payouts[].growth": "payouts.growth",
  "multipliers[].by.index": "multipliers.by",
  "streak.counts": "streak.counts",
  "tasks[].ends[]": "tasks.ends",
  "tasks[].graded": "tasks.graded",
  "texts[].form": "texts.form",
  "ladder[].advance.measure": "ladder.measure",
  "signals.in[].type": "signals.type",
  "signals.in[].when": "signals.when",
  "signals.out[].type": "signals.type",
  "signals.out[].when": "signals.when",
  "zones[].player": "zones.player",
  "zones[].each": "zones.each",
  "zones[].seenBy": "zones.seenBy",
  "relations[].is": "relations.is",
};

/** The fixed choices a chapter says in words, and why each has no glyph. */
export const WORDS_AT: Readonly<Record<string, string>> = {
  "settings[].type": "a setting is custom: it is drawn from its type and unit as a form",
  "settings[].group": "a setting is custom: its group only says where it is found",
  "deal.checks[].needs": "one value, said in the check's own line",
  "relations[].b": "one value, the board, said in the relation's own line",
};

/** One glyph, at the size a control draws it. */
export function Glyph({ group, value, size = 16 }: { group: GlyphGroup; value: string; size?: number }) {
  const drawn = (GLYPHS[group] as Readonly<Record<string, ReactNode>>)[value];
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {drawn}
    </svg>
  );
}
