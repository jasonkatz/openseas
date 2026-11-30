# 0139. A project's page rates in a mode of its own, and Scoring is what pays

Status: Accepted. Builds on ADR 0102, whose panels are built from the document alone, on ADR 0108, which
drew a project's page as the older page is, and on ADR 0069, which gave the older page Rating as a mode
of its own. Supersedes ADR 0102 decision 7's list of modes, which had no Rating.

## Context

The older page holds a puzzle's numbers in four modes: Setup, Tuning, Scoring and Rating. A project's
page had three. Where each tier starts and the pace window sat at the foot of Scoring, under the payouts,
with no scale to read them against, and a change to them wore Scoring's dot.

Scoring itself was mixed up, for two reasons.

- **Most settings were in the wrong group.** A setting written without a group is given `scoring`, and
  the folders were written out from puzzles that named few. So Cutting's kinds of ore, Deflectors'
  emitters, Refining's chance of vapour and Overload's ticks for a tap to come back were all Scoring's.
  Thirteen of the twenty folders had board, deal and pace settings there.
- **A number stood apart from what it sizes.** Scoring listed every scoring setting, then every payout
  with its growth and cap, then the multipliers, then the streak. What a magnet's points are was one
  list, and the payout they size another.

Tempo was one group shown whole in Setup, so how long a round lasts and how fast its heat rises were
neighbours, where the older page keeps the round's length in Setup and its pace in Tuning.

## Decision

1. **Rating is a mode of a project's page,** after Scoring on the rail, as on the older page. It holds
   where each of the four set tiers starts and the pace window, and gives both to a puzzle that has
   neither. Open wide, it draws the starts on a scale, with a merged start that was moved as a ghost and
   the rounds finished on the page as dots. A start or the window changed from merged is marked on its
   row and put back by a button, and Rating wears the dot.
2. **Every setting is in the group that says what it decides.** Board: the board's size and what stands
   on it. Deal: what luck brings and how often. Tempo: how long things last. Scoring: what pays and how
   much, and the thresholds that decide whether a thing scores at all, such as how long a line must be.
   The folders are regrouped by the older page's own groups for each puzzle. No number changed, and no
   round: a group is read by a panel and by nothing else.
3. **A panel cuts tempo in two by what the document already says.** A tempo setting an ending of the
   round reads is the round's own length or limit, and is Setup's, under Round. Any other is its pace,
   and is Tuning's, under Pace. `sectionOf` reads this from the document, so the document's four groups
   stand and nothing is written twice.
4. **Scoring is what pays.** A card of payouts, one of multipliers and one for the streak. Each payout
   stands with the settings it reads and its cap under it, each multiplier with the table or percent it
   scales by, the streak with its grace, each setting shown once under the first thing that names it.
   A scoring setting nothing names is in a last card. A cap or a grace a setting holds is tuned in that
   setting's row, not typed over. The search finds a payout by its name or by a setting under it.

## Consequences

- The four number modes of the two pages hold the same things. The older page is unchanged.
- `MODE_OF_GROUP` is gone from `@openseas/projects`: a setting's mode is `modeOfSetting(document, setting)`,
  since tempo's mode is not known from its group alone.
- A payout that reads no setting shows only its growth and cap. Ready already asks that every payout be
  sized by a setting (`ready`), so such a row is itself a thing to fix.
- A new setting written without a group is still given `scoring` by `puzzle()`. That default is a rung's
  convenience and is left; a folder's author names the group, and the reference says what each holds.
- Not built: the examples under `packages/puzzle/examples` keep the groups they had. They are held to
  their folders round for round, and no panel reads them.
