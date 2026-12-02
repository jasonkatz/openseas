import type { ReactNode } from "react";
import { ModeIcon } from "../studio/icons.jsx";
import type { WorkspaceMode } from "./modes.js";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The marks of the modes the older page has none for: the bench, a book of rules, a piece on its board, and a tick. */
const OWN: Readonly<Record<"play" | "rules" | "board" | "checks", ReactNode>> = {
  // The bench: a board, and its timeline under it.
  play: (
    <>
      <rect x="5" y="3.5" width="14" height="11" rx="2.5" {...stroke} />
      <path d="M4 19.5h16M9 17.5v4" {...stroke} />
    </>
  ),
  rules: <path d="M6 4h11a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2zM6 18a2 2 0 0 1 2-2h11M10 8h5M10 11.5h5" {...stroke} />,
  board: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3.5" {...stroke} />
      <path d="M12 8l4 4-4 4-4-4z" {...stroke} />
    </>
  ),
  checks: (
    <>
      <circle cx="12" cy="12" r="8" {...stroke} />
      <path d="M8.6 12.3l2.3 2.3 4.5-4.9" {...stroke} />
    </>
  ),
};

/** A workspace mode's mark on the rail. A mode the older page has too wears that page's mark. */
export function WorkspaceIcon({ mode, size = 18 }: { mode: WorkspaceMode; size?: number }) {
  if (mode !== "play" && mode !== "rules" && mode !== "board" && mode !== "checks") return <ModeIcon mode={mode} size={size} />;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      {OWN[mode]}
    </svg>
  );
}

/** The transport's hint: a lamp. */
export function HintIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z" {...stroke} />
    </svg>
  );
}
