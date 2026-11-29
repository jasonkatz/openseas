/** The modes of a project's page (ADR 0102). Sprites and Sounds join them when the skin's editors are made generic. */
export const WORKSPACE_MODES = ["play", "setup", "tuning", "scoring", "text", "rules", "code", "ready"] as const;
export type WorkspaceMode = (typeof WORKSPACE_MODES)[number];

/** The rail, top to bottom, as the older page lays its own out (ADR 0108): a null is the gap between its clusters. */
export const WORKSPACE_RAIL: readonly (WorkspaceMode | null)[] = ["play", null, "setup", "tuning", "scoring", null, "text", null, "rules", "code", "ready"];

/** The modes an invalid project still opens: what is wrong with it, and where to fix its code. */
export const OPEN_WHEN_INVALID: readonly WorkspaceMode[] = ["rules", "code", "ready"];
