import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Something shown over the whole page until it is answered or left: a press outside it or Escape shuts it.
 * It stands outside the page it was opened from, so no bar or panel clips it.
 */
export function Over({ label, onClose, top = false, testId, children }: { label: string; onClose(): void; top?: boolean; testId: string; children: ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);
  return createPortal(
    <div className={`ws-over st${top ? " is-top" : ""}`} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ws-over-box" role="dialog" aria-modal="true" aria-label={label} data-testid={testId}>
        {children}
      </div>
    </div>,
    document.body,
  );
}
