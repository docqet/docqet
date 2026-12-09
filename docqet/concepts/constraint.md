---
docqet: concept
id: constraint
name: Constraint
description: >-
  A rule that comes from outside: one whoever decides the product's rules
  couldn't change just by deciding to, such as a law or a contract.
confused-with:
  - concept: "concept:rule"
    summary: >-
      a business rule, which the business decided and could decide differently. A constraint holds whatever the business decides.
  - concept: "concept:problem"
    summary: >-
      a pain the software is there to solve. A constraint is what any solution must keep to.
  - concept: "concept:tradeoff"
    summary: >-
      a limit we accepted with a choice we made, such as an export that stops at 10,000 rows. A tradeoff can be made differently; a constraint can't.
  - term: "A technical limit, a budget, a deadline or a technology choice"
    summary: >-
      a limit on the project, or a choice the team made. None is a constraint: a technical limit is a tradeoff or a gap.
---

It can also be a policy set elsewhere, or a fact of the world. Capabilities
follow it as they do a rule.

The tax office requires invoice numbers to run in sequence, with none
missing. The hotel can't change that by deciding to, so it's a constraint,
and the invoices capability follows it as it would a rule.

## Rule or constraint

Ask one question: **could whoever decides this product's rules change it
just by deciding to?**

- **No: it's a constraint.** Changing it means someone outside changing it:
  the lawmaker, the client, the provider, whoever set the policy, or the
  world itself.
- **Yes: it's a [rule](rule.md)**, a business rule, even when it was
  decided for a good reason and nobody means to change it.

| Rule: the business decided it | Constraint: it comes from outside |
| --- | --- |
| Cancelling 48 hours ahead is free, under the hotel's own terms | Invoice numbers run in sequence, under tax law |
| Card numbers are never kept, the hotel's way of avoiding audits | Keeping card numbers brings the card schemes' audits |
| A room can't be double-booked | A room holds one stay a night, a fact of the building |

"Whoever decides the product's rules" is the business that owns it, not
only the people building it. A policy the hotel sets for itself is a rule.
One its owners can't change on their own, such as a policy set by the
company above them, is a constraint.

Something the software would be better without, if lifting it cost nothing,
isn't a constraint, or a rule. A technical limit, such as an export that stops at 10,000 rows because the
data can't be streamed yet, is a [tradeoff](tradeoff.md) when it was chosen
and a [gap](gap.md) when it's still to fix. A budget, a deadline or a
technology the team picked is a limit on the project, not something the
software keeps to.

## It's a rule from outside

A constraint behaves as a rule does, everywhere:

- **A capability follows it**, in the same `follows` list as its rules, and
  has a standing on it: not held, held with evidence or held on trust, as
  [a rule's](rule.md#following-it-claims-it-holds) is. A draft follows
  nothing.
- **Its evidence is the constraint's**, wherever it applies. A test, audit
  or config check of it says `docqet:verifies constraint:<id>`, and code that
  enforces it `docqet:implements constraint:<id>`.
- **A [gap](gap.md) affects it** where a capability doesn't hold it yet, as
  it would a rule.
- **Its ID is one across the product**, so projects bound by the same
  constraint share it.
- **It holds no gaps, tradeoffs or open decisions of its own.** It's decided
  by whoever imposes it. An open decision can be on it, when it's unclear
  whether or how it binds the product.

What makes it more than a rule is that it's in the problem space:

- **It never names the software.** Like a [problem](problem.md), it says
  what any solution must keep to, not how this one does.
- **It can be written before any solution.** Whoever knows a problem can say
  what no way of solving it may break: the problem names the constraints
  it's subject to, with `subject-to`. A problem shows each of them, and what
  solving it keeps to each. One that nothing solving the problem keeps to is
  shown as unaddressed.
- **What keeps to it links to it**, never the other way. A capability
  follows it. A [rule](rule.md), [mechanism](mechanism.md) or
  [component](component.md) respects it: the rule promises something more
  specific to keep to it, such as "card numbers are never kept", and the
  mechanism or component keeps to it in how it's built. A capability that
  follows a rule respecting it keeps to it through that rule, so it doesn't
  list it again.
- **A constraint nothing keeps to is shown as one**, so nobody assumes the
  software keeps to it. `docqet check` reports it as an advisory
  [finding](finding.md), which doesn't fail the check.
- **It has a [readiness](readiness.md)**: how ready the capabilities it bears
  on are, those that follow it, follow a rule respecting it, or are built on
  a mechanism or component respecting it.

## Don't say it twice

A rule that only says what a constraint says is the constraint said twice.
The capabilities follow the constraint instead. A rule respects a constraint
only when it promises something of its own, more specific than the
constraint: "card numbers are never kept" is one way of keeping to the card
schemes' audits, and the hotel could have chosen another. Many rules respect
no constraint, since the business made them for its own reasons.

## A body of requirements

A standard, a contract or a law with many clauses is one constraint, with
the parts that bind the product summarized in its body, and those that
don't said not to. A gap affecting it says which part isn't kept to, and
until it's closed the constraint isn't held, since not keeping part of a
standard is not keeping it.

When a part needs links of its own, because different capabilities keep to
different parts, or a part has evidence or gaps of its own, that part
becomes a constraint of its own, with the same `source`. Summarize a
standard rather than copying it, and cite its clauses in `references`.

## How it's written

A constraint is a doc whose `docqet` is `constraint`. Its frontmatter, in
order, is `docqet`, `id`, `name`, `description`, `source` and `references`:

- **`name`** is the constraint in a few words, said as something that must
  be true, as a rule's is: `Invoice numbers run in sequence`.
- **`description`** states it exactly, in at most 200 characters: what it
  requires, and why whoever imposes it requires it where that isn't obvious,
  so whoever meets a case it didn't foresee can judge it.
- **`source`** says where it comes from: a law, a contract, a policy and who
  sets it, or a fact. It's what makes it a constraint, so every constraint
  has one.
- **`references`**, optional, lists the documents or clauses it comes from,
  so whoever doubts it can read them. Each has a **`name`**, such as
  `VAT Directive 2006/112/EC, Article 226`, and a **`url`** where it can be
  read, left out for a document with no public link, such as a contract.
  A `url` is always an `http` or `https` link, since it's shown as one.
  `source` says what kind of thing binds the product, and `references` which
  texts say so.
- **Its body**, if it has one, says what the description can't, such as
  what its clauses require, or what happens if it's broken.

A constraint has no kind: what makes it one is where it comes from, whatever
it says. Where constraints are listed beside rules, they show as
constraints.

[`invoice-numbers-in-sequence.md`](../../examples/hotel-billing/docqet/constraints/invoice-numbers-in-sequence.md):

```markdown
---
docqet: constraint
id: invoice-numbers-in-sequence
name: Invoice numbers run in sequence
description: >-
  Each invoice's number is one more than the last, with none skipped or used
  twice, so the tax office can tell that no invoice is missing.
source: Tax law
references:
  - name: VAT Directive 2006/112/EC, Article 226
    url: https://eur-lex.europa.eu/eli/dir/2006/112/oj
---
```

The invoices capability follows it with
`follows: [constraint:invoice-numbers-in-sequence]`, a problem it bounds
would name it with `subject-to: [constraint:invoice-numbers-in-sequence]`,
and a rule promising something more specific to keep to it would say
`respects: [constraint:invoice-numbers-in-sequence]`.
