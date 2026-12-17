---
docqet: tradeoff
id: block-end-by-indentation
name: A place's block ends where its indentation does
kind: technical
on: [component:index]
description: >-
  The indexer works out the last line of what an annotation is on from
  indentation alone, instead of parsing each language.
benefit: >-
  It's the same in every language and kind of file, with nothing to install
  or keep up for each, as the indexer already reads annotations without
  parsing anything.
drawback: >-
  Code that isn't indented by block gets the wrong end: SQL whose clauses are
  flush left, C# attributes written as `[Fact]`, or a body written at the
  same indentation as what opens it. It comes out as its first line, or too
  few lines. Only how much is shown and linked to is wrong: what the
  annotation names, and the line it's on, are always right.
---

It takes the lines indented further, a line back at its indentation that only
closes it, and attributes over what they're on.

`blockEnd` in `api/internal/index/annotations.go` is where it's worked out.
