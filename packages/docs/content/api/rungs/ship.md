The rungs are about reaching a round you can play, quickly. A puzzle that plays is valid, and there is no state past valid: nothing is asked of it later in one place. What it may leave out is said key by key.

## Valid, and what a round is without

| Left out | What a round is without it |
|---|---|
| Tier starts | Scored and never judged. A host that judges every round, as the game does, deals no such puzzle. See [`evaluation`](/reference/puzzle#evaluation) |
| The moment | Played with no beat. See [`moment`](/reference/puzzle#moment) |
| A fallback for a check | Refused at the start when luck fails every try. See [`onFallback`](/reference/hooks#onfallback) |
| More than one stage | Met whole from the first round. See [`ladder`](/reference/puzzle#ladder) |

The seven lines of the [quickstart](/guides/quickstart) are valid.

## What a project is held to

A project is also held to missing nothing a player would see or a change could quietly move: a drawing and a silhouette for every piece, a cue for every cue an event names, a text for every key, what each text key is for, a board file that draws, and witness rounds that still replay. One test holds every folder to that, and one command says it for a single project, a line for each thing.

```sh
pnpm --filter @openseas/projects check swap
```

```text
swap is valid, and lacks nothing.
```

[What a puzzle is held to](/domain/documents#what-a-puzzle-is-held-to) lists every condition.

## Tiers and the moment

Both are data, written where the puzzle is.

```ts title=paths.puzzle.ts
export default puzzle("paths", {
  // ...
  evaluation: { tierStarts: { steady: 850, sharp: 2450, masterful: 4800, legendary: 8400 }, paceWindowSeconds: 10 },
  moment: { event: "loop", when: "prizes > 0", size: "prizes", most: "maxPrizes" },
});
```

With tier starts a round is judged: `read(round).tier` is the tier its score stands in, from `green` to `legendary`. Without them it is `null`.

## Witness rounds

A witness round is a recorded round: the version it was recorded on, its seed, stage, settings and log, and the read it gave. Played again, it must give the same read, and it replays only within its major. A puzzle keeps its witness rounds in a file beside its source.

```sh
pnpm --filter @openseas/puzzle witness paths.puzzle.ts
```

```text
paths: recorded 4 witness rounds in paths.witness.json
  paths: 79 moves, score 711, green
  streak: 79 moves, score 711, green
  loops: 79 moves, score 711, green
  full: 79 moves, score 1041, steady
```

The command plays one round at each stage with the puzzle's own hint. They are rounds to hold the puzzle to, not good ones, and rounds people played can be kept in the same file. A witness holds the settings it was played with, so tuning a number moves none. A change to a rule or to the scoring does, and `witnessProblems(puzzle, witnesses)` names the round and what moved:

```text
  - the witness round on seed witness-paths at stage paths no longer gives the read recorded for it: score changed (the score was 711 and is 237)
```

## Promote

```sh
pnpm --filter @openseas/puzzle promote paths.puzzle.ts
```

Before promotion, your code is the puzzle's source, written as briefly as its defaults allow. Promotion writes the whole document to `paths.puzzle.json`, once, with the witness rounds beside it. It refuses a puzzle whose witness rounds no longer replay, and one that is already promoted. From then on that file is the only place the puzzle's numbers and declarations are, and the code shrinks to its parts and your own hooks.

```ts title=swap.puzzle.ts
// After promotion. Every number is now in swap.puzzle.json.
import { rules, swap, lines, refill } from "@openseas/puzzle";
import document from "./swap.puzzle.json" with { type: "json" };

export default rules(document, [swap(), lines(), refill()]);
```

`rules` gives what `puzzle` gave, so `start`, `play` and `read` do not change. The parts are listed in the order they are asked in. Each must find in the document everything it works, and what a part would have declared for itself is not read.

So for every puzzle a player can meet, only the document holds a number. A tuning panel edits that one file, and there is never a second copy to disagree with it. A number written in the code is refused when the puzzle is built: `lines(3)` is an error here, and `lines()` reads the setting.

Promotion allows the game to deal a puzzle. Giving it a place in a world is the world's own step.

## What stays the same

`expand` and `explain` work before and after. A promoted puzzle's document is what `expand` printed on the day it was promoted, and every [key of it](/reference/puzzle) is the reference's.
