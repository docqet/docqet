---
docqet: capability
id: refer-to-a-doc-in-text
name: Refer to a doc in text
description: >-
  Engineers name any doc by its reference in a doc's text, and readers see it
  as that kind of doc, by its name, and can peek at it without leaving what
  they're reading.
stability: draft
within: feature:docs
used-by: [persona:engineer, persona:product-engineer]
follows: [rule:location-means-nothing]
uses: [concept:link, concept:doc]
depends-on: [capability:peek-at-a-related-doc]
---

Today a doc's text can only point at another doc with a relative link to its
file. That link breaks when the file moves, reaches only some kinds of doc,
and reads as an ordinary link. A reference names the doc the way frontmatter
and annotations already do, so it keeps working however files are moved or
renamed.

## Includes

- A reference can go anywhere a doc has text: its body, or a text value such
  as a description, a rule's why, a feature's how or a tradeoff's drawback.
- It can name a doc of any kind, including gaps, tradeoffs, open decisions,
  personas and the stability rubric's qualities and expected outcomes.
- It reads as the doc it names, marked and colored as that kind is
  everywhere else, and shows the doc's name unless the writer gave their own
  words. It stays current when the doc's name changes.
- Choosing it opens the same closer look as any other related doc does,
  over what's being read.
- A reference to a doc that doesn't exist is reported, as a broken link is.
- Relative links keep working as they do now.
