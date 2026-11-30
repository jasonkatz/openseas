# 0140. A text key says what it is for, and whether it is a line or prose

Status: Accepted. Builds on ADR 0102, whose Text mode edits a project's words by the keys its document
declares, and on the domain guide's split of a puzzle from its skin: the puzzle declares text keys, and
the skin holds the texts.

## Context

A text key was a key and nothing else: `{ "key": "callout.quad" }`. Text mode listed every key in one
column with a box to type in, the same box for all of them.

- **Nothing said what a key was for.** `reason.not_linked`, `callout.gum` and `stage.full_intro` each
  mean something exact, known only from the rules or the board file. Whoever wrote the words, the owner
  or the chat's agent, had to go and read code to learn when a text is shown.
- **Every key was free text over many lines.** A piece's name, a callout and a refusal are read at a
  glance on one line of a board. Nothing stopped a line break in one, and the editor invited it. Only how
  to play is running text.

## Decision

1. **A text key carries a description and a form,** beside its key and its placeholders, in the puzzle
   document. The description is one plain sentence on what the text is and where a player reads it. The
   form is `line`, a name, a label, a callout or a refusal, which never breaks over lines, or `prose`,
   running text, which may. They are the puzzle's, not the skin's: a second skin for the same puzzle
   needs the same two facts, and a skin holds only what dresses it.
2. **A description names nothing from a theme.** It says a callout is for four lines cleared in one
   step, never "Supernova". The key and its description read the same under any skin.
3. **Ready asks for both.** A puzzle whose text key has no description, or does not say its form, is
   valid and not ready, as one that says nowhere where its tiers start is. A project's words lack a
   text that breaks over lines where its key is a line, and one that shows a value its key does not
   declare.
4. **`puzzle()` writes both for the keys it makes.** The keys every puzzle shares are described from the
   key, as are the loop's and the stock parts' refusals. A promoted puzzle's document says each key's
   own, and its author starts from what `textDecl` gives.
5. **Text mode is built from the declaration.** A card for each kind of key: the puzzle, stages, pieces,
   callouts, refusals, stats, gauges, controls and the puzzle's own. Each key has its description under
   it and the values it shows. A line is typed in a one-line field, where a break typed or pasted is a
   space; only prose has a box of several lines. The search finds a key by its description too.
6. **Every folder says both for every key,** the stock starter among them: about three hundred and fifty keys,
   each callout and refusal described from the rule or the board file that says it.

## Consequences

- The chat's agent is told the same rule, so a key it adds arrives described.
- `Document["texts"]` is `TextDecl[]`. A document written before this is still valid and plays; it is
  not ready until its keys say what they are.
- `wordsLack` now reads a text, not only whether there is one. No text in any folder broke either rule.
- The older page's Text mode is unchanged: its strings are the message table's, which has no
  declarations to read. A puzzle gets this when it moves to a folder.
- Not built: a length a line may not pass, and a check that a callout's description still matches the
  board file that says it.
