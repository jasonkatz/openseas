import { z } from "zod";
import { BattleConfigSchema, BattleMoveSchema } from "./battle.js";
import { ProjectEntrySchema, ProjectSettingsSchema } from "./project.js";
import { PlatingConfigSchema, PlatingMoveSchema } from "./plating.js";
import type { PuzzleIdWire } from "./common.js";
import { GunneryConfigSchema, GunneryMoveSchema } from "./gunnery.js";
import { NavigationConfigSchema, NavigationMoveSchema } from "./navigation.js";
import { EnginesConfigSchema, EnginesMoveSchema } from "./engines.js";
import { SwordfightConfigSchema, SwordfightMoveSchema } from "./swordfight.js";
import { SalvageConfigSchema, SalvageMoveSchema } from "./salvage.js";
import { OverloadConfigSchema, OverloadMoveSchema } from "./overload.js";
import { DeflectorsConfigSchema, DeflectorsMoveSchema } from "./deflectors.js";
import { ReactorConfigSchema, ReactorMoveSchema } from "./reactor.js";
import { ScannerConfigSchema, ScannerMoveSchema } from "./scanner.js";
import { TugConfigSchema, TugMoveSchema } from "./tug.js";
import { RacksConfigSchema, RacksMoveSchema } from "./racks.js";
import { CuttingConfigSchema, CuttingMoveSchema } from "./cutting.js";
import { TractorConfigSchema, TractorMoveSchema } from "./tractor.js";
import { RefiningConfigSchema, RefiningMoveSchema } from "./refining.js";
import { FreefallConfigSchema, FreefallMoveSchema } from "./freefall.js";
import { ShowdownConfigSchema, ShowdownMoveSchema } from "./showdown.js";
import { ForgingConfigSchema, ForgingMoveSchema } from "./forging.js";
import { AssemblyConfigSchema, AssemblyMoveSchema } from "./assembly.js";
import { PactConfigSchema, PactMoveSchema } from "./pact.js";
import { PouringConfigSchema, PouringMoveSchema } from "./pouring.js";

/**
 * Per-puzzle wire schemas. The server validates a move against the schema of the session's puzzle,
 * so a Cooling swap sent to an Engines round is rejected as an illegal move, not accepted as junk.
 */
export const PUZZLE_MOVE_SCHEMAS = {
  cooling: ProjectEntrySchema,
  engines: EnginesMoveSchema,
  plating: PlatingMoveSchema,
  gunnery: GunneryMoveSchema,
  navigation: NavigationMoveSchema,
  battle: BattleMoveSchema,
  swordfight: SwordfightMoveSchema,
  salvage: SalvageMoveSchema,
  overload: OverloadMoveSchema,
  deflectors: DeflectorsMoveSchema,
  reactor: ReactorMoveSchema,
  scanner: ScannerMoveSchema,
  tug: TugMoveSchema,
  racks: RacksMoveSchema,
  cutting: CuttingMoveSchema,
  tractor: TractorMoveSchema,
  refining: RefiningMoveSchema,
  freefall: FreefallMoveSchema,
  showdown: ShowdownMoveSchema,
  forging: ForgingMoveSchema,
  assembly: AssemblyMoveSchema,
  pact: PactMoveSchema,
  pouring: PouringMoveSchema,
} as const satisfies Record<PuzzleIdWire, z.ZodType>;

export const PUZZLE_CONFIG_SCHEMAS = {
  cooling: ProjectSettingsSchema,
  engines: EnginesConfigSchema,
  plating: PlatingConfigSchema,
  gunnery: GunneryConfigSchema,
  navigation: NavigationConfigSchema,
  battle: BattleConfigSchema,
  swordfight: SwordfightConfigSchema,
  salvage: SalvageConfigSchema,
  overload: OverloadConfigSchema,
  deflectors: DeflectorsConfigSchema,
  reactor: ReactorConfigSchema,
  scanner: ScannerConfigSchema,
  tug: TugConfigSchema,
  racks: RacksConfigSchema,
  cutting: CuttingConfigSchema,
  tractor: TractorConfigSchema,
  refining: RefiningConfigSchema,
  freefall: FreefallConfigSchema,
  showdown: ShowdownConfigSchema,
  forging: ForgingConfigSchema,
  assembly: AssemblyConfigSchema,
  pact: PactConfigSchema,
  pouring: PouringConfigSchema,
} as const satisfies Record<PuzzleIdWire, z.ZodType>;

/** Every puzzle's move shapes, for consumers that want the union type. Not used on the wire (see ws.ts). */
export const AnyMoveSchema = z.union([
  ProjectEntrySchema,
  EnginesMoveSchema,
  PlatingMoveSchema,
  GunneryMoveSchema,
  NavigationMoveSchema,
  BattleMoveSchema,
  SwordfightMoveSchema,
  SalvageMoveSchema,
  OverloadMoveSchema,
  DeflectorsMoveSchema,
  ReactorMoveSchema,
  ScannerMoveSchema,
  TugMoveSchema,
  RacksMoveSchema,
  CuttingMoveSchema,
  TractorMoveSchema,
  RefiningMoveSchema,
  FreefallMoveSchema,
  ShowdownMoveSchema,
  ForgingMoveSchema,
  AssemblyMoveSchema,
  PactMoveSchema,
  PouringMoveSchema,
]);
export type AnyMoveWire = z.infer<typeof AnyMoveSchema>;

export type MoveWireFor<P extends PuzzleIdWire> = z.infer<(typeof PUZZLE_MOVE_SCHEMAS)[P]>;
export type ConfigWireFor<P extends PuzzleIdWire> = z.infer<(typeof PUZZLE_CONFIG_SCHEMAS)[P]>;

export function parseMoveFor<P extends PuzzleIdWire>(puzzle: P, raw: unknown): MoveWireFor<P> | null {
  const r = PUZZLE_MOVE_SCHEMAS[puzzle].safeParse(raw);
  return r.success ? (r.data as MoveWireFor<P>) : null;
}
