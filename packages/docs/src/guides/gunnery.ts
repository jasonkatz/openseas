import { GAME_PROJECTS } from "@openseas/projects";
import { content } from "../content.js";
import type { Guide } from "./types.js";

/**
 * Gunnery is a project the game deals (ADR 0111): its rules and numbers are its folder's document, and content
 * derives the round, the par and the thresholds from it.
 */
const p = content.puzzles.gunnery;
const doc = GAME_PROJECTS.gunnery.composed.document;
const setting = <T,>(id: string): T => doc.settings.find((s) => s.id === id)!.default as T;
const tickMs = doc.round.tempo.kind === "ticking" ? doc.round.tempo.tickMs : 200;
const decks = setting<string[][][]>("decks");
const width = decks[0]![0]!.length;
const height = decks[0]!.length;
const turrets = decks[0]!.flat().filter((t) => t === "turret").length;
const secs = (ticks: number): string => String(Math.round((ticks * tickMs) / 100) / 10);
const [cells, sabots, slugs, coolants] = setting<number[]>("bag") as [number, number, number, number];
const perBag = cells + sabots + slugs + coolants;
const loadsPerBag = Math.min(cells, sabots, slugs);
const words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number): string => words[n] ?? String(n);
const nth = (n: number): string => ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"][n] ?? `${n}th`;
const stepPoints = setting<number>("stepPoints");
const loadPoints = setting<number>("loadPoints");
const broadsidePoints = setting<number>("broadsidePoints");
const fireAfter = setting<number>("fireAfter");
const maxOnDeck = setting<number>("maxOnDeck");
const dropEvery = setting<number>("dropEvery");
const dropEveryLeast = setting<number>("dropEveryLeast");
const roundSeconds = setting<number>("roundSeconds");
const streak = setting<number[]>("streakPercent");
/** What a full load pays with n full loads before it in a row. */
const loadAt = (n: number): number => Math.floor((loadPoints * streak[Math.min(n, streak.length - 1)]!) / 100);
const fullLoad = loadAt(streak.length - 1);
const fullAt = streak.length;
/** What a jam at full streak takes from the loads that follow, while the streak climbs back. */
const jamCost = streak.slice(0, -1).reduce((n, _, i) => n + fullLoad - loadAt(i), 0);
const perLoadFromBroadside = Math.round(broadsidePoints / turrets);
/** How long before the end the feeder has dropped half of the round's pieces: its own rhythm, counted. */
const secondHalfSeconds = ((): number => {
  const maxTick = Math.floor((roundSeconds * 1000) / tickMs);
  const span = dropEvery - dropEveryLeast;
  const at: number[] = [];
  let last = 2 - dropEvery;
  for (let tick = 1; tick <= maxTick; tick++) {
    const every = span <= 0 ? dropEvery : Math.max(dropEveryLeast, dropEvery - Math.floor(((span + 1) * tick * tickMs) / (roundSeconds * 1000)));
    if (tick - last >= every) {
      at.push(tick);
      last = tick;
    }
  }
  const half = at[Math.floor(at.length / 2)]!;
  return Math.round(((maxTick - half) * tickMs) / 5000) * 5;
})();

export const gunnery: Guide = {
  id: "gunnery",
  tagline: "Lay arrows on the deck to roll cell, sabot and slug into each turret, in that order.",
  hero: {
    kind: "still",
    name: "board",
    alt: "The Gunnery deck mid-round: dark walls round the edge, the feeder at the top, a box with a bar through it for each crate, three bars for each hatch, and a turret ring in each side rail. Amber chevrons lie on a few tiles, and pieces roll between them.",
    caption: "The gun deck mid-round. Each turret shows its load: an empty ring, one pip, two pips, then a filled disc when it is full.",
  },
  theme: {
    setting:
      "You are the gunner on the ammunition deck. A **feeder** drops cells, sabots, slugs and coolant onto the deck and they roll until something turns them. You do not carry anything. You lay arrows on the deck and the rounds find the turrets.",
    purpose:
      "The points you make here load the ship's turrets, turn after turn. In a space battle the captain can only fire turrets that are loaded, so a ship with a good gunner hits back and a ship without one cannot.",
  },
  facts: [
    { label: "Deck", value: `${width} wide, ${height} tall, ${turrets} turrets` },
    { label: "Round", value: `${p.roundSeconds} seconds` },
    { label: "Rated against", value: "The puzzle" },
    { label: "A solid round", value: `${p.parScore} points` },
  ],
  rules: [
    `Pieces drop from the feeder one at a time and roll one tile every ${secs(1)} seconds. A wall or a crate turns them. Left alone, each one rolls out a **hatch** and is gone.`,
    "An **arrow** turns every piece that rolls onto it. Lay as many as you like, one to a tile.",
    "A turret takes a **cell**, then a **sabot**, then a **slug**. Its pips count what it holds: none wants a cell, one a sabot, two a slug. When it is full it fires and comes back empty.",
    "A wrong piece **jams** the turret, which shows a cross, and its load is lost. A jammed turret turns everything away except **coolant**, which flushes it clear.",
    `The round is ${p.roundSeconds} seconds on one of ${decks.length} decks, a different one each round. The board does not show the pieces to come yet.`,
  ],
  rulesMedia: {
    kind: "clip",
    name: "first-load",
    alt: "One arrow is laid on the stream, pointing left at a turret. A cell, a sabot and a slug roll down, turn at the arrow and go into the turret one after another, and it fires.",
    caption: "One arrow level with a turret. Cell, sabot, slug: the turret fills and fires.",
  },
  controls: [
    { action: "Lay an arrow", touch: "Drag from a deck tile onto the neighbour it should point at, or tap the tile and then the neighbour", desktop: "Drag, or click the tile and then the neighbour" },
    { action: "Turn an arrow", touch: "Lay another on the same tile, pointing the new way", desktop: "Lay another on the same tile" },
    { action: "Lift an arrow", touch: "Tap the tile twice", desktop: "Click the tile twice" },
    { action: "Keyboard", touch: "", desktop: "Arrow keys move the cursor. Space picks the tile, then an arrow key points it that way. Space twice on a tile lifts its arrow" },
  ],
  scoring: [
    `A cell or a sabot going in scores ${stepPoints}. The slug that fills a turret scores ${loadPoints}.`,
    `Full loads in a row without a jam build the **streak**: the ${nth(2)} load pays ${loadAt(1)}, the ${nth(3)} ${loadAt(2)}, and the ${nth(fullAt)} and every one after pays ${fullLoad}. A jam puts it back to nothing.`,
    `Once every turret has fired since the last one, that is a **broadside**: ${broadsidePoints} more.`,
  ],
  stages: [
    {
      level: "beginner",
      goal: "Fill one turret, again and again, without ever jamming it.",
      tips: [
        {
          title: "One arrow is a gate",
          body: "Follow the stream down from the feeder until it passes level with a turret, and lay one arrow there pointing at it. That arrow is a gate. Down, it sends the next piece in. Lifted, the piece rolls on and out a hatch. Some decks need a second arrow to get round a crate.",
        },
        {
          title: "Lift it for the wrong piece",
          body: "Count the turret's pips, then look at the piece coming. If it is not the one the turret wants, lift the arrow and let the piece go. A piece out the hatch costs nothing.",
          media: {
            kind: "clip",
            name: "gate",
            alt: "Mid-round, a gunner steering every piece. Where a piece comes that the turret ahead does not want, the arrow in front of that turret is lifted, the piece rolls on and out a hatch, and the arrow is laid again for the piece the turret wants.",
            caption: "The wrong piece: lift the arrow, let it roll out, and lay the arrow again for the right one.",
          },
        },
        {
          title: "Coolant can go anywhere",
          body: "Coolant in a clear turret splashes and does nothing. You do not need to lift the gate for it. You only need it when a turret is jammed, and then it is the one piece that gets in.",
        },
      ],
      drill: `Play a round on one turret with no jams at all. Say what the turret wants out loud before each piece arrives. You are there when a round ends above ${p.thresholds[0]!.score} points with no jams.`,
    },
    {
      level: "intermediate",
      goal: "Guard the streak, and open a second turret for the pieces the first cannot take.",
      tips: [
        {
          title: "A jam costs far more than a load",
          body: `At full streak every load pays ${fullLoad}. Jam once and the next loads pay ${loadAt(0)}, ${loadAt(1)}, ${loadAt(2)} while it climbs back: ${jamCost} points gone, plus the load in the turret, plus a turret shut until coolant comes. When in doubt, lift the arrow.`,
        },
        {
          title: "One turret wastes most of the stream",
          body: `The feeder deals from a shuffled bag of ${perBag}: ${word(cells)} cells, ${word(sabots)} sabots, ${word(slugs)} slugs and ${word(coolants)} coolant. That is ${word(loadsPerBag)} full loads a bag, but in a random order. A turret with a cell in it can use only a sabot. A second turret takes the cell that comes instead.`,
        },
        {
          title: "One tile, two turrets",
          body: "Turrets sit in pairs, facing each other across the deck. On many decks the stream crosses the line between a pair, and that one tile is a switch: point it left, point it right, or lift it. You only ever move your hand to one place.",
          media: {
            kind: "clip",
            name: "switch",
            alt: "One tile on the stream is turned one way to send a piece into a turret on one side, then turned the other way to send the next piece into a turret on the other side.",
            caption: "One tile, turned twice: each piece goes to the turret that wants it.",
          },
        },
        {
          title: "Turn the switch early",
          body: "Decide where a piece goes while it is still on the stream above the switch. Then turn the switch as soon as the piece before it has rolled off the tile. An arrow only acts when a piece is on it, so early is safe and calm.",
        },
      ],
      drill: `Work one pair of turrets from a single tile, and call each piece before it reaches the switch. You are there when the streak fills and stays full, and a round passes ${p.parScore}.`,
    },
    {
      level: "advanced",
      goal: `Run all ${word(turrets)} turrets and fire them in turn for broadsides.`,
      tips: [
        {
          title: "Feed the turrets that have not fired",
          body: `A broadside pays ${broadsidePoints} for ${word(turrets)} loads, about ${perLoadFromBroadside} extra a load, but only if the loads are spread. When two turrets want the same piece, give it to the one that has not fired since the last broadside. Loading the handy turret twice counts for nothing new.`,
          media: {
            kind: "clip",
            name: "broadside",
            alt: "A gunner steering every piece to the turret that wants it, a turret that has not fired first. The last turret to fire fills and fires, and the ship fires a broadside.",
            caption: "Every turret fed in turn. The last one fires, and the ship fires a broadside.",
          },
        },
        {
          title: "Keep the turrets out of step",
          body: "A piece has a home only if some turret is waiting for that kind. With one turret wanting a cell, one a sabot and one a slug, whatever drops next can be loaded. When all of them want the same thing, most of the stream rolls out. Choose where a piece goes with the next two in mind.",
        },
        {
          title: "Build the far routes first",
          body: "The far pair of turrets takes longer to reach and may need a turn or two round the crates. Work that route out in the opening seconds, while pieces come slowly. A piece sent the long way is on deck longer, and that is time to set up for the next one.",
        },
      ],
      drill: `Play rounds where no turret is loaded twice while another has not fired. You are there when a round has three broadsides or more and passes ${p.thresholds[1]!.score}.`,
    },
    {
      level: "expert",
      goal: "Waste nothing: hold the piece that has no home yet, and be at full streak when the feeder speeds up.",
      tips: [
        {
          title: "Hold a piece in a pen",
          body: "Two arrows facing each other on a side lane make a pen. A piece sent in rolls back and forth between them. When a slug comes before its sabot, pen the slug, send the sabot in, then lift the pen's near arrow. The slug rolls out and fills the turret.",
        },
        {
          title: "Hold one or two, never a crowd",
          body: `The feeder stops while ${word(maxOnDeck)} pieces are on deck, and it cannot drop onto a piece standing under it. Two pieces that meet head on both turn back. Keep the pen off the stream, and empty it before you fill it again.`,
        },
        {
          title: "The round is won at the end",
          body: `The feeder starts at a piece every ${secs(dropEvery)} seconds and ends at one every ${secs(dropEveryLeast)}. The last ${secondHalfSeconds} seconds bring half of the round's pieces. Have every route laid and the streak at ${fullLoad} a load before then. A jam late on costs the most it can.`,
        },
        {
          title: "A full turret is shut",
          body: `A turret fires ${secs(fireAfter)} seconds after it fills, and until then it turns pieces away like a wall. The feeder never drops pieces that close together, but a pen can. Do not let a held piece out right behind the slug that fills its turret.`,
        },
      ],
      drill: `Play rounds where every slug or sabot that comes too early goes into a pen, not out a hatch. You are there when a round passes ${p.thresholds[2]!.score}.`,
    },
  ],
  mistakes: [
    `**Sending a piece in to see what happens.** A jam at full streak costs ${jamCost} points. A piece out the hatch costs none.`,
    "**Feeding the nearest turret all round.** It has already fired. The broadside needs the other ones.",
    "**Leaving the gate down and looking away.** Every piece takes the arrow, right or wrong. Watch what comes.",
    "**Waiting on coolant with a jammed turret in your main route.** Turn the stream to another turret until the coolant comes.",
    "**Filling the deck with held pieces.** The feeder stops, and the fast end of the round is where the points are.",
  ],
};
