---
docqet: capability
id: look-up-a-docqet-word
name: Look up a Docqet word
description: >-
  Everyone reading Docqet looks up what one of its words means, such as gap,
  readiness or a blocking impact, in a sentence and then at length, from a
  guide built into `docqet`.
stability: prototype
within: feature:docs
used-by: [persona:engineer, persona:product-engineer, persona:coding-agent, persona:product-owner, persona:support, persona:newcomer]
follows: [rule:nothing-only-an-agent-can-do]
---

Each word has a one-sentence summary, then what else is worth knowing, an
example, and the words to read beside it. A word with values, such as impact
or a stability level, says what each value means, and each value can be
looked up on its own, as `impact/blocking`.

The words are grouped by what they're about, such as the problem space or
risk, and the whole list is one look-up, with each word's summary. The guide
is Docqet's own, the same for every project, so no project declares a word.
What a figure is worked out from is said in words: the numbers are the ones
`docqet` works out.

Wherever the UI labels something with one of Docqet's words, such as a
heading, a kind or a stability mark, hovering or tapping it shows the word's
summary, and always a way to its page in the guide. Each word has a page of
its own, with everything the guide says about it, that can be linked to.
The guide has its own side navigation, with its words grouped by what
they're about, and each group folds open or shut. The guide is read once,
as the UI opens, so a word's meaning rarely waits. Until it arrives, a word
shows that it's loading, and if it can't be read, says so.
