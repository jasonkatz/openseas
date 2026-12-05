/**
 * Plays a Measure run off the page's thread (ADR 0153): the three generic bots over the seeds, a round at a
 * time, each sent back as it ends. It builds the project itself from the two files it is sent, as the page
 * does, so it plays exactly the working copy the page holds.
 */
import { GENERIC_BOTS, projectRounds, seedOf } from "@openseas/bots/project";
import { openProject } from "@openseas/projects";
import { partsFor } from "./bundle.js";
import type { MeasureReply, MeasureRequest } from "./measure.js";

const port = self as unknown as { postMessage(m: MeasureReply): void; onmessage: ((e: MessageEvent<MeasureRequest>) => void) | null };

async function run({ id, files, seeds }: MeasureRequest): Promise<void> {
  const built = await partsFor(files["parts.ts"], files["puzzle.json"]);
  const project = openProject(id, files, "parts" in built ? built : null, "problem" in built ? built.problem : undefined, null);
  if (!project.composed) throw new Error(project.invalid[0] ?? "the project is not valid");
  const rounds = projectRounds(id, project.composed);
  if ("problem" in rounds) throw new Error(rounds.problem);
  // Seed by seed, so each bot's row fills together and the three can be told apart early.
  for (let n = 0; n < seeds; n++) for (const bot of GENERIC_BOTS) port.postMessage({ type: "round", round: rounds.play(bot, seedOf(n)) });
  port.postMessage({ type: "done" });
}

port.onmessage = (e) => {
  void run(e.data).catch((err: unknown) => port.postMessage({ type: "error", message: err instanceof Error ? err.message : String(err) }));
};
