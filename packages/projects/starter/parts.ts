// The stock starter's rules: three stock parts. A new project copied from it begins here, and its own
// rules are written in this file. Every number and every declared thing is in puzzle.json, and only there.
import { lines, refill, rules, swap } from "@openseas/puzzle";
import document from "./puzzle.json" with { type: "json" };

export default rules(document, [swap(), lines(), refill()]);
