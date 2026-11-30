// What a change owes each project's version (ADR 0143): every folder as it is here, beside the same folder at a
// base commit. Everything that decides anything is in src/versions.ts: this file only reads the repository.
//
//   pnpm --filter @openseas/projects versions <base>   a ref the change is measured from, such as origin/main
import { execFileSync } from "node:child_process";
import { loadProject, projectIds } from "../src/node.ts";
import { versionProblem } from "../src/versions.ts";

const base = process.argv[2];
if (!base) {
  console.error("usage: versions <a ref the change is measured from>");
  process.exit(1);
}
/** A file as the base commit holds it, or null where it holds none. */
function at(path) {
  try {
    return execFileSync("git", ["show", `${base}:${path}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return null;
  }
}
try {
  execFileSync("git", ["rev-parse", "--verify", `${base}^{commit}`], { stdio: "ignore" });
} catch {
  console.error(`no commit at ${base}: fetch it first`);
  process.exit(1);
}

const owed = [];
for (const id of projectIds()) {
  const document = at(`puzzles/${id}/puzzle.json`);
  // A folder the base does not hold is new, and starts where it says.
  if (document === null) continue;
  const project = await loadProject(id);
  if (!project.composed) {
    owed.push(`${id}: it cannot be played: ${project.invalid.join("; ")}`);
    continue;
  }
  const witnesses = at(`puzzles/${id}/witness.json`);
  const wrong = versionProblem({ document: JSON.parse(document), witnesses: witnesses === null ? [] : JSON.parse(witnesses) }, project.composed);
  if (wrong) owed.push(`${id}: ${wrong}`);
}
if (owed.length > 0) {
  console.error(`These projects changed and their versions did not follow:\n${owed.map((l) => `  - ${l}`).join("\n")}`);
  process.exit(1);
}
console.log(`Every project's version follows its changes since ${base}.`);
