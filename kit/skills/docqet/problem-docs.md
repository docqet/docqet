# Problem docs

What the format holds for personas, problems and constraints. Whether
something is one, and which, is `docqet guide problem-docs`, then
`docqet guide <type> --choosing`. How to write each field and the body is
`docqet guide <type> --writing`.

## Persona: `docqet: persona`

A type of person the software serves, written as one invented person, for the
whole project.

```yaml
---
docqet: persona
id: front-desk-clerk
name: Maria                        # the invented person's name
description: Runs the front desk: takes bookings, and checks guests in and out.
role: Front desk                   # optional: how they use the software
title: Front desk clerk            # optional: their job title
image: https://randomuser.me/api/portraits/women/68.jpg   # optional
---
```

What they need goes in their problems. Never base a persona on a real
person's details.

## Problem: `docqet: problem`

A pain point one or more personas share, for the whole project. It's why
capabilities exist.

```yaml
---
docqet: problem
id: room-given-to-two-guests
name: Rooms given to two guests   # the problem as a headline: what goes wrong, in a few words
description: >-
  I take bookings at the desk and on the phone, interrupted all the time, and
  I can promise a room for a night it's already taken. I find out when the
  second guest is standing in front of me.
felt-by: [persona:front-desk-clerk]   # required: who feels it
subject-to: [constraint:one-stay-a-room-a-night]   # optional: what any solution must keep to
---
```

It never names the software, its screens or its capabilities.
`docqet guide problem name` says how its headline is written, and
`docqet guide problem --choosing` when personas share one.

A problem is a person's call, like any intention: propose it, and write it
once they confirm it. The features solving it, those whose `solves` names
it, and the capabilities they rely on, are worked out.

## Constraint: `docqet: constraint`

A rule that comes from outside: one whoever decides the product's rules
couldn't change just by deciding to, such as a law, a contract, a policy set
elsewhere, or a fact. One across the product.

```yaml
---
docqet: constraint
id: invoice-numbers-in-sequence
name: Invoice numbers run in sequence
description: >-                   # what it requires, and why where that isn't obvious
  Each invoice's number is one more than the last, with none skipped or used
  twice, so the tax office can tell that no invoice is missing.
source: Tax law                   # required: the law, contract, policy or fact it comes from
references:                       # optional: the documents or clauses it comes from
  - name: VAT Directive 2006/112/EC, Article 226
    url: https://eur-lex.europa.eu/eli/dir/2006/112/oj   # optional, http or https only: leave it out for a document with no public link
---
```

Whether it's a constraint or a rule, a tradeoff or a gap, is
`docqet guide constraint --choosing`. Like a problem, a constraint is a
person's call, and it can be written before anything solves the problem. It
has no kind: it's a constraint because of where it comes from, whatever it
says.

- **A capability follows it**, in `follows` beside its rules, and holds to it
  the way it holds to a rule. A rule, mechanism or component `respects` it
  when it keeps to it in a way of its own: a rule only when it promises
  something more specific than the constraint, never one that only says it
  again. A capability following such a rule doesn't list the constraint too.
  One nothing keeps to is an advisory finding.
- **A problem it bounds** names it in `subject-to`, and shows whether
  anything solving it keeps to it.
- **Evidence:** a test, audit or check of it says
  `docqet:verifies constraint:<id>`, code that enforces it
  `docqet:implements constraint:<id>`, and a gap can `affect` it, as for a
  rule.

## Gaps, tradeoffs and decisions

A persona, problem or constraint never has a gap or tradeoff: the problem
space never names the software, and nobody chose it. A question about one,
such as whether a pain is really one, or what a constraint requires, can be a
product decision `on` it: see [gaps-and-decisions.md](gaps-and-decisions.md).
Each also shows the gaps and decisions of the capabilities serving it.
