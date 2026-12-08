---
docqet: decision
id: how-a-reference-in-text-is-written
name: How a reference in text is written
kind: product
on: [capability:refer-to-a-doc-in-text]
impact: inconvenient
likelihood: possible
reach: some
question: >-
  How does an engineer write a reference to a doc in a doc's text: as a
  Markdown link with the reference as its target, a bare reference, or a
  reference in double brackets?
---

- **A Markdown link**, `[booking rules](rule:no-double-booking)`: standard
  Markdown and unambiguous, but other Markdown viewers, such as a code host,
  show it as a link that goes nowhere. An empty text, `[](rule:...)`, could
  mean "show the doc's name".
- **A bare reference**, `rule:no-double-booking`: the shortest to write and
  reads plainly anywhere, but text that only happens to look like a
  reference would turn into one unless it's in code.
- **Double brackets**, `[[rule:no-double-booking]]`: familiar from wikis and
  note-taking tools and never accidental, but shown as literal brackets
  everywhere else.

Changing the answer after docs are written means rewriting every reference in
them.
