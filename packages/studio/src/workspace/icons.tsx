import type { ReactNode } from "react";
import type { Chapter, SkinPart } from "./modes.js";

/** The marks of the rail and of a chapter's head, as the studio's design canvas draws them: 24 units, a stroke of 1.8. */
const MARKS: Readonly<Record<Chapter | SkinPart | "parts.ts" | "board.ts" | "widen" | "narrow" | "close", ReactNode>> = {
  round: <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2" />,
  board: <path d="M4 4h16v16H4zM4 12h16M12 4v16" />,
  deal: <path d="M4 8h11v12H4zM8 8V4h12v12h-5" />,
  scoring: <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6" />,
  judgement: <path d="M5 20v-6h3v6zM10.5 20V9h3v11zM16 20V4h3v16zM4 20h16" />,
  skin: <path d="M4 5h16v14H4zM4 16l5-4 4 3 3-2 4 3M9 9h.01" />,
  code: <path d="M9 8l-4 4 4 4M15 8l4 4-4 4" />,
  files: <path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" />,
  drawings: <path d="M4 14h7v7H4zM17.5 3a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM7.5 3L11 10H4z" />,
  sounds: <path d="M2 12h2M6 8v8M10 4v16M14 8v8M18 6v12M22 12h-2" />,
  words: <path d="M4 7V5h16v2M9 19h6M12 5v14" />,
  motion: <path d="M3 8h10M3 16h7M17 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM14 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM19.5 8H21M16.5 16H21" />,
  "parts.ts": <path d="M6 4h11a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2zM6 18a2 2 0 0 1 2-2h11M10 8h5M10 11.5h5" />,
  "board.ts": <path d="M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16" />,
  widen: <path d="M14 4h6v6M20 4l-6 6M10 20H4v-6M4 20l6-6" />,
  narrow: <path d="M20 4l-6 6M14 5v5h5M4 20l6-6M5 14h5v5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
};
export type WorkspaceMark = keyof typeof MARKS;

/** One of the page's own marks. */
export function WorkspaceIcon({ mark, size = 18 }: { mark: WorkspaceMark; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {MARKS[mark]}
    </svg>
  );
}
