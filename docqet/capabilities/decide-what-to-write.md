---
docqet: capability
id: decide-what-to-write
name: Decide what to write
description: >-
  Engineers and agents decide whether something should be a doc at all, and
  which, then how to write each of its fields and when to change or delete
  it, by answering the guide's questions in order.
stability: prototype
within: feature:docs
used-by: [persona:engineer, persona:product-engineer, persona:coding-agent]
follows: [rule:nothing-only-an-agent-can-do]
---

Choosing what to write starts from one list of questions, asked in order:
the first yes says where it goes instead, such as a tradeoff rather than a
gap, or that nothing should be written at all. Every no means it's the doc
being asked about.

Each doc type then says how to write it: the prose that applies to every
doc and to its kind, product or technical, each field in the order it's
written, and its body. A field with values, such as a gap's impact, is
chosen the same way, by questions whose first yes is its value. Revisiting
asks whether a doc still stands, and then whether each of its fields does.

An annotation is decided the same way, though it isn't a doc: whether a
place gets one, and which, each yes adding one, where it goes, and whether
one still holds once the code it's on changes.

Writing a doc also says which docs should name it once it's written, since a
link is written in the more concrete doc: a new rule goes in the `follows` of
each capability that keeps it.

Examples show what to write, and often what's written instead and why. An
agent asks for only the part it needs, such as where choosing starts, one
type's choosing or one field's value, so it reads no more than it must.
People read the same questions in the guide: where choosing starts on its
first page, and the rest on each doc type's page.
