// A puzzle moved into a folder plays as the puzzle it moved from (ADR 0102, decision 10, ADR 0106). Cooling's
// example on the new engine was held move for move to the engine the game shipped until that engine went; this
// holds the folder the game now deals to the example: the same rounds from the same seeds, signals and all, so
// the example the guides teach from stays the puzzle that is played.
import { describe, expect, it } from "vitest";
import { hint, listMoves, play, read, signal, start, type AnyMove, type Composed, type Round } from "@openseas/puzzle";
import example from "@openseas/puzzle/examples/cooling";
import { loadProject } from "../src/node.js";

const folder = (await loadProject("cooling")).composed!;

/** The settings the example plays: the folder's own, so only the rules are compared. */
const settingsOf = (p: Composed) => Object.fromEntries(p.document.settings.map((s) => [s.id, s.default]));

describe("Cooling in its folder, beside the puzzle it moved from", () => {
  it("is valid", () => expect(folder).not.toBeNull());

  for (const shipHeat of [false, true]) {
    it(`plays the same rounds from the same seeds${shipHeat ? ", the ship's heat coming in as a signal" : ""}`, () => {
      const settings = { ...settingsOf(folder), shipHeat };
      for (let seed = 1; seed <= 10; seed++) {
        let a: Round<AnyMove> = start(folder, { seed, settings });
        let b: Round<AnyMove> = start(example as Composed, { seed, settings });
        for (let m = 0; m < 60 && !read(a).ended; m++) {
          if (shipHeat && m % 7 === 3) {
            a = signal(a, { signal: "level", value: (m % 9) + 1 }, { at: a.state.time });
            b = signal(b, { signal: "level", value: (m % 9) + 1 }, { at: b.state.time });
          }
          const move = m % 5 === 4 ? listMoves(a)[m % listMoves(a).length] : (hint(a) ?? listMoves(a)[0]);
          if (!move) break;
          a = play(a, move);
          b = play(b, move);
          // The folder judges its rounds, and lays the heat as terrain for the board to draw (ADR 0107), which the
          // example never did: everything else is the same.
          expect({ ...read(a), tier: null, ground: null }, `seed ${seed}, move ${m + 1}`).toEqual({ ...read(b), ground: null });
        }
      }
    });
  }
});
