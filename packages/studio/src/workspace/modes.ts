/** The modes of a project's page (ADR 0102). Sprites and Sounds edit the project's skin (ADR 0136). */
export const WORKSPACE_MODES = ["play", "setup", "tuning", "scoring", "sprites", "sounds", "text", "rules", "code", "ready"] as const;
export type WorkspaceMode = (typeof WORKSPACE_MODES)[number];

/** The rail, top to bottom, as the older page lays its own out (ADR 0108): a null is the gap between its clusters. */
export const WORKSPACE_RAIL: readonly (WorkspaceMode | null)[] = ["play", null, "setup", "tuning", "scoring", null, "sprites", "sounds", "text", null, "rules", "code", "ready"];

/** The modes an invalid project still opens: what is wrong with it, and where to fix its code. */
export const OPEN_WHEN_INVALID: readonly WorkspaceMode[] = ["rules", "code", "ready"];

/** The modes whose panel can open wide over the middle, the board beside it, as the older page's do (ADR 0068): the two with a stage of their own. */
export const WIDENS: readonly WorkspaceMode[] = ["sprites", "sounds"];
