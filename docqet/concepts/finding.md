---
docqet: concept
id: finding
name: Finding
description: >-
  Something the indexer, or settling a product, found wrong in the docs, such
  as a link to a doc that doesn't exist, or a doc declared in two projects.
confused-with:
  - concept: "concept:gap"
    summary: >-
      something the software doesn't do yet, declared on purpose. A finding is a mistake in the docs.
  - term: "No evidence"
    summary: >-
      a rule or capability nothing points at. That's neither a finding nor something left to do: it holds on trust.
---

Findings are about the docs, never the software: Docqet checks that the docs
hold together, since they're only useful if they do. They're always derived,
and can be about anything. A `docqet:gap` left behind after its gap was
closed, for example, is an `unknown-id`.

## Types

| Type                  | Raised when |
| --------------------- | ----------- |
| `unknown-id`          | A link, annotation or `affects` names a doc that doesn't exist. |
| `invalid-frontmatter` | The frontmatter never closes, a required field is missing, a field its type doesn't have is written, or a value isn't allowed, such as a description or question over 200 characters, a link of the wrong type for its field, a `docqet` that isn't a type, a gap, tradeoff or decision `on` a doc its `kind` doesn't allow, a decision that affects a gap or a tradeoff, a rule whose `kind` isn't `product` or `technical`, a capability or area that follows a technical rule or a mechanism or component that follows a product one, a gap that affects a rule of the other kind, or a rule or concept reference written with `@<domain>`. A type or field there used to be, such as `constraint`, `domain`, a feature's `capabilities`, a capability's `rules` or `solves`, or a doc's `gaps`, `tradeoffs` or `decisions`, says where it went. |
| `duplicate-id`        | A project has two docs of one type with the same ID, two projects of a product declare the same product doc, or a project contributes to a capability twice. |
| `defined-elsewhere`   | In a project that's part of a [product](product.md), a link or annotation names a product doc this project doesn't declare, for another project to. Advisory. |
| `broken-link`         | A relative link in a doc's body or a text value doesn't resolve. |
| `unlinked-rule`       | No capability or [area](area.md) follows a product [rule](rule.md), in any project of the product. |
| `followed-elsewhere`  | In a project that's part of a [product](product.md), none of its own capabilities or areas follow a product [rule](rule.md) it declares, for another project's to. Advisory. |
| `invalid-annotation`  | An annotation names something it can't, such as a gap where it should name a rule, a rule or concept reference written with `@<domain>`, a [scope](annotation.md#scope) with no rule beside it or that isn't an area, feature or capability, or a gap or tradeoff named the old way, by its doc's reference and a key. |
| `unknown-outcome`     | An outcome in a gap's, tradeoff's or decision's `affects`, or in `meets`, isn't an outcome in [the stability rubric](rubric.md). |
| `solves-no-problem`   | A [feature](feature.md) solves no [problem](problem.md) yet, in any project of the product, or a capability solves none because it's in no feature or every `through` of its feature leaves it out. Advisory. It's either a problem nobody has written down, or a part nothing needs, which could be taken out: only a person can tell which. |
| `kept-by-nothing`     | No mechanism or component follows a technical [rule](rule.md) yet, in any project of the product. Advisory, since a rule can be written before what it's on is built. |

**Advisory findings** are shown and counted like any other, but never fail
`docqet check`, so a project can adopt what they ask for one doc at a time.
`solves-no-problem` and `kept-by-nothing` are two: a feature or
capability nobody has said the reason for, or a technical rule nothing follows yet, is worth seeing,
but isn't a mistake in the docs. `defined-elsewhere` and `followed-elsewhere`
are the others: a link, and a rule, this project can't check on its own.

**Settling a product** decides what only the product can.
`docqet check --product`, and the server for every project it combines, drop
each `defined-elsewhere` whose doc another project declares, and turn the rest
into `unknown-id`. They add a `duplicate-id` for a doc declared in two
projects, in each. They drop each `followed-elsewhere` whose rule another
project's capability follows, and turn the rest into `unlinked-rule`, and drop
a `kept-by-nothing` or `solves-no-problem` another project's docs settle, as
[product](product.md#settling-findings) says.

## How it's written

Each is in the project's [state](state.md), with its type, what it's about,
the capabilities it affects, and a message. A `defined-elsewhere` adds the
doc it names, as `target`. Hotel Billing had this one, once settled, until
the refunds draft started following the rule:

```json
{
  "type": "unlinked-rule",
  "subject": "rule:overpayments-are-refunded",
  "capabilities": [],
  "message": "No capability of the product follows this rule, and no area does."
}
```
