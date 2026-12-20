import { useState } from "react";
import { t } from "@openseas/boards";
import { STARTER } from "@openseas/projects";
import { ProjectIdSchema } from "@openseas/protocol";
import { useRoute } from "../router.jsx";
import { keepCopy } from "./copies.js";
import { Over } from "./Over.jsx";
import { openCopy } from "./service.js";

/** New and Duplicate are one action with a different source: a copy under a new id, on a working copy of its own. */
export function NewProject({ sources, from, onClose }: { sources: readonly { id: string; name: string }[]; from: string; onClose(): void }) {
  const { navigate } = useRoute();
  const [id, setId] = useState("");
  const [source, setSource] = useState(from);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const valid = ProjectIdSchema.safeParse(id).success;
  const taken = sources.some((s) => s.id === id) || id === STARTER;
  const create = async (): Promise<void> => {
    setBusy(true);
    const made = await openCopy({ project: id, from: source });
    setBusy(false);
    if (typeof made === "string") return setError(t(`workspace.new_failed.${made}`));
    keepCopy(made);
    onClose();
    navigate(`/projects/${made.project}`);
  };
  return (
    <Over label={t("workspace.new")} onClose={onClose} testId="ws-new-form">
      <form
        className="ws-new"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !taken && !busy) void create();
        }}
      >
        <h2 className="ws-over-h">{t("workspace.new")}</h2>
        <label className="ws-field">
          <span>{t("workspace.new_id")}</span>
          <input type="text" className="mono" value={id} autoFocus spellCheck={false} autoCapitalize="none" onChange={(e) => setId(e.target.value.trim())} placeholder="my-puzzle" data-testid="ws-new-id" />
          <span className={id && (!valid || taken) ? "tune-refusal" : "panel-note"}>{id && !valid ? t("workspace.new_id_bad") : taken ? t("workspace.new_id_taken") : t("workspace.new_id_note")}</span>
        </label>
        <label className="ws-field">
          <span>{t("workspace.new_from")}</span>
          <select value={source} onChange={(e) => setSource(e.target.value)} data-testid="ws-new-from">
            <option value={STARTER}>{t("workspace.starter")}</option>
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        {error && (
          <p className="tune-refusal" data-testid="ws-new-error">
            {error}
          </p>
        )}
        <div className="ws-over-acts">
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            {t("workspace.cancel")}
          </button>
          <button type="submit" className="btn btn-brass" disabled={!valid || taken || busy} data-testid="ws-new-create">
            {t("workspace.new_create")}
          </button>
        </div>
      </form>
    </Over>
  );
}
