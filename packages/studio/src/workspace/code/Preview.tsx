import { useMemo } from "react";
import { t } from "@openseas/boards";
import type { Project } from "@openseas/projects";
import type { CodeFile } from "./files.js";
import { BOARD_HOOKS, boardOutline, rulesOutline } from "./outline.js";

/**
 * The preview beside a file's editor (ADR 0135): what the file makes, as it was last built. For the rules, the
 * parts and which part answers each hook; for the board, its parts and the scene it lays out. A name is a way
 * into the file: pressing it finds it there.
 */
export function Preview({ project, file, stale, find }: { project: Project; file: CodeFile; stale: boolean; find(text: string): void }) {
  const rules = useMemo(() => (file === "parts.ts" ? rulesOutline(project) : null), [project, file]);
  const board = useMemo(() => (file === "board.ts" ? boardOutline(project) : null), [project, file]);
  return (
    <aside className="ws-code-preview" aria-label={t("workspace.code_preview")} data-testid="code-preview" data-stale={stale ? "" : undefined}>
      <header className="ws-code-preview-head">
        <h3 className="panel-cap">{t("workspace.code_preview")}</h3>
        <span className={`ws-code-preview-says${stale ? " is-stale" : ""}`}>{stale ? t("workspace.code_preview_stale") : t("workspace.code_preview_built")}</span>
      </header>
      {file === "parts.ts" &&
        (rules ? (
          <>
            <section>
              <h4>{t("workspace.parts")}</h4>
              <ol className="ws-outline" data-testid="rules-parts">
                {rules.parts.map((p) => (
                  <li key={p.name}>
                    <button type="button" className="ws-outline-name mono" onClick={() => find(p.name)}>
                      {p.name}
                    </button>
                    {p.rule && <span>{p.rule}</span>}
                  </li>
                ))}
              </ol>
            </section>
            <section>
              <h4>{t("workspace.hooks")}</h4>
              <dl className="ws-outline-hooks" data-testid="rules-hooks">
                {rules.hooks.map((h) => (
                  <div key={h.hook}>
                    <dt className="mono">{h.hook}</dt>
                    <dd>
                      <span className="mono">{h.parts}</span>
                      {h.merge && <em>{h.merge}</em>}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          </>
        ) : (
          <p className="ws-code-preview-none" data-testid="preview-none">
            {t("workspace.code_preview_none.parts")}
          </p>
        ))}
      {file === "board.ts" &&
        (board ? (
          <>
            <section>
              <h4>{board.own ? t("workspace.board_parts") : t("workspace.board_parts_stock")}</h4>
              <ol className="ws-outline" data-testid="board-parts">
                {board.parts.map((p) => (
                  <li key={p.name}>
                    <button type="button" className="ws-outline-name mono" onClick={() => find(p.name)}>
                      {p.name}
                    </button>
                    <span className="ws-outline-chips">
                      {BOARD_HOOKS.map((h) => (
                        <i key={h} className={`mono${p.hooks.includes(h) ? " is-on" : ""}`}>
                          {h}
                        </i>
                      ))}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
            <section>
              <h4>{t("workspace.board_scene")}</h4>
              {board.scene ? (
                <dl className="ws-outline-hooks" data-testid="board-scene">
                  <div>
                    <dt>{t("workspace.scene.sheet")}</dt>
                    <dd className="mono">{t("workspace.scene.size", { width: board.scene.width, height: board.scene.height })}</dd>
                  </div>
                  <div>
                    <dt>{t("workspace.scene.field")}</dt>
                    <dd className="mono">{board.scene.field ? t("workspace.scene.size", { width: board.scene.field.width, height: board.scene.field.height }) : t("workspace.scene.none")}</dd>
                  </div>
                  <div>
                    <dt>{t("workspace.scene.pieces")}</dt>
                    <dd className="mono">{board.scene.pieces}</dd>
                  </div>
                  {(["zones", "canvases", "readouts", "marks"] as const).map((kind) => (
                    <div key={kind}>
                      <dt>{t(`workspace.scene.${kind}`)}</dt>
                      <dd className="mono">{board.scene![kind].length > 0 ? board.scene![kind].join(", ") : t("workspace.scene.none")}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="ws-code-preview-none">{t("workspace.code_preview_none.scene")}</p>
              )}
            </section>
          </>
        ) : (
          <p className="ws-code-preview-none" data-testid="preview-none">
            {t("workspace.code_preview_none.board")}
          </p>
        ))}
    </aside>
  );
}
