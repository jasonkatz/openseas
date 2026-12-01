# 0144. A project's tier starts are set between three generic bots

Status: Accepted. Builds on ADR 0067 (the bot runner), ADR 0079 (tier starts raise a minor), ADR 0102 and
ADR 0143. Supersedes, for a project, rule 17 of the `puzzles` skill as it stood: thresholds tuned by hand,
a bot ladder being only a first guess.

## Context

Seventeen of twenty projects said no tier starts, so their rounds were scored and never judged. The three
that did, Cooling, Gunnery and Salvage, had them set by hand, and on Gunnery a simple bot reaches Legendary.

The bot runner could not help. It plays the hand-written engines, each taught to it by a file of its own
in `bots/src/games`, and no project had one.

The owner chose the rule: tier starts come from the bot ladder, set between the three bots every puzzle
gets.

## Decision

1. **A project is taught to the runner by its document and its rules alone.** `projectGame` in `bots`
   makes a `BotGame` of any project: a choice is one move the rules list, made every 1.5 seconds, the pace
   a witness round is played at. A round lasts its clock, or its budget of moves at that pace. Nothing is
   written for a puzzle.
2. **Three bots play it:** careless, which takes any listed move at random; one move, which takes the
   move that scores most now; and rollout, which tries the four best, plays each on three decisions twice
   on luck drawn afresh, and takes the best on average. Playing on, it weighs twelve moves taken at
   random, where the decision itself weighs all. Rollout looks less far than on a hand-written engine,
   since a project's round is played on the loop.
3. **The rule.** Over the same seeds, at the puzzle's defaults and on the whole puzzle:
   - Steady starts halfway from the careless bot's mean score to the one-move bot's;
   - Sharp starts at the one-move bot's mean;
   - Masterful starts at the rollout bot's mean;
   - Legendary starts a tenth above the best single round any of the three played.
   So play at random reads Green, and no bot reaches Legendary. A start past two hundred is written to
   the nearest ten.
4. **Where the bots do not come apart, no tier starts are set.** One move scoring no more than careless,
   or rollout no more than one move, is said in a line and left. It is a finding about the puzzle or about
   the bots, and no number answers it.
5. **One command.** `pnpm --filter @openseas/bots starts <id|all> [--seeds 12] [--write]` prints the
   starts and what each bot scored. `--write` sets them in the project's document, raises its minor with
   a line in its history, and records its witness rounds again, since a witness holds the tier its round
   was judged at.
6. **A tier start owes a minor, never a major.** `versionProblem` holds a kept witness round to
   everything it read but its tier: the tier is a judgement, and moves no stored round (ADR 0079).

## What it set

Six seeds a bot, at each puzzle's defaults. Eleven projects have tier starts from it:

| Puzzle | Careless | One move | Rollout | Best round | Steady | Sharp | Masterful | Legendary |
|---|---|---|---|---|---|---|---|---|
| Cutting | 545 | 2995 | 4998 | 6119 | 1770 | 2990 | 5000 | 6730 |
| Forging | 1903 | 2528 | 3973 | 4675 | 2220 | 2530 | 3970 | 5140 |
| Freefall | 0 | 188 | 256 | 380 | 94 | 188 | 260 | 420 |
| Overload | 3 | 1837 | 2034 | 3767 | 920 | 1840 | 2030 | 4140 |
| Plating | 731 | 1440 | 1851 | 2057 | 1090 | 1440 | 1850 | 2260 |
| Pouring | 354 | 612 | 830 | 1820 | 480 | 610 | 830 | 2000 |
| Racks | 0 | 275 | 333 | 550 | 138 | 280 | 330 | 610 |
| Reactor | 487 | 734 | 1007 | 2188 | 610 | 730 | 1010 | 2410 |
| Refining | 17 | 32 | 92 | 170 | 24 | 32 | 92 | 187 |
| Swap | 7 | 245 | 261 | 299 | 126 | 240 | 260 | 330 |
| Tractor | 435 | 12329 | 15918 | 18996 | 6380 | 12330 | 15920 | 20900 |

It set none for eight, and each line is the command's own:

- Assembly, Deflectors, Engines, Scanner and Tug: planning ahead scored no more than taking the best move
  in sight. The rollout bot is weak here, playing on with twelve moves taken at random. On Scanner the
  one-move bot also reads what a player cannot see, since it tries a move to weigh it.
- Navigation and Salvage: taking the best move in sight scored no more than play at random. Both pay
  later than they are played.
- Gunnery: its rules list no moves, so no bot can weigh one. Its bot that reaches Legendary is not
  answered here.

Cooling was measured and not written: Steady 860, Sharp 1,640, Masterful 2,150, Legendary 5,110, where it
stands at 220, 585, 1,170 and 2,040. The game deals it, and its `parScore` in `content`, which sizes what
a duty round does for a ship (ADR 0030), must sit within its thresholds. Moving it is a change to the game
and is left to its own decision.

## Consequences

- The bots are not people. They see every listed move in the instant, so the tiers they set sit above
  the ones a person set by hand: on Cooling, Sharp starts near 1,500 where it stood at 585. Whether a
  person can reach Masterful on these numbers is not known until people play them.
- A puzzle whose rules list no moves cannot be played by the bots, and one that pays later than it is
  played is not told apart by a bot that weighs what a move scores now. The hand-written engines met the
  second with a `worth` of their own for each puzzle. A project has no such thing, and what would say it
  in the document is not decided.
- The runner depends on `projects` and `puzzle`. It is still a tool, never deployed.

## Alternatives considered

- **Bots guess, a person sets.** What the skill said. It left seventeen puzzles with no tier starts.
- **Each puzzle's own expert bot.** It ties Legendary to real skill at that puzzle, and asks for a bot
  written for each before any is judged.
