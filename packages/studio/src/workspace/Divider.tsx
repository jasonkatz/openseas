import { type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { t } from "@openseas/boards";

const WIDTH_KEY = "openseas.workspace.code-width";
const MIN_WIDTH = 380;
/** The board keeps this much beside the panel, whatever is dragged. */
const STAGE_MIN = 340;

/** The width the edge was last left at, as the page's grid reads it; undefined where it was never dragged. */
export function keptWidth(): string | undefined {
  try {
    return window.localStorage.getItem(WIDTH_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * The edge between a panel opened over the middle and the board beside it (ADR 0135, ADR 0138): dragged, or
 * moved by the arrow keys, and put back by two presses. One width for every mode that opens so, kept in the
 * browser, so the board stands still as the rail is turned from the code to a drawing.
 */
export function Divider({ panel }: { panel: HTMLElement }) {
  const page = panel.closest<HTMLElement>(".ws-studio");
  const set = (width: number | null): void => {
    if (!page) return;
    if (width === null) page.style.removeProperty("--ws-code-w");
    else page.style.setProperty("--ws-code-w", `${Math.round(Math.max(MIN_WIDTH, Math.min(width, page.clientWidth - STAGE_MIN)))}px`);
    try {
      const kept = page.style.getPropertyValue("--ws-code-w");
      if (kept) window.localStorage.setItem(WIDTH_KEY, kept);
      else window.localStorage.removeItem(WIDTH_KEY);
    } catch {
      /* private mode: the width lasts as long as the page */
    }
  };
  const drag = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.buttons !== 1 || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    set(e.clientX - panel.getBoundingClientRect().left);
  };
  const keys = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    set(panel.getBoundingClientRect().width + (e.key === "ArrowLeft" ? -32 : 32));
  };
  return (
    <div
      className="ws-code-divider"
      role="separator"
      aria-orientation="vertical"
      aria-label={t("workspace.code_resize")}
      title={t("workspace.code_resize")}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={drag}
      onDoubleClick={() => set(null)}
      onKeyDown={keys}
      data-testid="code-divider"
    />
  );
}
