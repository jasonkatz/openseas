import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { documentProblem, shapeProblems, type Document } from "@openseas/puzzle";
import { givers, taskProblem, withControl, withTaskEnd, withTaskGraded, withTaskRead, byOf, byProblem, indexable, momentAdded, momentRemoved, sizable, sizes, streakAdded, streakReadBy, streakRemoved, withGrace, withMoment, withScaleRead, withScaledBy, FIRST_TICK_MS, added, broughtBy, countable, declared, eventsIn, fieldReadBy, namesEvent, paying, withCheck, withCounts, withCovered, withDraw, withEventRenamed, withEventSwitched, withGauge, withMultiplierOn, withPaidOn, withScaled, withStreakOf, withTask, nameProblem, restored, wholeFrom, wholeSettings, withChange, withDescription, withEnding, withEndingSetting, withField, withGesture, withGrid, withLogLimit, withMark, withShape, withStates, withTeaching, withTempo, withTick, withVerb } from "../src/workspace/docEdit.js";

/** What a chapter changes of a document in its place (ADR 0157): each edit keeps the document's shape, and changes only what it names. */

const PUZZLES = join(fileURLToPath(import.meta.url), "../../../../puzzles");
const FOLDERS = readdirSync(PUZZLES).filter((n) => statSync(join(PUZZLES, n)).isDirectory() && n !== "node_modules");
const read = (id: string): Document => JSON.parse(readFileSync(join(PUZZLES, id, "puzzle.json"), "utf8")) as Document;
const swap = read("swap");
const gunnery = read("gunnery");
const navigation = read("navigation");

/** The keys of a document an edit touched. */
const touched = (was: Document, now: Document): string[] => (Object.keys(was) as (keyof Document)[]).filter((k) => JSON.stringify(was[k]) !== JSON.stringify(now[k]));

describe("an edit to what a document fixes by itself", () => {
  it("sets the tempo ticking with a first tick, and still with none", () => {
    const ticking = withTempo(swap, "ticking");
    expect(ticking.round.tempo).toEqual({ kind: "ticking", tickMs: FIRST_TICK_MS });
    expect(withTempo(ticking, "still").round.tempo).toEqual({ kind: "still" });
    expect(withTempo(swap, "still")).toBe(swap);
    expect(withTick(gunnery, 150).round.tempo).toEqual({ kind: "ticking", tickMs: 150 });
    expect(withTick(swap, 150)).toBe(swap);
  });

  it("changes what an ending counts, the log cap, the verb and a move's gesture, and nothing else", () => {
    const end = swap.round.ends[0]!;
    const other = end.by === "budget" ? "clock" : "budget";
    expect(withEnding(swap, end.id, other).round.ends[0]).toEqual({ ...end, by: other });
    expect(withEnding(swap, "no-such", other)).toBe(swap);
    expect(withLogLimit(swap, 12).round.logLimit).toBe(12);
    expect(touched(swap, withLogLimit(swap, 12))).toEqual(["round"]);
    const second = gunnery.moves.find((m) => m.id !== gunnery.verb)!;
    expect(withVerb(gunnery, second.id).verb).toBe(second.id);
    expect(withVerb(gunnery, "no-such")).toBe(gunnery);
    expect(withGesture(swap, swap.moves[0]!.id, "hold").moves[0]!.gesture).toBe("hold");
    expect(touched(swap, withGesture(swap, swap.moves[0]!.id, "hold"))).toEqual(["moves"]);
  });

  it("turns preview and hint on and off, each alone", () => {
    expect(withTeaching(swap, { preview: true }).teaching).toEqual({ preview: true, hint: swap.teaching.hint });
    expect(withTeaching(swap, { hint: swap.teaching.hint })).toBe(swap);
  });

  it("changes a grid to rings and back on the same two numbers, and a grid's touch and rim", () => {
    if (swap.board.shape !== "grid") throw new Error("Swap is a grid");
    const rings = withShape(swap, "rings");
    expect(rings.board).toEqual({ shape: "rings", rings: swap.board.height, sectors: swap.board.width });
    expect(withShape(rings, "grid").board).toEqual({ shape: "grid", width: swap.board.width, height: swap.board.height, touch: 4, rim: false });
    expect(withGrid(swap, { touch: 8 }).board).toMatchObject({ touch: 8, rim: swap.board.rim });
    expect(withGrid(swap, { rim: !swap.board.rim }).board).toMatchObject({ rim: !swap.board.rim });
    expect(withGrid(navigation, { touch: 8 })).toBe(navigation);
  });

  it("reads a whole number of one or more, and nothing else", () => {
    expect(wholeFrom(" 40 ")).toBe(40);
    for (const no of ["", "0", "-3", "1.5", "ten"]) expect(wholeFrom(no)).toBeNull();
  });
});

describe.each(FOLDERS)("%s edited in its place", (id) => {
  const doc = read(id);

  it("is still a puzzle document after every edit", () => {
    const edits: Document[] = [
      withTempo(doc, doc.round.tempo.kind === "still" ? "ticking" : "still"),
      withTick(doc, 77),
      ...doc.round.ends.map((e) => withEnding(doc, e.id, e.by === "budget" ? "clock" : "budget")),
      withLogLimit(doc, 9),
      ...doc.moves.flatMap((m) => [withVerb(doc, m.id), withGesture(doc, m.id, m.gesture === "tap" ? "hold" : "tap")]),
      withTeaching(doc, { preview: !doc.teaching.preview, hint: !doc.teaching.hint }),
      withShape(doc, doc.board.shape === "grid" ? "rings" : "grid"),
      withGrid(doc, { touch: 8, rim: true }),
    ];
    for (const next of edits) expect(shapeProblems(next)).toEqual([]);
  });
});

/** The lists a chapter adds to and removes from (ADR 0158): what a new declaration starts as, and the lists a declaration holds itself. */
describe("an edit to a list of a document", () => {
  const cooling = read("cooling");

  it.each(FOLDERS)("adds one of each kind to %s and it is still a puzzle document", (id) => {
    const doc = read(id);
    for (const kind of ["move", "event", "ending", "terrain", "piece"] as const) {
      const next = added(doc, kind, "brandNew");
      if (kind === "ending" && wholeSettings(doc).length === 0) {
        expect(next).toBeNull();
        continue;
      }
      expect(shapeProblems(next!)).toEqual([]);
      const at = declared(next!, kind, "brandNew")!;
      expect(at.index).toBeGreaterThanOrEqual(0);
      // Taken out and put back where it was, the document is as it was added to.
      const without = { ...next!, moves: next!.moves.filter((m) => m.id !== "brandNew"), events: next!.events.filter((e) => e.id !== "brandNew"), terrain: next!.terrain.filter((x) => x.id !== "brandNew"), pieces: next!.pieces.filter((p) => p.id !== "brandNew"), round: { ...next!.round, ends: next!.round.ends.filter((e) => e.id !== "brandNew") } };
      expect(JSON.stringify(restored(without, kind, at.decl, at.index))).toBe(JSON.stringify(next));
      expect(restored(next!, kind, at.decl, at.index)).toBe(next);
    }
  });

  it("puts a declaration back where it stood", () => {
    const first = declared(cooling, "event", cooling.events[0]!.id)!;
    const without = { ...cooling, events: cooling.events.slice(1) };
    expect(restored(without, "event", first.decl, first.index).events.map((e) => e.id)).toEqual(cooling.events.map((e) => e.id));
    expect(declared(cooling, "event", "no-such")).toBeNull();
    // Taken out of its layers too, it goes back into each where it was.
    const id = cooling.events[0]!.id;
    const brought = broughtBy(cooling, "event", id);
    expect(brought.length).toBeGreaterThan(0);
    const bare = { ...without, layers: cooling.layers.map((l) => ({ ...l, brings: { ...l.brings, events: (l.brings.events ?? []).filter((x) => x !== id) } })) };
    expect(restored(bare, "event", first.decl, first.index, brought).layers).toEqual(cooling.layers);
  });

  it("says what a name may not be", () => {
    expect(nameProblem(["a"], "")).toBe("empty");
    expect(nameProblem(["a"], "A")).toBe("shape");
    expect(nameProblem(["a"], "two words")).toBe("shape");
    expect(nameProblem(["a"], "a")).toBe("taken");
    expect(nameProblem(["a"], "b2_c")).toBeNull();
  });

  it("writes the line that says what a move or an event is", () => {
    const m = cooling.moves[0]!;
    expect(withDescription(cooling, "move", m.id, "trade two").moves[0]!.description).toBe("trade two");
    expect(withDescription(cooling, "move", m.id, m.description)).toBe(cooling);
    expect(touched(cooling, withDescription(cooling, "event", cooling.events[0]!.id, "x"))).toEqual(["events"]);
  });

  it("adds, retypes, renames and removes a field, and keeps one that is read", () => {
    const e = cooling.events.find((x) => Object.keys(x.fields).length === 0) ?? cooling.events[0]!;
    const one = withField(cooling, "event", e.id, "size", {});
    expect(one.events.find((x) => x.id === e.id)!.fields.size).toBe("number");
    const flag = withField(one, "event", e.id, "size", { type: "flag" });
    expect(flag.events.find((x) => x.id === e.id)!.fields.size).toBe("flag");
    const named = withField(flag, "event", e.id, "size", { name: "big" });
    expect(Object.keys(named.events.find((x) => x.id === e.id)!.fields)).toContain("big");
    expect(Object.keys(named.events.find((x) => x.id === e.id)!.fields)).not.toContain("size");
    expect(JSON.stringify(withField(named, "event", e.id, "big", null))).toBe(JSON.stringify(cooling));
    expect(shapeProblems(named)).toEqual([]);
    // A name another field has, a field that is not there, and points on a move are each refused.
    const two = Object.keys(cooling.moves[0]!.fields);
    expect(withField(cooling, "move", cooling.moves[0]!.id, two[0]!, { name: two[1]! })).toBe(cooling);
    expect(withField(cooling, "move", cooling.moves[0]!.id, "no-such", null)).toBe(cooling);
    expect(withField(cooling, "move", cooling.moves[0]!.id, two[0]!, { type: "points" as never })).toBe(cooling);
  });

  it.each(FOLDERS)("holds the points a payout of %s pays, and renames a counted field where it is read", (id) => {
    const doc = read(id);
    for (const p of doc.payouts) {
      for (const on of p.on) {
        const fields = doc.events.find((e) => e.id === on)!.fields;
        const points = Object.keys(fields).filter((k) => fields[k] === "points");
        if (points.length === 1) {
          expect(fieldReadBy(doc, on, points[0]!)).toContain(`payout ${p.id}`);
          expect(withField(doc, "event", on, points[0]!, null)).toBe(doc);
          expect(withField(doc, "event", on, points[0]!, { type: "number" })).toBe(doc);
        }
        if (p.counts && p.counts in fields) {
          expect(fieldReadBy(doc, on, p.counts)).toContain(`payout ${p.id}`);
          const next = withField(doc, "event", on, p.counts, { name: "countedAnew" });
          // A payout on several events counts the same field of each: the rename is whole only where one event is paid on.
          if (p.on.length === 1) expect(next.payouts.find((x) => x.id === p.id)!.counts).toBe("countedAnew");
        }
      }
    }
  });

  it("switches what an event does on the board and its marks, in the shape's order", () => {
    const e = cooling.events[0]!;
    const all = (["change", "arrive", "travel", "leave"] as const).reduce((d, k) => withChange(d, e.id, k, true), cooling);
    expect(all.events[0]!.changes).toEqual(["arrive", "leave", "travel", "change"]);
    const none = (["change", "arrive", "travel", "leave"] as const).reduce((d, k) => withChange(d, e.id, k, false), all);
    expect("changes" in none.events[0]!).toBe(false);
    expect(withChange(none, e.id, "arrive", false)).toBe(none);
    const marked = withMark(none, e.id, "mistake", true);
    expect(marked.events[0]!.mistake).toBe(true);
    expect("mistake" in withMark(marked, e.id, "mistake", false).events[0]!).toBe(false);
    expect(shapeProblems(marked)).toEqual([]);
  });

  it("sets the states of a terrain and a piece, and leaves a piece whose states a setting counts", () => {
    const hot = cooling.terrain[0]!;
    const two = withStates(cooling, "terrain", hot.id, ["cold", "warm"]);
    expect(two.terrain[0]!.states).toEqual(["cold", "warm"]);
    expect("states" in withStates(two, "terrain", hot.id, []).terrain[0]!).toBe(false);
    expect(shapeProblems(two)).toEqual([]);
    const piece = withStates(cooling, "piece", cooling.pieces[0]!.id, ["whole", "cracked"]);
    expect(piece.pieces[0]!.states).toEqual(["whole", "cracked"]);
    for (const id of FOLDERS) {
      const doc = read(id);
      const counted = doc.pieces.find((p) => p.states !== undefined && !Array.isArray(p.states));
      if (counted) expect(withStates(doc, "piece", counted.id, ["a"])).toBe(doc);
    }
  });

  it("points an ending at another whole setting, and at nothing else", () => {
    const end = cooling.round.ends[0]!;
    const other = wholeSettings(cooling).find((s) => s !== end.setting)!;
    expect(withEndingSetting(cooling, end.id, other).round.ends[0]!.setting).toBe(other);
    expect(withEndingSetting(cooling, end.id, "no-such")).toBe(cooling);
    expect(withEndingSetting(cooling, end.id, end.setting)).toBe(cooling);
  });
});

/** What Deal's and Scoring's declarations fix (ADR 0159). */
describe("an edit to a declaration of Deal or Scoring", () => {
  const salvage = read("salvage");
  const cooling = read("cooling");

  it.each(FOLDERS)("adds one of each kind to %s, and the document still holds together", (id) => {
    const doc = read(id);
    for (const kind of ["draw", "check", "payout", "multiplier", "task", "gauge", "stat"] as const) {
      const next = added(doc, kind, "brandNew");
      const lacks = kind === "payout" ? paying(doc).length === 0 : kind === "multiplier" ? doc.payouts.length === 0 || wholeSettings(doc).length === 0 : false;
      if (lacks) {
        expect(next, kind).toBeNull();
        continue;
      }
      expect(documentProblem(next!), kind).toBeNull();
      expect(declared(next!, kind, "brandNew")).not.toBeNull();
      expect(withDescription(next!, kind, "brandNew", "said").stats).toBeDefined();
    }
  });

  it("reads the events a text names, with what follows them", () => {
    expect(eventsIn("clear or scrap when size == 2")).toEqual({ events: ["clear", "scrap"], every: false, when: "size == 2" });
    expect(eventsIn("every")).toEqual({ events: [], every: true, when: null });
    expect(namesEvent("clear or scrap", "scrap")).toBe(true);
    expect(namesEvent("clearing", "clear")).toBe(false);
    expect(withEventRenamed("clear or scrap when size == 2", "scrap", "junk")).toBe("clear or junk when size == 2");
    expect(withEventRenamed("every", "scrap", "junk")).toBe("every");
    expect(withEventSwitched("scrap", ["clear", "scrap"], "clear", true)).toBe("clear or scrap");
    expect(withEventSwitched("scrap when x == 1", ["clear", "scrap"], "scrap", false)).toBe("scrap when x == 1");
  });

  it("changes what a draw gives, how and when, and what it reads when it is drawn every so often", () => {
    const d = salvage.deal.draws.find((x) => typeof x.when === "string")!;
    const whole = wholeSettings(salvage);
    const every = withDraw(salvage, d.id, { when: "every" });
    const now = every.deal.draws.find((x) => x.id === d.id)!;
    expect(now.when).toEqual({ every: whole[0] });
    expect(now.reads).toContain(whole[0]);
    const other = withDraw(every, d.id, { every: whole[1]! }).deal.draws.find((x) => x.id === d.id)!;
    expect(other.when).toEqual({ every: whole[1] });
    expect(JSON.stringify(withDraw(every, d.id, { when: d.when as "start" }).deal.draws.find((x) => x.id === d.id)!.when)).toBe(JSON.stringify(d.when));
    expect(withDraw(salvage, d.id, { gives: "number", by: "bag" }).deal.draws.find((x) => x.id === d.id)).toMatchObject({ gives: "number", by: "bag" });
    expect(withDraw(salvage, d.id, { every: "no-such" })).toBe(salvage);
    expect(withDraw(salvage, "no-such", { by: "bag" })).toBe(salvage);
    expect(shapeProblems(other === now ? every : withDraw(every, d.id, { every: whole[1]! }))).toEqual([]);
  });

  it("changes a check's tries, fallback, settled and the event it runs again on, and the draws it covers", () => {
    const k = salvage.deal.checks[0]!;
    const next = withCheck(salvage, k.id, { tries: 7, fallback: "", settled: true, during: null });
    expect(next.deal.checks[0]).toEqual({ id: k.id, description: k.description, draws: k.draws, tries: 7, fallback: "", needs: "settled" });
    expect(shapeProblems(next)).toEqual([]);
    expect(withCheck(next, k.id, { settled: false, during: salvage.events[0]!.id }).deal.checks[0]).toMatchObject({ during: salvage.events[0]!.id });
    expect("needs" in withCheck(next, k.id, { settled: false }).deal.checks[0]!).toBe(false);
    expect(withCheck(salvage, k.id, { during: "no-such" })).toBe(salvage);
    const free = salvage.deal.draws.find((d) => !k.draws.includes(d.id))!;
    const covered = withCovered(salvage, k.id, free.id, true).deal.checks[0]!.draws;
    expect(covered).toEqual(salvage.deal.draws.map((d) => d.id).filter((d) => d === free.id || k.draws.includes(d)));
    expect(withCovered(salvage, k.id, "no-such", true)).toBe(salvage);
  });

  it("switches the events a payout pays on, keeping one, and the field it counts by", () => {
    const p = cooling.payouts[0]!;
    expect(withPaidOn(cooling, p.id, p.on[0]!, false)).toBe(p.on.length === 1 ? cooling : withPaidOn(cooling, p.id, p.on[0]!, false));
    const single = cooling.payouts.find((x) => x.on.length === 1)!;
    expect(withPaidOn(cooling, single.id, single.on[0]!, false)).toBe(cooling);
    const other = paying(cooling).find((e) => !single.on.includes(e))!;
    const two = withPaidOn(cooling, single.id, other, true);
    expect(two.payouts.find((x) => x.id === single.id)!.on).toHaveLength(2);
    expect(withPaidOn(cooling, single.id, "no-such", true)).toBe(cooling);
    for (const id of FOLDERS) {
      const doc = read(id);
      for (const q of doc.payouts) {
        if (q.counts) expect(countable(doc, q), `${id} ${q.id}`).toContain(q.counts);
        if (q.growth !== "flat") expect(withCounts(doc, q.id, null)).toBe(doc);
        expect(withCounts(doc, q.id, "no-such")).toBe(doc);
      }
    }
  });

  it("switches what a multiplier scales and is read on, keeping one of each", () => {
    const m = cooling.multipliers[0]!;
    const first = eventsIn(m.on).events[0]!;
    const off = withMultiplierOn(cooling, m.id, first, false);
    // What is left is named in the order the document declares its events.
    expect([...eventsIn(off.multipliers[0]!.on).events].sort()).toEqual(eventsIn(m.on).events.filter((e) => e !== first).sort());
    const one = eventsIn(m.on).events.reduce((d, e, i) => (i === 0 ? d : withMultiplierOn(d, m.id, e, false)), cooling);
    expect(withMultiplierOn(one, m.id, first, false)).toBe(one);
    const only = m.scales.reduce((d, p, i) => (i === 0 ? d : withScaled(d, m.id, p, false)), cooling);
    expect(only.multipliers[0]!.scales).toEqual([m.scales[0]]);
    expect(withScaled(only, m.id, m.scales[0]!, false)).toBe(only);
    expect(withScaled(cooling, m.id, "no-such", true)).toBe(cooling);
  });

  it("changes what the streak counts, builds on and breaks on", () => {
    const s = salvage.streak!;
    const events = withStreakOf(salvage, { counts: "events" });
    expect(events.streak).toMatchObject({ counts: "events", grace: 0 });
    const free = salvage.events.find((e) => !s.breaksOn.includes(e.id))!.id;
    expect(withStreakOf(salvage, { breaks: { event: free, on: true } }).streak!.breaksOn).toContain(free);
    const built = eventsIn(s.builds.event).events;
    expect(eventsIn(withStreakOf(salvage, { builds: { event: built[0]!, on: false } }).streak!.builds.event).events).toEqual(built.slice(1));
    expect(withStreakOf(salvage, { builds: { event: "no-such", on: true } })).toBe(salvage);
    expect(withStreakOf(read("swap"), { counts: "events" })).toEqual(read("swap"));
  });

  it("changes what a multiplier scales by, keeping a setting that still fits, and refuses what the document cannot hold", () => {
    const reactor = read("reactor");
    const [pipeline, salvo] = reactor.multipliers as [Document["multipliers"][number], Document["multipliers"][number]];
    expect([byOf(pipeline), byOf(salvo)]).toEqual(["streak", "field"]);
    // To a percent: a list no longer fits, so the first whole setting is read.
    const percent = withScaledBy(reactor, pipeline.id, "percent");
    expect(percent.multipliers[0]!.by).toEqual({ percent: wholeSettings(reactor)[0] });
    // And back: the first list, since the whole setting no longer fits.
    expect(withScaledBy(percent, pipeline.id, "streak").multipliers[0]!.by).toEqual({ table: "fusePoints", index: "streak" });
    // Between two tables the setting is kept, and by a field the first number every event paid on carries is taken.
    const field = withScaledBy(reactor, pipeline.id, "field");
    expect(field.multipliers[0]!.by).toEqual({ table: "pipelinePercent", index: "field", field: indexable(reactor, pipeline)[0] });
    expect(documentProblem(field)).toBeNull();
    expect(indexable(reactor, salvo)).toContain("out");
    expect(withScaleRead(reactor, salvo.id, { field: "lane" }).multipliers[1]!.by).toMatchObject({ field: "lane" });
    expect(withScaleRead(reactor, salvo.id, { field: "no-such" })).toBe(reactor);
    expect(withScaleRead(reactor, salvo.id, { setting: "pipelinePercent" }).multipliers[1]!.by).toMatchObject({ table: "pipelinePercent", field: "out" });
    // A table reads a list and a percent a whole number.
    expect(withScaleRead(reactor, salvo.id, { setting: "dischargePoints" })).toBe(reactor);
    // No event of Reactor counts as a step, and Swap has no streak and no list.
    expect(byProblem(reactor, pipeline.id, "step")).toBe("no_step");
    expect(withScaledBy(reactor, pipeline.id, "step")).toBe(reactor);
    const one = added(swap, "multiplier", "bonus")!;
    expect(byProblem(one, "bonus", "streak")).toBe("no_list");
    expect(withScaledBy(one, "bonus", "streak")).toBe(one);
    for (const d of [percent, field]) expect(shapeProblems(d)).toEqual([]);
  });

  it("sets how a task ends and what it is graded against, and refuses what the document could not hold (ADR 0177)", () => {
    const refining = read("refining");
    // Refining has no control, so nothing gives its fill up. Done is its one ending, and stays.
    expect(taskProblem(refining, "fill", { end: "given-up", on: true })).toBe("no_control");
    expect(withTaskEnd(refining, "fill", "given-up", true)).toBe(refining);
    expect(taskProblem(refining, "fill", { end: "done", on: false })).toBe("last_end");
    expect(withTaskEnd(refining, "fill", "done", false)).toBe(refining);
    // A switch gives nothing up: a button that makes a move does.
    const button = withControl(added(refining, "control", "scrap")!, "scrap", { move: "draw" });
    expect(givers(added(refining, "control", "scrap")!, "fill")).toEqual([]);
    expect(givers(button, "fill")).toEqual(["scrap"]);
    const given = withTaskEnd(button, "fill", "given-up", true);
    expect(given.tasks[0]).toMatchObject({ ends: ["done", "given-up"], control: "scrap" });
    // The loop reports the ending on an event of the task's id, and refuses a give-up with words of its own.
    expect(given.events.find((e) => e.id === "fill")).toEqual({ id: "fill", description: "", fields: {} });
    expect(given.texts.at(-1)).toMatchObject({ key: "reason.no_task", form: "line" });
    expect(documentProblem(given)).toBeNull();
    const timed = withTaskEnd(given, "fill", "out-of-time", true);
    expect(timed.tasks[0]).toMatchObject({ ends: ["done", "given-up", "out-of-time"], setting: wholeSettings(refining)[0] });
    expect(documentProblem(timed)).toBeNull();
    const other = wholeSettings(refining)[1]!;
    expect(withTaskRead(timed, "fill", { setting: other }).tasks[0]!.setting).toBe(other);
    expect(withTaskRead(timed, "fill", { setting: "nothing" })).toBe(timed);
    expect(withTaskRead(refining, "fill", { setting: other })).toBe(refining);
    const back = withTaskEnd(withTaskEnd(timed, "fill", "given-up", false), "fill", "out-of-time", false);
    expect(back.tasks[0]).toEqual(refining.tasks[0]);
    // Graded takes two grades and a list. The event then carries the grade, and the last two grades stay.
    expect(taskProblem(timed, "fill", { graded: "par" })).toBe("no_grades");
    expect(withTaskGraded(timed, "fill", "par")).toBe(timed);
    expect(taskProblem(withTask(timed, "fill", { grades: ["clean", "full", "slow"] }), "fill", { graded: "par" })).toBe("no_list");
    const salvage = read("salvage");
    const grades = withTask(salvage, "bounty", { grades: ["clean", "full", "slow"] });
    const lists = grades.settings.filter((s) => s.type === "list").map((s) => s.id);
    const par = withTaskGraded(grades, "bounty", "par");
    expect(par.tasks[0]).toMatchObject({ graded: "par", steps: lists[0] });
    // Salvage has an event of the bounty's id already: it is given the grade to carry.
    expect(par.events.find((e) => e.id === "bounty")!.fields).toMatchObject({ grade: "number" });
    expect(par.events).toHaveLength(salvage.events.length);
    expect(documentProblem(par)).toBeNull();
    expect(shapeProblems(par)).toEqual([]);
    expect(withTaskGraded(par, "bounty", "best").tasks[0]).toMatchObject({ graded: "best", steps: lists[0] });
    expect(withTask(par, "bounty", { grades: ["clean"] })).toBe(par);
    const none = withTaskGraded(par, "bounty", "none");
    expect(none.tasks[0]).not.toHaveProperty("steps");
    expect(documentProblem(none)).toBeNull();
  });

  it("adds and removes the streak, keeps one a multiplier scales by, and sets its grace to a number or a setting", () => {
    const made = streakAdded(swap)!;
    expect(made.streak).toEqual({ builds: { event: "clear" }, grace: 0, breaksOn: [] });
    expect(documentProblem(made)).toBeNull();
    expect(streakAdded(made)).toBeNull();
    expect("streak" in streakRemoved(made)).toBe(false);
    expect(touched(made, streakRemoved(made))).toEqual(["streak"]);
    expect(streakReadBy(salvage)).toEqual(["streak"]);
    expect(streakRemoved(salvage)).toBe(salvage);
    expect(withGrace(made, 2).streak!.grace).toBe(2);
    expect(withGrace(made, "moves").streak!.grace).toBe("moves");
    expect(documentProblem(withGrace(made, "moves"))).toBeNull();
    expect(withGrace(made, -1)).toBe(made);
    expect(withGrace(made, "no-such")).toBe(made);
    // A streak that counts events has no misses.
    const events = withStreakOf(made, { counts: "events" });
    expect(withGrace(events, 2)).toBe(events);
  });

  it("adds, changes and removes the moment, and drops a condition its new event cannot hold", () => {
    expect(sizable(swap)).toEqual(["clear"]);
    const made = momentAdded(swap)!;
    expect(made.moment).toEqual({ event: "clear", size: sizes(swap, "clear")[0], most: 1 });
    expect(documentProblem(made)).toBeNull();
    expect(momentAdded(made)).toBeNull();
    expect("moment" in momentRemoved(made)).toBe(false);
    expect(withMoment(made, { size: "together", most: "moves", when: "size >= lineMin" }).moment).toEqual({ event: "clear", size: "together", most: "moves", when: "size >= lineMin" });
    expect(documentProblem(withMoment(made, { size: "together", most: "moves", when: "size >= lineMin" }))).toBeNull();
    for (const patch of [{ size: "points" }, { most: 0 }, { most: "no-such" }, { when: "size is big" }, { when: "nothing > 1" }, { event: "fill" }]) expect(withMoment(made, patch)).toBe(made);
    // Salvage's moment is a loop that holds a prize. On another event it keeps neither its size nor its condition.
    const moved = withMoment(salvage, { event: "defuse" });
    expect(moved.moment).toEqual({ event: "defuse", size: "late", most: "maxPrizes" });
    expect(documentProblem(moved)).toBeNull();
    expect(withMoment(salvage, { when: null }).moment).toEqual({ event: "loop", size: "prizes", most: "maxPrizes" });
    expect(withMoment(swap, { most: 3 })).toBe(swap);
  });

  it("changes how many of a task are open and its grades, and a gauge's two amounts", () => {
    const k = salvage.tasks[0]!;
    expect(withTask(salvage, k.id, { open: 2, grades: ["clean", "slow"] }).tasks[0]).toMatchObject({ open: 2, grades: ["clean", "slow"] });
    expect(withTask(salvage, k.id, { open: k.open })).toBe(salvage);
    const g = salvage.gauges[0]!;
    const most = withGauge(salvage, g.id, "most", 5);
    expect(most.gauges[0]!.most).toBe(5);
    expect("most" in withGauge(most, g.id, "most", null).gauges[0]!).toBe(false);
    expect(shapeProblems(most)).toEqual([]);
  });
});
