# 0176. The loop ends and grades a task, and Scoring edits how

Status: Accepted. Drawn first on the design canvas, as "how a task ends and is graded". It finishes
ADR 0174 for Scoring: a task's endings and grading were the last of the chapter that was read and not
changed, because the document's shape held one ending and no grading. The number 0175 is left for the
second of the two decisions that were both written as 0174.

## Context

The domain guide has said from the start that a task ends done, given up or out of time, and is graded
by par, by best or by nothing. The shape admitted only `ends: ["done"]` and `graded: "none"`, and the
loop only kept which tasks were open. A puzzle that graded its work did it by hand in its rules, as Tug
does its clamps: clean at par, late within its slack and slow beyond. So the studio had nothing to edit.

The open question was where a grade's numbers come from. Par and best are the rules' to say, since only
they know the board. But how far over par still earns the second grade is tuning, and tuning is data.

## Decision

**The rules say par or best, and a list setting says what each grade takes.** A graded task names
`steps`, a list setting. The rules open the task with its target, `open(task, holds, { par })` or
`{ best }`, and a graded task opened without one is refused. The loop counts the moves made while the
task is open, the move being made among them, and the points its events reported in that time.

- By par, the first grade is par or under. Each step is how many moves over par the next grade allows,
  and the last grade takes whatever is slower. Three grades take one number.
- By best, each step is the share of best, in hundredths, a grade takes, and the last grade takes
  whatever is less. Three grades take two numbers.

A list shorter than the grades leaves the grades it does not reach unused, and a longer one is read
only as far as the grades go. No round is refused for it.

**The loop ends a task itself in two ways.** A task that may be given up names a control. That
control's move is the loop's own: `canMove` and `onMove` are not asked, the oldest open task of that id
ends, and the move is refused with `reason.no_task` when none is open. It is a move like any other: it
is logged, counts toward a budget and closes as one. A control gives up one task only. A task that may
run out of time names a whole setting, and one open for that many seconds ends. Its time is worked out
from when it was opened and not from when anyone looked, as a tick's is, so a replay from the log gives
the same round however often a host advanced the clock in between. A tick and a task due at the same
millisecond run tick first. Both endings take the last grade.

**An ending is an event.** A task the loop grades, or ends itself, is reported on an event of the
task's own id, after the event that finished it. The loop fills what the event declares of `grade` (a
number from 1), `moves`, `done`, `given_up` and `out_of_time`, and the event goes through the same path
as any other: payouts pay on it, a stepped one by its grade, and the streak builds on it with a
condition such as `grade == 1`. Nothing new was needed in scoring. A task that only ends done and is
not graded reports no such event, so every round kept as a witness plays as it did, and its open tasks
read as they always have.

**The rules hear of every ending in `onTaskEnd`.** It is asked after the hook that was being asked has
given back its state, so what it returns is not written over, and before the cascade runs again. A
puzzle made of parts asks every part, in order. The stock ending counts only tasks that were done.

**Scoring edits all of it.** Under a task, Ends is three switches, any number on and one at least.
Given up takes the first button free to give a task up and out of time the first whole setting, each
then a chip that picks another. Graded is one of three, and a graded task reads a list setting, a chip
too, whose numbers stand under the task like any setting's. Turning one on declares what the document
then needs: the task's own event, with `grade` where it is graded, and the text `reason.no_task`, whose
words are written in Skin. A press the document cannot hold changes nothing and says what is missing in
words: no button, no whole setting, no list, fewer than two grades, or the last ending. A task and the
event that reports it are renamed together, and the event and the control stay while the task names
them.

## Consequences

- Tug can move its clamps onto this and drop its own grading. That is a change to a shipped puzzle with
  kept rounds, and is its own pull request.
- A puzzle whose rules already report an event of a task's id, as Salvage's bounty does, would report
  it twice once that task is graded. Its rules drop their own first.
- The studio still adds no setting from Scoring: a list or a whole number is added under More numbers,
  and the refusal says so.
- Best is kept on the open task, which `read` gives whole. A board is shown a task's par on the event
  that opens it, and never its best.
