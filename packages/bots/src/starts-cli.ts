/**
 * pnpm --filter @openseas/bots starts <project|all> [--seeds 12] [--write]
 *
 * Plays the three generic bots on a project, at its defaults and on the whole puzzle, and prints where its
 * tiers start by the rule in `project.ts` (ADR 0144). With `--write` it sets them in the project's document,
 * raises its minor with a line in its history, and records its witness rounds again, since a witness holds
 * the tier its round was judged at. Progress goes to stderr.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { jsonFile } from "@openseas/projects";
import { folderOf, loadProject, projectIds } from "@openseas/projects/node";
import { majorOf, minorOf, witnessPlayed, type Document } from "@openseas/puzzle";
import { playProject, tierStartsFrom } from "./project.js";

const argv = process.argv.slice(2);
const which = argv[0];
const flag = (name: string): string | undefined => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
const seeds = Number(flag("--seeds") ?? 12);
const write = argv.includes("--write");
if (!which || which.startsWith("--") || !Number.isInteger(seeds) || seeds < 1) {
  process.stderr.write(`usage: starts <${projectIds().join("|")}|all> [--seeds 12] [--write]\n`);
  process.exit(1);
}
const ids = which === "all" ? projectIds() : [which];
for (const id of ids) if (!projectIds().includes(id)) throw new Error(`no project ${id}`);

const mean = (xs: readonly number[]): number => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
let failed = false;
for (const id of ids) {
  const project = await loadProject(id);
  if (!project.composed) {
    process.stdout.write(`${id}: it cannot be played: ${project.invalid.join("; ")}\n`);
    failed = true;
    continue;
  }
  const began = Date.now();
  const scores = playProject(id, project.composed, seeds, (bot, n, score) => process.stderr.write(`${id} ${bot} ${n + 1}/${seeds}: ${score}\n`));
  if ("problem" in scores) {
    process.stdout.write(`${id}: no tier starts: ${scores.problem}\n`);
    continue;
  }
  const said = `careless ${mean(scores.careless)}, one move ${mean(scores["one move"])}, rollout ${mean(scores.rollout)}, best ${Math.max(...scores.careless, ...scores["one move"], ...scores.rollout)}`;
  const starts = tierStartsFrom(scores);
  if ("problem" in starts) {
    process.stdout.write(`${id}: no tier starts: ${starts.problem} (${said})\n`);
    continue;
  }
  const had = project.composed.document.evaluation?.tierStarts;
  process.stdout.write(`${id}: steady ${starts.steady}, sharp ${starts.sharp}, masterful ${starts.masterful}, legendary ${starts.legendary} (${said}; ${seeds} seeds, ${((Date.now() - began) / 1000).toFixed(0)} s)${had ? `; it had ${had.steady}, ${had.sharp}, ${had.masterful}, ${had.legendary}` : ""}\n`);
  if (!write || JSON.stringify(had) === JSON.stringify(starts)) continue;
  const document = JSON.parse(project.files["puzzle.json"]!) as Document;
  const version = `${majorOf(document.version)}.${minorOf(document.version) + 1}`;
  const next: Document = {
    ...document,
    version,
    history: [...document.history, { version, description: had ? "Tier starts set again from the three generic bots" : "Tier starts set from the three generic bots, so its rounds are judged" }],
    evaluation: { tierStarts: starts, paceWindowSeconds: document.evaluation?.paceWindowSeconds ?? 10 },
  };
  writeFileSync(join(folderOf(id), "puzzle.json"), jsonFile(next));
  const again = await loadProject(id);
  if (!again.composed) throw new Error(`${id} cannot be played with its new tier starts: ${again.invalid.join("; ")}`);
  if (again.witnesses.length > 0) {
    const rounds = again.composed.document.ladder.map((s) => witnessPlayed(again.composed!, `witness-${s.stage}`, s.stage));
    writeFileSync(join(folderOf(id), "witness.json"), `[\n${rounds.map((w) => JSON.stringify(w)).join(",\n")}\n]\n`);
  }
}
process.exit(failed ? 1 : 0);
