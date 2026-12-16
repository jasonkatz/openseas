import { useMemo, useState } from "react";
import { t } from "@openseas/boards";
import { Link, useRoute } from "../router.jsx";
import { useProjectNames } from "./names.js";
import { Over } from "./Over.jsx";

const SHOWN = 7;
const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/**
 * Another project, by name (ADR 0172): typed, picked with the arrows and opened with Enter. It stands in for the list
 * of every project a project's menu once held: the person's own copies first, then what the typing finds.
 */
export function Switcher({ current, onClose }: { current: string; onClose(): void }) {
  const { navigate } = useRoute();
  const names = useProjectNames();
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    const found = names.filter((n) => n.id !== current && (q === "" || n.name.toLowerCase().includes(q) || n.id.includes(q)));
    // A name that starts with what was typed comes before one that only holds it, and a project of yours before the rest.
    const rank = (n: (typeof names)[number]): number => (q !== "" && n.name.toLowerCase().startsWith(q) ? 0 : 2) + (n.yours ? 0 : 1);
    return [...found].sort((a, b) => rank(a) - rank(b)).slice(0, SHOWN);
  }, [names, query, current]);
  const on = Math.min(at, hits.length - 1);
  const open = (id: string): void => {
    onClose();
    navigate(`/projects/${id}`);
  };
  return (
    <Over label={t("workspace.switch")} onClose={onClose} top testId="ws-switch">
      <label className="ws-switch-find">
        <svg viewBox="0 0 24 24" width={17} height={17} aria-hidden="true">
          <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" {...stroke} />
        </svg>
        <input
          type="text"
          value={query}
          autoFocus
          spellCheck={false}
          aria-label={t("workspace.switch_name")}
          placeholder={t("workspace.switch_name")}
          onChange={(e) => {
            setQuery(e.target.value);
            setAt(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setAt(Math.max(0, Math.min(hits.length - 1, on + (e.key === "ArrowDown" ? 1 : -1))));
            } else if (e.key === "Enter" && hits[on]) open(hits[on].id);
          }}
          data-testid="ws-switch-name"
        />
      </label>
      <nav className="ws-switch-list" aria-label={t("workspace.projects")}>
        {hits.map((n, i) => (
          <Link key={n.id} to={`/projects/${n.id}`} className="ws-switch-row" aria-current={i === on ? "true" : undefined} onClick={onClose} onPointerMove={() => setAt(i)} data-testid={`ws-goto-${n.id}`}>
            <span className="ws-switch-n">{n.name}</span>
            {n.unsaved > 0 && <span className="ws-waiting">{t("workspace.home.unsaved", { n: String(n.unsaved) })}</span>}
            {i === on && <span className="ws-switch-key">{t("workspace.switch_enter")}</span>}
          </Link>
        ))}
        {hits.length === 0 && <p className="ws-switch-none">{t("workspace.switch_none")}</p>}
      </nav>
      <Link to="/" className="ws-switch-all" onClick={onClose} data-testid="ws-switch-home">
        {t("workspace.back")}
      </Link>
    </Over>
  );
}
