import { useMemo, type Ref } from "react";
import type { Project } from "@openseas/projects";
import { SeatedChat, type ChatSeat } from "../service/ChatPanel.jsx";
import { listProjectChats, sendProjectChat } from "../service/client.js";
import type { ProjectHandle } from "./useProject.js";

/** What the browser remembers the open chat of a project by. A puzzle of the older page keeps its own. */
const OPEN_KEY = (project: string): string => `openseas.workspace.chat.${project}`;

/**
 * What the chat says otherwise on a project's page (ADR 0137): where the older page says a draft, this one has a
 * working copy, and where it says a puzzle's files, a project's folder.
 */
const WORDS: Readonly<Record<string, string>> = Object.fromEntries(
  ["list", "list_empty", "list_draft", "list_earlier", "delete_confirm", "carried", "waiting", "empty", "busy", "ask_pending", "ask_allowed", "allow", "committed", "spend", "turn_failed_worktree"].map((k) => [`studio.chat.${k}`, `workspace.chat.${k}`]),
);

/**
 * The chat on a project's page (ADR 0137): the older page's chat, sat on the project's working copy. A message
 * makes the working copy if there is none, as an edit does; the agent writes in the project's folder, and when
 * its turn ends the page reads the working copy again, so the board and every panel show what it wrote.
 */
export function ProjectChat({ project, handle, at }: { project: Project; handle: ProjectHandle; at?: Ref<HTMLElement> }) {
  const id = project.id;
  // What the page knows and the service cannot: why the project does not play here.
  const refusals = useMemo(() => [...project.invalid, ...(project.boardProblem ? [project.boardProblem] : [])].map((r) => r.slice(0, 300)).slice(0, 16), [project.invalid, project.boardProblem]);
  const seat: ChatSeat = {
    id,
    kept: OPEN_KEY(id),
    ready: true,
    canChat: true,
    home: undefined,
    settled: handle.state !== "saving",
    list: () => listProjectChats(id),
    send: (message) => sendProjectChat(id, { ...message, rounds: [], refusals }),
    turned: () => void handle.refresh(),
    words: WORDS,
  };
  return (
    <aside ref={at} className="studio-rest st" data-testid="ws-chat">
      <SeatedChat seat={seat} />
    </aside>
  );
}
