import { z } from "zod";
import { CueDataSchema, DrawingSchema } from "./look.js";

// The puzzle workspace (ADR 0102): a project is one puzzle in one folder, `puzzles/<id>/`, and a person's
// work on it is a working copy, a branch of the repository that is theirs for that project.

/** A project's id: its folder's name and its address. */
export const ProjectIdSchema = z.string().regex(/^[a-z][a-z0-9-]{1,31}$/, "a lower-case word of 2 to 32 letters, digits and dashes");
export type ProjectId = z.infer<typeof ProjectIdSchema>;

/** The files a project folder may hold, by their fixed names. */
export const PROJECT_FILES = ["puzzle.json", "parts.ts", "skin.json", "words.json", "witness.json", "design.md"] as const;
export const ProjectFileSchema = z.enum(PROJECT_FILES);
export type ProjectFile = z.infer<typeof ProjectFileSchema>;

/**
 * The files the workspace writes: the data files its controls write, and the parts file, which its code
 * editor writes (ADR 0105). The design file is prose a person or the agent writes.
 */
export const WRITABLE_FILES = ["puzzle.json", "parts.ts", "skin.json", "words.json", "witness.json"] as const satisfies readonly ProjectFile[];
export const WritableFileSchema = z.enum(WRITABLE_FILES);
export type WritableFile = z.infer<typeof WritableFileSchema>;

/**
 * A project's skin: the theme it reads, and a drawing for each piece. A piece of a family is drawn
 * once for each kind, keyed `<piece>-<kind>`; a piece with named states once for each, `<piece>-<state>`;
 * any other piece once, by its id.
 */
/**
 * How a terrain looks (ADR 0107): a flat wash of one of the theme's colours over each of its cells, and a hairline
 * in a colour where it meets a cell of other terrain. The board decides how strong the wash is.
 */
export const TerrainLookSchema = z.object({ tint: z.string().max(24), edge: z.string().max(24).optional() });
export type TerrainLook = z.infer<typeof TerrainLookSchema>;

/** A cue's name in a skin: a word, as a cue's is in the game's own files. */
export const SkinCueNameSchema = z.string().regex(/^[a-z][a-zA-Z0-9]*$/).max(32);

/**
 * What a skin plays for one event (DOMAIN.md, "The skin"), as far as a board plays it today (ADR 0136): the cues
 * it sounds, by their names in the skin, which may be none.
 */
export const SkinEventSchema = z.object({ cues: z.array(SkinCueNameSchema).max(4) });
export type SkinEvent = z.infer<typeof SkinEventSchema>;

/** The moments a host plays around a round, which a skin voices beside the puzzle's own events. */
export const HOST_MOMENTS = ["start", "end"] as const;

export const ProjectSkinSchema = z.object({
  theme: z.string().regex(/^[a-z][a-z0-9-]*$/).max(32),
  pieces: z.record(z.string().regex(/^[a-z][a-zA-Z0-9-]*$/).max(48), DrawingSchema),
  /** Each terrain's look, by the terrain's id, or by `<terrain>-<state>` for a state of its own. */
  terrain: z.record(z.string().regex(/^[a-z][a-zA-Z0-9-]*$/).max(48), TerrainLookSchema).optional(),
  /** The skin's own copy of every cue it plays, by its name (ADR 0136). A skin with none is silent. */
  cues: z.record(SkinCueNameSchema, CueDataSchema).optional(),
  /** What each event plays, by the event's id, or `start` or `end` for the host's moments around a round. */
  events: z.record(z.string().regex(/^[a-z][a-zA-Z0-9_-]*$/).max(48), SkinEventSchema).optional(),
});
export type ProjectSkin = z.infer<typeof ProjectSkinSchema>;

/** A project's words: a string for each text key its document declares. */
export const ProjectWordsSchema = z.record(z.string().max(80), z.string().max(2000));
export type ProjectWords = z.infer<typeof ProjectWordsSchema>;

/** The biggest file a control may write. */
export const PROJECT_FILE_MAX = 512 * 1024;

export const PullRefSchema = z.object({ number: z.number().int().positive(), url: z.string().url() });
export type PullRef = z.infer<typeof PullRefSchema>;

/** A person's working copy of one project, as the service gives it: every file of the folder as text. */
export const WorkingCopySchema = z.object({
  project: ProjectIdSchema,
  branch: z.string(),
  files: z.record(z.string(), z.string()),
  /** The project it was copied from, when it began as a copy under a new id. */
  from: ProjectIdSchema.nullable(),
  /** Its pull request, once Save has opened one. */
  pull: PullRefSchema.nullable(),
  /** Commits made since the last Save: its edits not yet in the pull request. */
  unsaved: z.number().int().nonnegative(),
});
export type WorkingCopy = z.infer<typeof WorkingCopySchema>;
export const WorkingCopyListSchema = z.object({ copies: z.array(WorkingCopySchema) });

/** `from` begins a new project as a copy of another, or of the stock starter, under `project` as its id. Without it, the project must already exist. */
export const OpenWorkingCopySchema = z.object({ project: ProjectIdSchema, from: z.union([ProjectIdSchema, z.literal("starter")]).optional() });
export type OpenWorkingCopy = z.infer<typeof OpenWorkingCopySchema>;

/** One control's edit: the whole new text of one file, and a line saying what changed, for its commit. */
export const WriteProjectFileSchema = z.object({ text: z.string().max(PROJECT_FILE_MAX), summary: z.string().max(200).optional() });
export type WriteProjectFile = z.infer<typeof WriteProjectFileSchema>;
