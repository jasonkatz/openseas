import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ProjectSkinSchema, type ProjectSkin } from "@openseas/protocol";
import { MOTION_MOST, changeMotion, lengthProblem, lengthsAsked, withChangeMotion, withLength } from "../src/workspace/skinEdit.js";

/** A skin's motion changed in Skin (ADR 0161): how a board change plays, and the lengths a board file names. */

const at = (id: string, file: string): string => readFileSync(join(fileURLToPath(import.meta.url), `../../../../puzzles/${id}/${file}`), "utf8");
const cooling = at("cooling", "skin.json");
const swap = at("swap", "skin.json");
const skin = (text: string): ProjectSkin => ProjectSkinSchema.parse(JSON.parse(text));

describe("a skin's motion, edited", () => {
  it("says how a board change plays, and leaves it to the theme again", () => {
    expect(changeMotion(skin(swap), "leave")).toBeUndefined();
    const own = withChangeMotion(swap, "leave", { ms: 90, ease: "in", as: "fade" });
    expect(skin(own).motion).toEqual({ changes: { leave: { ms: 90, ease: "in", as: "fade" } } });
    expect(changeMotion(skin(own), "leave")).toEqual({ ms: 90, ease: "in", as: "fade" });
    // Left to the theme, a skin that says nothing else of motion has no motion at all, as it was merged.
    expect(JSON.parse(withChangeMotion(own, "leave", null))).toEqual(JSON.parse(swap));
  });

  it("keeps what else the skin holds, and what else its motion says", () => {
    const next = skin(withChangeMotion(cooling, "travel", { ms: 200 }));
    expect(next.motion).toEqual({ lengths: skin(cooling).motion!.lengths, changes: { travel: { ms: 200 } } });
    expect(next.pieces).toEqual(skin(cooling).pieces);
    expect(next.cues).toEqual(skin(cooling).cues);
    expect(skin(withChangeMotion(JSON.stringify(next), "travel", null)).motion).toEqual(skin(cooling).motion);
  });

  it("only a leave says what it leaves by, and a length is a whole number the shape holds", () => {
    expect(skin(withChangeMotion(swap, "travel", { ms: 100.4, as: "fade" })).motion!.changes!.travel).toEqual({ ms: 100 });
    expect(skin(withChangeMotion(swap, "arrive", { ms: -5 })).motion!.changes!.arrive).toEqual({ ms: 0 });
    expect(skin(withChangeMotion(swap, "arrive", { ms: 99999 })).motion!.changes!.arrive!.ms).toBe(MOTION_MOST);
  });

  it("names a length, times it, and removes it", () => {
    const named = withLength(swap, "burst", 240);
    expect(skin(named).motion).toEqual({ lengths: { burst: 240 } });
    expect(skin(withLength(named, "burst", 300)).motion!.lengths).toEqual({ burst: 300 });
    expect(JSON.parse(withLength(named, "burst", null))).toEqual(JSON.parse(swap));
    expect(skin(withLength(cooling, "heat", null)).motion!.lengths).toEqual({ slow: 520, rise: 105 });
    // A name that is none is not written.
    expect(JSON.parse(withLength(swap, "Not A Name", 100))).toEqual(JSON.parse(swap));
  });

  it("refuses a name that is none, or taken", () => {
    expect(lengthProblem([], "")).toBe("empty");
    expect(lengthProblem([], "two-words")).toBe("shape");
    expect(lengthProblem([], "Heat")).toBe("shape");
    expect(lengthProblem(["heat"], "heat")).toBe("taken");
    expect(lengthProblem(["heat"], "slowRise")).toBeNull();
  });

  it("reads the lengths a board file asks for, each once, and they are the ones Cooling's skin names", () => {
    expect(lengthsAsked(at("cooling", "board.ts")).sort()).toEqual(Object.keys(skin(cooling).motion!.lengths!).sort());
    expect(lengthsAsked('ctx.length("a"); ctx.length( \'b\' ); ctx.length("a"); list.length; s.length(3)')).toEqual(["a", "b"]);
    expect(lengthsAsked(undefined)).toEqual([]);
  });

  it("every project's skin names each length its board file asks for, and no other", () => {
    const root = join(fileURLToPath(import.meta.url), "../../../../puzzles");
    for (const id of readdirSync(root).filter((n) => existsSync(join(root, n, "board.ts")))) {
      expect(lengthsAsked(at(id, "board.ts")).sort(), id).toEqual(Object.keys(skin(at(id, "skin.json")).motion?.lengths ?? {}).sort());
    }
  });
});
