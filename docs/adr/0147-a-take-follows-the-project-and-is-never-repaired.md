# 0147. A take follows the project and is never repaired

Status: Accepted. Decided with the owner. A first slice is built, on the page as it stands: decision 1 for
the rounds played on the page, decisions 2, 5, 8, 10, 11 and 13, and of decision 4 only the break, where
replay stops. Holds and diverges, Accept, stacked tracks, pins, snippets, scenarios, stepping within a
cascade, Play's takes and Measure's are not. Builds on ADR 0146, whose bench holds the timeline, on ADR
0003, since a round is its seed, settings and log, on ADR 0110, whose board draws from events alone, and on ADR 0143, whose witness rounds this leaves as they are. The words are in
`packages/studio/CONTEXT.md`.

## Context

The studio plays a round and keeps nothing of it. To see what a change did, the owner plays again and
hopes to reach the same moment. The domain makes the alternative cheap: the same seed, settings and log
always make the same round, so a recorded round can be replayed to any move, on any state of the project,
in the page.

A recorded round already exists in the project, the witness round. It is frozen: it keeps the settings it
was played with and the version it was recorded on, and a change that moves it fails a check. That is the
opposite of what tuning needs, which is the same moves shown under the numbers as they now stand.

What was not clear was what a recording is worth once the project changes under it.

## Decision

1. **A take is a seed, a stage and a log, with a record of what each move did when it was played.** It
   holds no settings. Every round the page plays is kept as one, whoever played it: the owner on the
   bench, the owner in Play, or a bot.
2. **A take is replayed on the working copy as it stands, after every change.** A number replays it as it
   is changed; a file of code when it builds. The board at the playhead and the readouts beside it change
   in place.
3. **A number is the puzzle's, never a moment's.** A change made while parked on a move changes every move
   of every take. Nothing is set from a point on, or for a stretch.
4. **Replayed, a take is in one of three states, and the timeline shows which and where:**
   - it **holds**: every move is taken and the board is the one its record says was played on, though the
     points may differ;
   - it **diverges** at the first move where the moves are still taken and the board is another;
   - it **breaks** at the first move the rules refuse.
5. **A take is never repaired.** No move is altered, dropped or re-aimed to keep it alive. Before a break
   it is still a round and can be branched from. After a break it is drawn as lost, and can be discarded.
6. **Accept makes what a take does now its record,** so a change that was meant stops reading as a
   divergence.
7. **A change that alters the board's shape or a move's fields breaks every take at its start.** That is
   accepted. A bot records a fresh take when asked.
8. **A board being reviewed takes no touch.** To branch is to start a new take at the playhead, sharing
   everything before it, and it is the only way to play from the middle of one. At a take's end, playing
   on extends it. No take is overwritten.
9. **Tracks are stacked, and the start two takes share is drawn once.** A branch leaves its parent where
   it was made.
10. **A still puzzle's timeline is measured in moves, a ticking puzzle's in time.** Stepping is by move,
    then by step of the cascade within one.
11. **What is watched is paced by the bench, never by the log.** The rules are always given the log's own
    times, so a clock ends where it ended. A still puzzle plays back with a gap between moves that the
    owner sets, two seconds unless changed.
12. **A pin marks a point on a take, and two pins a snippet,** which plays on repeat while the project is
    changed.
13. **Takes are kept in the browser with the working copy.** One with a name or a pin is kept until it is
    deleted. The rest are dropped, oldest first, past twenty.
14. **A scenario is a pin saved under a name into the project's folder,** in `scenarios.json`: its seed, its
    stage, the log up to the pin and its record. It travels with the pull request and follows the project
    as a take does. One that no longer holds is listed in Checks with what can be done about it, accept,
    record again or delete, and is never something the project is missing.
15. **A witness round stays what it is.** It is the puzzle's: frozen on its version and its settings, and
    held by a check. A scenario becomes one only by being copied and frozen.
16. **While a file of code does not build, takes run on the last build that did,** and the bench says so.
17. **A round a bot played in Measure opens on the timeline as a take.**

## Consequences

- A change's effect on play is seen without playing: a mark on the timeline says from which move a rule
  now plays differently.
- Recordings do not survive a change of shape. The owner trades them for never being shown a round that
  was not played.
- The page keeps a record for each move of each take, and replays every take on each change. A round is
  cheap to replay, and twenty are few.
- `scenarios.json` is a new file a project may have. It is no part of valid and no line of what a project
  is missing.
- The studio still computes no score: a take's points are the engine's, read from a replay.

## Alternatives considered

- **A take frozen on the numbers it was played with.** That is a witness round. It cannot show what a
  retune does to a moment.
- **Repairing a take across a change,** by dropping a refused move or re-aiming it. The result is a round
  nobody played, shown as if someone had.
- **One concept, a scenario with a flag that makes it a witness.** A scenario follows the project and may
  break; a witness must not move. One word for both would hide which promise a file keeps.
- **A tree of branches to walk.** It loses the owner in it. Stacked tracks keep every take in sight.
- **Playing on from the middle of a take by touching the board.** A stray touch while scrubbing would
  make a move, and the take played on would be lost or silently forked.
