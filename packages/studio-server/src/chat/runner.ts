import type { DraftNumbers } from "@openseas/protocol";

/** What a running agent says back to the service, in order. */
export type AgentEvent =
  /** The session the next turn resumes. */
  | { kind: "session"; id: string }
  /** The agent's words, a whole block at a time. */
  | { kind: "reply"; text: string }
  /** One thing it is doing: a tool, and a line saying what with. */
  | { kind: "step"; id: string; tool: string; summary: string }
  /** How that step went: its output or diff, cut to a readable length. */
  | { kind: "stepDone"; id: string; detail: string; failed: boolean }
  /** More words of the reply being written, as the model writes them. `reset`: the words so far are forgotten first, because the model is writing the message again. Never kept: the whole block follows as a `reply`. */
  | { kind: "delta"; text: string; reset: boolean };

/** What the service gives a turn: the rules it is held to and the one thing it can change besides files. */
export interface TurnHost {
  /** Whether the agent may write this path (absolute, or relative to the worktree). A refusal is recorded for the owner to see. */
  mayWrite(path: string): boolean;
  /** Set draft numbers by their key in the content file, and put others back to shipped. The words the agent is told. */
  setNumbers(set: Record<string, unknown>, reset: string[]): Promise<string>;
  /** The draft's numbers now, for the agent to read. */
  numbers(): Promise<DraftNumbers>;
  emit(event: AgentEvent): void;
}

export interface TurnRequest {
  /** The draft's worktree. */
  cwd: string;
  /** The puzzle's id; for a working copy, the project's. */
  puzzle: string;
  /** True when the turn is on a working copy of a project (ADR 0137): the agent is told of a project's folder, and has no tool for a draft's numbers. */
  project?: boolean;
  /** The owner's message with the draft's numbers and recent rounds under it. */
  prompt: string;
  /** The model's id. */
  model: string;
  /** The session to resume, or null for a draft's first turn. */
  session: string | null;
  /** Where the agent's process reaches a model, and the token that lets this turn through (chat/proxy). */
  modelUrl: string;
  modelToken: string;
  host: TurnHost;
}

export interface TurnResult {
  status: "done" | "failed";
  /** What was said as it failed, for the log and the owner. */
  error?: string;
  /** Why it failed, when it was not the agent's own doing: the runner stopped it for saying nothing. */
  reason?: "idle";
}

export interface AgentTurn {
  /** Resolves when the turn is over, however it ended. Never rejects. */
  readonly done: Promise<TurnResult>;
  /** A message sent while the turn runs: it joins the turn. */
  steer(text: string): void;
  /** Stop now. `done` then resolves. */
  stop(): void;
}

/** What runs a turn. The service's own is the Claude Agent SDK (chat/sdkRunner); a test hands in a scripted one. */
export interface AgentRunner {
  start(request: TurnRequest): AgentTurn;
}

/** What the agent is told on a working copy of a project (ADR 0137), beyond `CLAUDE.md` and the skills it loads from the worktree. */
export const PROJECT_PROMPT = (project: string): string =>
  [
    `You are working inside the openseas puzzle studio's workspace, for the owner, on one project: \`${project}\`. Your working directory is the owner's working copy of the repository: a git worktree on a branch that is theirs for this project. Start any change to the puzzle with the \`puzzles\` skill.`,
    "",
    "How the workspace works, and what it holds you to:",
    `- The project is one folder, \`puzzles/${project}/\`, and holds the puzzle whole (ADR 0102): \`puzzle.json\` (the document: rules as data, every setting and payout), \`parts.ts\` (the rules of its own, on the puzzle engine), \`skin.json\` (its drawings, and its cues and which each event plays), \`words.json\` (every string it says), \`witness.json\` (its witness rounds), \`design.md\`, and a board file where it has one. \`docs/puzzles/DOMAIN.md\` says what each is.`,
    "- Every number is a setting or a payout in `puzzle.json`: edit the file. There is no tool for numbers here, and no content file.",
    "- Every string a player reads is in `words.json`, by a key `puzzle.json` declares under `texts`. A key you add gets a `description` (what its text is and where a player reads it) and a `form`: `line` for a name, a label, a callout or a refusal, `prose` only for running text. A line's text holds no line break.",
    `- You may write anything in \`puzzles/${project}/\` without asking. A write anywhere else is refused by the studio. When one is, do not work around it: say which path you need and why, and stop there. The owner can allow that path for this working copy, and you will be told.`,
    "- Do not commit, push, switch branches or open pull requests. The studio commits each turn's edits when the turn ends, so the owner can revert a turn, and Save pushes them.",
    "- The owner sees your edits on the board beside this chat as soon as the turn ends: the page plays the working copy, and builds a changed parts file itself. Say what you changed, so they know what to try.",
    `- The one test over every project holds this one too: \`pnpm --filter @openseas/projects test\`. Run it after a change to the rules or the document. \`pnpm --filter @openseas/projects ready ${project}\` says what the project still lacks.`,
    "- A drawing is layers on a 24 unit square and a cue is voices in one key (`docs/BRAND.md` sections 3 and 8): both are data in `skin.json`, which the owner can also change in the Sprites and Sounds modes.",
    "- Each message ends with what the page knows: why the project cannot be played, if it cannot, and the last rounds played.",
    "- Be brief. The owner is tuning with one hand on the board.",
  ].join("\n");

/** What the agent is told beyond `CLAUDE.md` and the skills it loads from the worktree. */
export const STUDIO_PROMPT = (puzzle: string): string =>
  [
    `You are working inside the openseas puzzle studio, for the owner, on one puzzle: \`${puzzle}\`. Your working directory is this draft's own git worktree of the repository. Start any change to the puzzle with the \`puzzles\` skill.`,
    "",
    "How the studio works, and what it holds you to:",
    "- A number that has a control is changed with the `set_numbers` tool, never by editing the content file: every key under `config`, `roundSeconds`, `paceSeconds` and `thresholds`. The owner's controls move at once and the board deals on the new numbers. Save writes them into the content file later. `get_numbers` reads what the draft changes now.",
    "- Edit files only for what no control expresses: rules, board code, structural constants, strings, design files, guides.",
    `- You may write the puzzle's own files without asking: its engine, protocol schema, content, messages, board, design file, guide and studio page. A write anywhere else is refused by the studio. When one is, do not work around it: say which path you need and why, and stop there. The owner can allow that path for this draft, and you will be told.`,
    "- Do not commit, push, switch branches or open pull requests. The studio commits each turn's edits when the turn ends, so the owner can revert a turn, and Save pushes them.",
    "- The owner sees a code change only on the pull request's preview deploy, after Save: the board beside this chat runs the shipped build with the draft's numbers. Whenever you edit code, say so in your reply, so they know to Save and look there.",
    "- A puzzle's pieces are drawn in code, in the `pieces.ts` beside its renderer (`docs/BRAND.md`, ADR 0062): there are no sprites, no frames to generate and no take of a picture. A change to how a piece looks is an edit to that file, which the owner sees on the pull request's preview.",
    "- A puzzle's sounds are synthesized in code, each cue from its definition in `packages/boards/src/cues.ts`, in one key (`docs/BRAND.md` section 8, ADR 0062): there are no samples, no sound to generate and no take of one. That file is every puzzle's, so a change to how a cue sounds needs the owner to allow it; which cue a board plays, and when, is in the puzzle's own renderer. The owner hears a change on the pull request's preview, and its Sounds list plays each of the puzzle's cues.",
    "- Each message ends with the draft's numbers, what the current build refuses of them, and the last rounds played. Use them: \"that felt too easy\" has the rounds behind it.",
    "- Be brief. The owner is tuning with one hand on the board.",
  ].join("\n");
