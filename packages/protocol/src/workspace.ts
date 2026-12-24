import { z } from "zod";
import { CueDataSchema, DrawingSchema, LayerSchema } from "./look.js";

// The puzzle workspace (ADR 0102): a project is one puzzle in one folder, `puzzles/<id>/`, and a person's
// work on it is a working copy, a branch of the repository that is theirs for that project.

/** A project's id: its folder's name and its address. */
export const ProjectIdSchema = z.string().regex(/^[a-z][a-z0-9-]{1,31}$/, "a lower-case word of 2 to 32 letters, digits and dashes");
export type ProjectId = z.infer<typeof ProjectIdSchema>;

/** The files a project folder may hold, by their fixed names. */
export const PROJECT_FILES = ["puzzle.json", "parts.ts", "board.ts", "skin.json", "words.json", "witness.json", "scenarios.json", "design.md"] as const;
export const ProjectFileSchema = z.enum(PROJECT_FILES);
export type ProjectFile = z.infer<typeof ProjectFileSchema>;

/**
 * The files the workspace writes: the data files its controls write, and the parts file and the board file,
 * which its code editor writes (ADR 0105, ADR 0109). A project need not hold a board file. The design file is prose a person or the agent writes.
 * `scenarios.json` holds the scenarios saved from the studio's timeline (ADR 0147 decision 14): a project may have one, and it is no part of valid.
 */
export const WRITABLE_FILES = ["puzzle.json", "parts.ts", "board.ts", "skin.json", "words.json", "witness.json", "scenarios.json"] as const satisfies readonly ProjectFile[];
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
/**
 * A terrain's look (ADR 0107, ADR 0111): a wash of its tint, and what tells it from other ground without colour,
 * an edge where it meets other ground or a drawing on the cell, under any piece.
 */
export const TerrainLookSchema = z.object({ tint: z.string().max(24), edge: z.string().max(24).optional(), drawing: DrawingSchema.optional() });
export type TerrainLook = z.infer<typeof TerrainLookSchema>;

/** A cue's name in a skin: a word, as a cue's is in the game's own files. */
export const SkinCueNameSchema = z.string().regex(/^[a-z][a-zA-Z0-9]*$/).max(32);

const SkinFieldSchema = z.string().regex(/^[a-z][a-zA-Z0-9_]*$/).max(48);
const SkinColourSchema = z.string().regex(/^[a-z][a-z0-9-]*$/).max(32);
/**
 * A mark a skin draws while an event plays (DOMAIN.md, "The skin's motion"): a ring at a place field of the event,
 * or at each of its places, or a line through a places field, in order. Its colour is one of the theme's, amber
 * where it names none.
 */
export const SkinMarkSchema = z.union([
  z.object({ ring: SkinFieldSchema, color: SkinColourSchema.optional() }).strict(),
  z.object({ line: SkinFieldSchema, color: SkinColourSchema.optional() }).strict(),
]);
export type SkinMark = z.infer<typeof SkinMarkSchema>;
/**
 * What a skin plays for one event (DOMAIN.md, "The skin"), as far as a board plays it today (ADR 0136, ADR 0176):
 * the cues it sounds, by their names in the skin, which may be none; the marks it draws from the event's own
 * places; and the place field its points rise from.
 */
export const SkinEventSchema = z.object({ cues: z.array(SkinCueNameSchema).max(4), marks: z.array(SkinMarkSchema).min(1).max(4).optional(), points: SkinFieldSchema.optional() });
export type SkinEvent = z.infer<typeof SkinEventSchema>;

/** The moments a host plays around a round, which a skin voices beside the puzzle's own events. */
export const HOST_MOMENTS = ["start", "end"] as const;

const EaseSchema = z.enum(["linear", "in", "out", "in-out"]);
const MsSchema = z.number().int().min(0).max(5000);
/** How one board change plays: how long, how it eases, and, for a piece that leaves, whether it shrinks or fades. */
export const ChangeMotionSchema = z.object({ ms: MsSchema, ease: EaseSchema.optional(), as: z.enum(["shrink", "fade"]).optional() });
/** The beat's pulse: how long it lasts, the theme's colour it pulses in, and how strong it is from the smallest moment to the biggest. */
export const SkinBeatSchema = z.object({
  ms: MsSchema,
  color: SkinColourSchema,
  strength: z.object({ from: z.number().min(0).max(1), to: z.number().min(0).max(1) }).refine((s) => s.to >= s.from, "a beat is no weaker for a bigger moment").optional(),
});
/**
 * A skin's motion (DOMAIN.md, "The skin's motion"), as far as a board plays it today (ADR 0110, ADR 0176): how each
 * board change plays, where it differs from the theme's; the stagger between the places of one event; the beat's
 * pulse; and the lengths a board file plays its own motion by, each by a name. A board file types no length.
 */
export const SkinMotionSchema = z.object({
  changes: z.object({ arrive: ChangeMotionSchema, leave: ChangeMotionSchema, travel: ChangeMotionSchema, change: ChangeMotionSchema }).partial().optional(),
  stagger: MsSchema.optional(),
  beat: SkinBeatSchema.optional(),
  lengths: z.record(z.string().regex(/^[a-z][a-zA-Z0-9]*$/).max(32), MsSchema).optional(),
});
export type SkinMotion = z.infer<typeof SkinMotionSchema>;

/**
 * A piece's drawing in a project's skin. One whose piece shows a count (DOMAIN.md, "The skin") has a `count`: a
 * mark painted once for each one counted, the marks `step` apart and centred on where the mark is drawn.
 */
export const PieceDrawingSchema = DrawingSchema.extend({ count: z.object({ layer: LayerSchema, step: z.number().min(0).max(48) }).optional() });

export const ProjectSkinSchema = z.object({
  theme: z.string().regex(/^[a-z][a-z0-9-]*$/).max(32),
  pieces: z.record(z.string().regex(/^[a-z][a-zA-Z0-9_-]*$/).max(48), PieceDrawingSchema),
  /** Each terrain's look, by the terrain's id, or by `<terrain>-<state>` for a state of its own. A state's id may hold an underscore, so a key may. */
  terrain: z.record(z.string().regex(/^[a-z][a-zA-Z0-9_-]*$/).max(48), TerrainLookSchema).optional(),
  /** The skin's own copy of every cue it plays, by its name (ADR 0136). A skin with none is silent. */
  cues: z.record(SkinCueNameSchema, CueDataSchema).optional(),
  /** What each event plays, by the event's id, or `start` or `end` for the host's moments around a round. */
  events: z.record(z.string().regex(/^[a-z][a-zA-Z0-9_-]*$/).max(48), SkinEventSchema).optional(),
  motion: SkinMotionSchema.optional(),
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
