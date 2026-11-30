import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CUE_NAMES, LIMITS, NOTES, cueLength } from "@openseas/boards/cues";
import { SKIN_CUE_PROBES, STARTER_CUES, cueArgsOf, skinCue, skinCueProblems, starterCue } from "@openseas/boards/skin-cues";
import { HOST_MOMENTS, ProjectSkinSchema, type CueData } from "@openseas/protocol";
import { FINDS, OPEN_WHEN_INVALID, WIDENS, WORKSPACE_MODES, WORKSPACE_RAIL } from "../src/workspace/modes.js";
import { voicedMoments, withCue, withEventCues, withPiece } from "../src/workspace/skinEdit.js";
import { cuesFor } from "../src/workspace/useSkinCues.js";

/**
 * A project's skin as the workspace's Sprites and Sounds modes read, change and play it (ADR 0136): the
 * theme's cues a skin starts from, the edits the panels write to the skin file, and every merged skin's own
 * cues, held to the brand book's sound (docs/BRAND.md section 8) as the game's are in sound.test.ts.
 */

const PUZZLES = join(fileURLToPath(import.meta.url), "../../../../puzzles");
const FOLDERS = readdirSync(PUZZLES).filter((n) => statSync(join(PUZZLES, n)).isDirectory() && n !== "node_modules");
const tone: CueData = { level: 1, cutoff: 1800, voices: [{ kind: "tone", note: 10, wave: "sine", at: 0, attack: 0.01, release: 0.1, level: 0.8 }] };

describe("the theme's starting cues, as a skin copies them", () => {
  it("offers every cue of the theme's but the beat, which is the host's own", () => {
    expect([...STARTER_CUES].sort()).toEqual(CUE_NAMES.filter((n) => n !== "beat").sort());
  });

  it.each(STARTER_CUES)("%s keeps the brand book's rules whatever an event says of itself", (name) => {
    const data = starterCue(name);
    expect(skinCueProblems(data)).toEqual([]);
    for (const args of SKIN_CUE_PROBES) {
      const cue = skinCue(data, args);
      expect(cue.voices.length).toBeGreaterThan(0);
      expect(cueLength(cue)).toBeLessThanOrEqual(LIMITS.cue + 1e-9);
      for (const v of cue.voices) if (v.kind === "tone") expect(v.note).toBeLessThan(NOTES.length);
    }
  });

  it("keeps a rule a skin's cue can also hear, under the skin's name for it, and settles any other", () => {
    // A cascade's clear climbs by its step, as it climbed by the board's chain.
    expect(starterCue("clear").shift?.param).toBe("step");
    const high = skinCue(starterCue("clear"), [4, 3]).voices.find((v) => v.kind === "tone")!;
    const low = skinCue(starterCue("clear"), [1, 3]).voices.find((v) => v.kind === "tone")!;
    expect(high.kind === "tone" && low.kind === "tone" && high.note > low.note).toBe(true);
    // A flag no event can pass is settled as the cue first sounded.
    for (const v of starterCue("tick").voices) expect(v.when).toBeUndefined();
  });

  it("says of an event its step of the cascade and the places it touched", () => {
    expect(cueArgsOf({ step: 3, changes: [{}, {}] as never })).toEqual([3, 2]);
    expect(cueArgsOf({ changes: [] })).toEqual([0, 0]);
  });
});

describe("what the Sprites and Sounds panels write to a skin file", () => {
  const file = `${JSON.stringify({ theme: "space", pieces: { a: { tint: "sand", layers: [{ kind: "disc", x: 12, y: 12, r: 8 }], count: { layer: { kind: "disc", x: 12, y: 4, r: 1.5 }, step: 4 } } }, motion: { lengths: { hop: 90 } } }, null, 2)}\n`;

  it("redraws a piece and keeps what it does not know", () => {
    const next = JSON.parse(withPiece(file, "a", { tint: "teal", layers: [{ kind: "rect", x: 4, y: 4, w: 16, h: 16, r: 3 }] }));
    expect(next.pieces.a).toEqual({ tint: "teal", layers: [{ kind: "rect", x: 4, y: 4, w: 16, h: 16, r: 3 }], count: { layer: { kind: "disc", x: 12, y: 4, r: 1.5 }, step: 4 } });
    expect(next.motion).toEqual({ lengths: { hop: 90 } });
    expect(JSON.parse(withPiece(file, "b", { layers: [{ kind: "disc", x: 12, y: 12, r: 8 }] })).pieces.b).toEqual({ layers: [{ kind: "disc", x: 12, y: 12, r: 8 }] });
  });

  it("voices a cue, names it for an event, and takes it from every event when it goes", () => {
    let text = withCue(file, "pop", tone);
    text = withEventCues(text, "clear", ["pop"]);
    text = withEventCues(text, "start", ["pop"]);
    const skin = ProjectSkinSchema.parse(JSON.parse(text));
    expect(skin.cues).toEqual({ pop: tone });
    expect(skin.events).toEqual({ clear: { cues: ["pop"] }, start: { cues: ["pop"] } });
    expect(cuesFor(skin, "clear")).toEqual([tone]);
    expect(cuesFor(skin, "rise")).toEqual([]);
    const gone = ProjectSkinSchema.parse(JSON.parse(withCue(text, "pop", null)));
    expect(gone.cues).toEqual({});
    expect(gone.events).toEqual({ clear: { cues: [] }, start: { cues: [] } });
    expect(JSON.parse(withCue(text, "pop", null)).motion).toEqual({ lengths: { hop: 90 } });
  });

  it("does not play a cue that breaks a rule of the brand book's sound", () => {
    const harsh: CueData = { ...tone, cutoff: 9000 };
    expect(skinCueProblems(harsh).map((p) => p.key)).toEqual(["studio.check.bright"]);
    expect(cuesFor({ theme: "space", pieces: {}, cues: { pop: harsh }, events: { clear: { cues: ["pop"] } } }, "clear")).toEqual([]);
  });

  it("offers the puzzle's events and the host's moments to voice", () => {
    expect(voicedMoments({ events: [{ id: "swap" }, { id: "clear" }] } as never)).toEqual(["swap", "clear", ...HOST_MOMENTS]);
  });
});

describe.each(FOLDERS)("the skin of %s", (id) => {
  const skin = ProjectSkinSchema.parse(JSON.parse(readFileSync(join(PUZZLES, id, "skin.json"), "utf8")));
  const doc = JSON.parse(readFileSync(join(PUZZLES, id, "puzzle.json"), "utf8")) as { events: { id: string }[] };

  it("holds only cues that keep the brand book's rules", () => {
    for (const [name, data] of Object.entries(skin.cues ?? {})) expect(skinCueProblems(data), name).toEqual([]);
  });

  it("names, for each event it voices, an event of the puzzle's and cues it holds", () => {
    const known = new Set([...doc.events.map((e) => e.id), ...HOST_MOMENTS]);
    for (const [event, plays] of Object.entries(skin.events ?? {})) {
      expect(known.has(event), event).toBe(true);
      for (const cue of plays.cues) expect(skin.cues?.[cue], `${event} plays ${cue}`).toBeDefined();
    }
  });
});

describe("the modes of a project's page (ADR 0102, ADR 0136)", () => {
  it("has every mode on the rail once, Sprites and Sounds beside Text as on the older page", () => {
    const rail = WORKSPACE_RAIL.filter((m) => m !== null);
    expect([...rail].sort()).toEqual([...WORKSPACE_MODES].sort());
    expect(rail.slice(rail.indexOf("sprites"), rail.indexOf("sprites") + 3)).toEqual(["sprites", "sounds", "text"]);
    // Rating is a mode of its own after Scoring, as on the older page (ADR 0139).
    expect(rail[rail.indexOf("scoring") + 1]).toBe("rating");
  });

  it("opens every mode wide but Play and Ready and the two that hold code, and none for a project that cannot be played (ADR 0138)", () => {
    expect([...WIDENS]).toEqual(["setup", "tuning", "scoring", "rating", "sprites", "sounds", "text"]);
    for (const m of WIDENS) expect(OPEN_WHEN_INVALID).not.toContain(m);
    for (const m of FINDS) expect(WIDENS).toContain(m);
  });
});
