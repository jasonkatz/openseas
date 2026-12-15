# 0170. A file read in Files is coloured, a design file is drawn as its page, and the rail has no gaps

Status: Accepted. From the owner's comments on the studio's testing guide on 14 December, after
ADR 0169. Decision 3 supersedes the part of ADR 0156 that set two gaps in the rail. The rest refine
ADR 0169; none is withdrawn.

## Context

Files showed every file as plain text. The owner asked for JSON and TypeScript to be coloured, and
for the design file to be drawn as the page its Markdown writes. He also asked for the two gaps
around Skin on the rail to go: with Files under Code they no longer grouped anything.

## Decision

1. **A JSON or TypeScript file read in Files is coloured** as the code editor colours it: comments,
   keywords, types, strings, numbers and marks, and in JSON a key apart from a value. A small scanner
   in the studio cuts the text into runs, so Files never loads the editor. It colours and checks
   nothing.
2. **A Markdown file is drawn as its page,** with a switch to read its source. It is read into
   blocks by `marked`, which the docs site already uses, and drawn as elements: nothing in the file
   is set as markup, raw HTML in it is shown as text, and only a web address is a link.
3. **The rail has no gaps.** Its eight entries stand evenly, top to bottom.

## Consequences

- The studio depends on `marked`, for its reader alone.
- A file of any other kind is still shown plain.
