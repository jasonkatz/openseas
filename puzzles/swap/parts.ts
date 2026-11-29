// Swap's rules: three stock parts and nothing of its own. Every number and every declared thing is in
// puzzle.json, and only there.
import { lines, refill, rules, swap } from "@openseas/puzzle";
import document from "./puzzle.json" with { type: "json" };

export default rules(document, [swap(), lines(), refill()]);
