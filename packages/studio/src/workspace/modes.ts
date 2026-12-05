/** The modes of a project's page (ADR 0102). Sprites and Sounds edit the project's skin (ADR 0136). Rating is a mode of its own, as on the older page (ADR 0069, ADR 0139). */
export const WORKSPACE_MODES = ["play", "setup", "tuning", "scoring", "rating", "sprites", "sounds", "text", "rules", "board"] as const;
export type WorkspaceMode = (typeof WORKSPACE_MODES)[number];

/** The rail, top to bottom, as the older page lays its own out (ADR 0108): a null is the gap between its clusters. */
export const WORKSPACE_RAIL: readonly (WorkspaceMode | null)[] = ["play", null, "setup", "tuning", "scoring", "rating", null, "sprites", "sounds", "text", null, "rules", "board"];

/** What the bench shows in the board's place (ADR 0146 decision 9): the board, Measure's runs (ADR 0153), or Checks (ADR 0151). */
export const FACES = ["board", "measure", "checks"] as const;
export type Face = (typeof FACES)[number];

/** The modes an invalid project still opens: what is wrong with it, and its two files of code, where it is put right. */
export const OPEN_WHEN_INVALID: readonly WorkspaceMode[] = ["play", "rules", "board"];

/**
 * The modes whose panel can open wide over the middle, the board beside it, as the older page's do (ADR 0068, ADR 0138):
 * every mode but Play, which has no panel, and the two that hold code, which are always over the middle.
 */
export const WIDENS: readonly WorkspaceMode[] = ["setup", "tuning", "scoring", "rating", "sprites", "sounds", "text"];

/** The modes whose panel has a search: the ones that are a list of numbers or of words. */
export const FINDS: readonly WorkspaceMode[] = ["setup", "tuning", "scoring", "rating", "text"];

/** The modes that are an editor over one of the project's files of code, with a preview of what it makes (ADR 0135). */
export const CODE_MODES = { rules: "parts.ts", board: "board.ts" } as const satisfies Partial<Record<WorkspaceMode, string>>;
export const isCodeMode = (mode: WorkspaceMode): mode is keyof typeof CODE_MODES => mode in CODE_MODES;
