// How a task ends and is graded, by the loop (ADR 0177): done and graded by par or by best, given up by its
// control, or out of time. Each ending is reported on the task's own event, and replays the same.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { advance, budget, documentProblem, grid, part, play, press, puzzle, read, replay, start, textDecl, type Document, type Puzzle, type Round, type TaskDecl, type TaskEnded } from "../src/index.js";

type Move = { move: "tap" } | { move: "finish" } | { move: "quit" };
const GRADES = ["gold", "silver", "bronze", "none"];

/** A puzzle of one job at a time: a tap scores 10, finish ends the job, and quit is the move of the control that gives it up. */
function jobs(task: Partial<TaskDecl> = {}, more: { steps?: number[]; told?: TaskEnded[] } = {}): Puzzle<Move> {
  const work = part<Move, { told: number }>({
    name: "work",
    rule: "one job at a time",
    moves: [
      { id: "tap", description: "work on the job", gesture: "tap", fields: {} },
      { id: "finish", description: "hand the job in", gesture: "tap", fields: {} },
      { id: "quit", description: "give the job up", gesture: "tap", fields: {} },
    ],
    events: [
      { id: "hit", description: "work was done", fields: { points: "points" } },
      { id: "order", description: "a job came in", fields: {} },
      { id: "job", description: "a job ended", fields: { grade: "number", moves: "number", done: "flag", given_up: "flag", out_of_time: "flag", points: "points" } },
    ],
    hooks: {
      onStart: () => ({ told: 0 }),
      onMove: {
        tap: (ctx) => ctx.emit("hit", {}),
        finish: (ctx) => ctx.emit("hit", {}, (e) => e.done("job")),
      },
      onTaskNeeded: (ctx) => ctx.emit("order", {}, (e) => e.open("job", { n: 1 }, { par: 2, best: 40 })),
      onTaskEnd: (ctx, ended) => {
        more.told?.push(ended);
        return { told: ctx.state.told + 1 };
      },
    },
  });
  const base = puzzle("jobs", {
    board: grid(3, 3),
    parts: [work],
    ends: budget(50),
    settings: { jobSteps: more.steps ?? [1, 3], jobSeconds: { default: 10, min: 1, max: 600, unit: "seconds" }, jobPays: [30, 20, 10, 0], hitPays: 10 },
    payouts: { hit: { on: "hit", growth: "flat", reads: "hitPays" }, job: { on: "job", counts: "grade", growth: "stepped", reads: "jobPays" } },
  });
  const document: Document = {
    ...base.document,
    controls: [{ id: "give_up", move: "quit", key: "g" }],
    texts: [...base.document.texts, textDecl("reason.no_task")],
    tasks: [{ id: "job", description: "a job to finish", open: 1, ends: ["done", "given-up", "out-of-time"], graded: "par", grades: GRADES, control: "give_up", setting: "jobSeconds", steps: "jobSteps", ...task }],
  };
  expect(documentProblem(document)).toBeNull();
  return { document, rules: base.rules } as Puzzle<Move>;
}

const run = (p: Puzzle<Move>, moves: Move["move"][], gap = 0): Round<Move> => moves.reduce((r, move, i) => play(r, { move } as Move, { at: (i + 1) * gap }), start(p, { seed: 1 }));
const ending = (r: Round<Move>) => r.last.events.find((e) => e.event === "job");

describe("a task the loop grades and ends", () => {
  it("grades a done task by the moves it took over par", () => {
    // Par is 2, and the steps allow 1 over for silver and 3 over for bronze.
    for (const [taps, grade, name, pays] of [[0, 1, "gold", 30], [1, 1, "gold", 30], [2, 2, "silver", 20], [3, 3, "bronze", 10], [4, 3, "bronze", 10], [5, 4, "none", 0]] as const) {
      const r = run(jobs(), [...Array.from({ length: taps }, () => "tap" as const), "finish"]);
      expect(ending(r)).toMatchObject({ fields: { grade, moves: taps + 1, done: true, given_up: false, out_of_time: false }, points: pays, tasks: [{ task: "job", ended: "done", grade: name, holds: { n: 1 } }] });
      expect(read(r).score).toBe((taps + 1) * 10 + pays);
      // The next job is open, counted from the move after.
      expect(read(r).tasks).toMatchObject([{ task: "job", par: 2, since: { moves: taps + 1 } }]);
    }
  });

  it("grades a done task by its share of the best that could be scored", () => {
    // Best is 40, and the steps ask 100, 75 and 50 hundredths of it.
    const p = jobs({ graded: "best" }, { steps: [100, 75, 50] });
    for (const [taps, grade] of [[0, 4], [1, 3], [2, 2], [3, 1], [6, 1]] as const) expect(ending(run(p, [...Array.from({ length: taps }, () => "tap" as const), "finish"]))?.fields.grade).toBe(grade);
  });

  it("ends the oldest open task on the last grade when its control is used, and asks the rules nothing but onTaskEnd", () => {
    const told: TaskEnded[] = [];
    const first = run(jobs({}, { told }), ["tap"]);
    const r = press(first, "give_up");
    expect(ending(r)).toMatchObject({ fields: { grade: 4, given_up: true, done: false }, points: 0 });
    expect(r.last.events.map((e) => e.event)).toEqual(["job", "order"]);
    expect(told).toEqual([{ task: "job", ended: "given-up", grade: "none", holds: { n: 1 } }]);
    expect(read(r)).toMatchObject({ movesMade: 2, state: { work: { told: 1 } } });
  });

  it("refuses to give up when no task is open", () => {
    const p = jobs();
    const none = { ...start(p, { seed: 1 }) };
    const empty = { ...none, state: { ...(none.state as object), tasks: [] } } as unknown as Round<Move>;
    expect(press(empty, "give_up").last.refused).toBe("reason.no_task");
  });

  it("ends a task that has been open for its seconds, whenever the time is next looked at", () => {
    const p = jobs();
    const first = start(p, { seed: 1 });
    expect(advance(first, { at: 9_999 }).last.events).toEqual([]);
    const late = advance(first, { at: 10_000 });
    expect(ending(late)).toMatchObject({ fields: { grade: 4, out_of_time: true } });
    expect(read(late).tasks).toMatchObject([{ since: { ms: 10_000 } }]);
    // Three have run out by 35 seconds, each ten seconds after the one before, and the fourth is open.
    const three = play(first, { move: "tap" }, { at: 35_000 });
    expect(three.last.events.filter((e) => e.event === "job")).toHaveLength(3);
    expect(read(three).tasks).toMatchObject([{ since: { ms: 30_000 } }]);
    // A done task is no stock for an ending to count, unless it was done.
    expect(read(three).score).toBe(10);
  });

  it("says what a document may not say of a task's endings", () => {
    const doc = jobs().document;
    const withTask = (t: Partial<TaskDecl>, drop: (keyof TaskDecl)[] = []): Document => ({ ...doc, tasks: [Object.fromEntries(Object.entries({ ...doc.tasks[0]!, ...t }).filter(([k]) => !drop.includes(k as keyof TaskDecl))) as unknown as TaskDecl] });
    expect(documentProblem(withTask({ ends: [] }))).toMatch(/ends in no way/);
    expect(documentProblem(withTask({ ends: ["done", "out-of-time"] }))).toMatch(/never given up/);
    expect(documentProblem(withTask({}, ["control"]))).toMatch(/names no control/);
    expect(documentProblem(withTask({}, ["setting"]))).toMatch(/names no setting/);
    expect(documentProblem(withTask({}, ["steps"]))).toMatch(/names no list/);
    expect(documentProblem(withTask({ grades: ["only"] }))).toMatch(/fewer than two grades/);
    expect(documentProblem({ ...doc, payouts: doc.payouts.filter((x) => x.id !== "job"), events: doc.events.filter((e) => e.id !== "job") })).toMatch(/no event job/);
    expect(documentProblem({ ...doc, texts: doc.texts.filter((x) => x.key !== "reason.no_task") })).toMatch(/reason.no_task/);
    expect(() => start(jobs({}, { steps: [1] }), { seed: 1 })).toThrow(/takes 2 numbers/);
  });

  it("replays the same round from its log, however the time between was looked at", () => {
    const p = jobs();
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.constantFrom<Move["move"]>("tap", "tap", "finish", "quit"), fc.integer({ min: 0, max: 7_000 }), fc.integer({ min: 0, max: 7_000 })), { maxLength: 30 }), (entries) => {
        let round = start(p, { seed: 7 });
        let at = 0;
        for (const [move, wait, peek] of entries) {
          // A host looks at the clock between moves, and it changes nothing a replay would see.
          if (peek < wait && !read(round).ended) round = advance(round, { at: at + peek });
          at += wait;
          round = play(round, { move } as Move, { at });
        }
        const again = advance(replay(p, "7", {}, round.log), { at: round.state.time });
        expect(read(again)).toEqual(read(round));
        expect(read(again).score).toBe(read(round).score);
        expect(read(again).tasks).toEqual(read(round).tasks);
      }),
      { numRuns: 200 },
    );
  });
});
