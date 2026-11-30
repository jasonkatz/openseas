# 0142. A puzzle is valid, and there is no ready

Status: Accepted. Supersedes ADR 0092's and ADR 0096's ready state and the conditions it asked, ADR 0102's
third state of a project and its Ready mode, and ADR 0140's place for a text key's description and form
among what ready asks. Builds on ADR 0079, ADR 0103 and ADR 0106.

## Context

A puzzle had three states: valid, ready and promoted. Ready was meant as the gate before the game dealt a
puzzle: two to four stages, tier starts, a moment, a fallback for every check, a payout sized by a
setting, witness rounds, a whole skin and its words.

It gated nothing. The game deals Cooling and Gunnery from their folders, and neither was ready: each has
one stage and names no moment. Of twenty folders none was ready, and no test asked any to be. Dealing is a
line in `puzzles/dealt.ts` (ADR 0106), which never read the state. The owner has no use for the word.

Meanwhile the conditions ready listed were of three unlike kinds, under one name: choices a puzzle may
make either way (one stage, no moment), things a host needs (tier starts, to judge), and plain faults (a
piece with no drawing, a witness round that no longer replays). A fault sat in the same list as a choice,
so the list was never empty and nothing could hold it to empty.

## Decision

1. **There is no ready.** A puzzle is valid or it is not, and a project's state is `invalid` or `valid`.
   `ready()` is gone from the puzzle engine, and so are its command and the workspace's Ready state.
2. **A choice is no longer a condition.** One stage is a whole ladder. Tier starts, the moment and a
   fallback are each optional, and the guide says what a round is without each: scored and never judged,
   played with no beat, refused at the start when every try of a check fails. A payout may read no
   setting. A puzzle may keep no witness round.
3. **A version's history line is part of valid.** A document whose history has no line for its version is
   refused when it is composed (ADR 0079 decision 14). It was the one condition of ready that is a
   fault of the document itself.
4. **What is left is a list of what a project is missing,** `lacks`, and each line is a fault: a text key
   with no description or form, a drawing, a silhouette, a terrain's look or a cue the skin does not have,
   a text the words do not have or that breaks its key's form, a board file that draws nothing, and a
   witness round that no longer gives the read recorded for it. None stops a round, so the studio plays
   a project through any of them.
5. **One test holds every folder's list to empty.** `packages/projects/test/projects.test.ts` asks it of
   every project and of the stock starter. This is what ready never did: a project that is missing a
   drawing or has moved a witness round does not merge.
6. **A counted piece may wear a drawing for each number.** Holding every folder to empty showed one rule
   that was wrong: a piece whose state is a count was asked for a count mark, and Deflectors' mirror and
   lens instead wear a drawing of their own for each number they show. Either is taken.
7. **Dealing asks what the host needs, where the host deals.** The game judges and keeps every round, so
   the same test asks of each project in `puzzles/dealt.ts` that it says where its tiers start and keeps a
   witness round. It asks nothing else.
8. **Promotion stays, without the gate.** `promote` still writes a puzzle's document out whole (ADR
   0096), and refuses only a puzzle whose witness rounds no longer replay. `witnessProblems(puzzle,
   witnesses)` gives those lines.
9. **The workspace's last mode is Checks.** It shows why a project cannot be played, or what it is
   missing, and records its witness rounds. A valid project that is missing nothing reads as good, where
   before it read as unfinished. `pnpm --filter @openseas/projects check <id>` says the same for one
   project.
10. **The docs site follows.** Each document's page in the reference ends with "What it is held to" in
    place of "When it is ready", `evaluation` and `moment` say what a round is without them, and the guide
    on shipping a puzzle says what may be left out in place of three states.

## Consequences

- The domain guide's "A puzzle is ready when" is replaced by "What a puzzle is held to", which lists only
  what code checks. Its conditions on phases, stand-ins, streams and sides, which nothing checked, are
  not carried over: each returns as a rule of valid or a line of `lacks` when the engine has the thing it
  is about.
- Nothing stops a puzzle with one stage and no moment from being dealt. That was already so.
- A project page's state chip has two values. Styles keyed on `is-ready` are keyed on `is-valid`.

## Alternatives considered

- **Enforce ready where the game deals.** It would have asked Cooling and Gunnery for a ladder and a
  moment they do not need, to satisfy a list.
- **Keep ready and trim its list.** Two states past invalid need a reason for the second, and with
  dealing a host's fact there is none.
- **Make every missing thing invalid.** A project mid-change, a piece added and not yet drawn, would
  stop playing in the studio, which is where it is drawn.
