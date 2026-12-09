# Problem docs

## Persona: `docqet: persona`

A type of person the software serves, written as one invented person, for the
whole project.

```yaml
---
docqet: persona
id: front-desk-clerk
name: Maria                        # the invented person's name
description: Runs the front desk: takes bookings, and checks guests in and out.
role: Front desk                   # how they use the software; null if none
title: Front desk clerk            # their job title; null if none
image: https://randomuser.me/api/portraits/women/68.jpg   # optional
---
```

The body says what they know, their context, and what makes them trust the
software or give up on it. What they need goes in their problems. Never base
a persona on a real person's details.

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

- **It never names the software**, its screens or its capabilities. Ask
  whether it would still be true if the software didn't exist. "Can't book
  online" is a capability with "can't" in front, not a problem.
- **Its name is a headline**: two to five words or not much more saying what
  goes wrong, with words such as "is", "are" and "the" left out wherever it
  still reads, such as "Rooms given to two guests". Not "Nobody can see which
  rooms are free", which is the ability that's missing, or "Double booking",
  which is a topic.
- **Its description is the situation**, as the people who have it would say
  it, with the detail the name leaves out. Its body can say more, such as
  what it costs them.
- **Personas share one only when it's the same pain**: the same situation.
  Otherwise it's two problems.

A problem is a person's call, like any intention: propose it, and write it
once they confirm it. The features solving it, those whose `solves` names
it, and the capabilities they rely on, are worked out.

## Constraint: `docqet: constraint`

A rule that comes from outside: one whoever decides the product's rules
couldn't change just by deciding to, such as a law, a contract, a policy set
elsewhere, or a fact. For the whole project.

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

**Rule or constraint?** Could whoever decides the product's rules change it
just by deciding to? Then it's a rule. If changing it needs someone outside,
a lawmaker, a client, a provider, whoever set the policy, or the world, it's
a constraint. The hotel's own cancellation terms are a rule, since the hotel
can rewrite them; tax law is a constraint. A technical limit, a budget, a
deadline or a technology the team chose is never one: a technical limit is a
tradeoff or a gap. Like a problem, a constraint is a person's call, and it
can be written before anything solves the problem.

- **It's written like a rule:** its name is the constraint in a few words,
  said as something that must be true, its description states it exactly,
  with why whoever imposes it requires it where that isn't obvious, and its
  body says what the description can't. It has no kind: it's a constraint
  because of where it comes from, whatever it says. A standard or contract with many clauses is one constraint, with
  the parts that bind the product summarized in its body. A part that needs
  links of its own, because different capabilities keep to it or it has its
  own evidence or gaps, becomes a constraint of its own with the same
  `source`.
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
