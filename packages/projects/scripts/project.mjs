// The commands that take a project by its id (ADR 0102): what it is missing, and its witness rounds
// recorded. Everything that decides anything is in @openseas/puzzle and src/project.ts: this file only reads
// and writes.
//
//   pnpm --filter @openseas/projects check   <id>   what is wrong with the project, or missing from it
//   pnpm --filter @openseas/projects witness <id>   record a witness round at each stage, in its witness.json
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { witnessPlayed } from "@openseas/puzzle";
import { folderOf, loadProject, projectIds } from "../src/node.ts";

const [command, id] = process.argv.slice(2);
const stop = (text) => {
  console.error(text);
  process.exit(1);
};
if (!["check", "witness"].includes(command) || !id) stop("usage: check | witness <a project's id>");
if (!projectIds().includes(id)) stop(`no project ${id}: the projects are ${projectIds().join(", ")}`);
const project = await loadProject(id);
if (project.state === "invalid") stop(`${id} cannot be played:\n${project.invalid.map((l) => `  - ${l}`).join("\n")}`);

if (command === "witness") {
  const rounds = project.composed.document.ladder.map((s) => witnessPlayed(project.composed, `witness-${s.stage}`, s.stage));
  // A round a line, so a change to one reads as one line changed.
  writeFileSync(join(folderOf(id), "witness.json"), `[\n${rounds.map((w) => JSON.stringify(w)).join(",\n")}\n]\n`);
  console.log(`${id}: recorded ${rounds.length} witness ${rounds.length === 1 ? "round" : "rounds"}`);
  for (const w of rounds) console.log(`  ${w.stage}: ${w.log.length} moves, score ${w.read.score}${w.read.tier ? `, ${w.read.tier}` : ""}`);
} else if (project.lacks.length === 0) console.log(`${id} is valid, and lacks nothing.`);
else stop(`${id} is valid, and lacks:\n${project.lacks.map((l) => `  - ${l}`).join("\n")}`);
