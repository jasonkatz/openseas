// The puzzle engine, written in rungs (ADR 0092). Rung 0 is start, play and read. Rung 1 is puzzle(),
// the stock parts and expand. Everything here is pure: no clock, no random number, no I/O.
export * from "./types.js";
export { DOCUMENT, shapeProblems, type Infer, type Shape } from "./shape.js";
export * from "./loop.js";
export * from "./puzzle.js";
export * from "./stock.js";
export * from "./expand.js";
export * from "./witness.js";
export * from "./seen.js";
export * from "./when.js";
export { nextInt, seedFromString } from "./prng.js";
