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
name: A guest's room is given to someone else   # the problem in a few words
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
- **Its description is the situation**, as the people who have it would say
  it. Its body can say more, such as what it costs them.
- **Personas share one only when it's the same pain**: the same situation.
  Otherwise it's two problems.

A problem is a person's call, like any intention: propose it, and write it
once they confirm it. Its capabilities, those whose `solves` names it, are
worked out.

## Constraint: `docqet: constraint`

Something imposed from outside that any solution must respect, and nobody on
the team can change: a law, a contract, a policy set elsewhere, or a fact.
For the whole project.

```yaml
---
docqet: constraint
id: invoice-numbers-in-sequence
name: Invoice numbers run in sequence for the tax office
description: >-
  The tax office requires the hotel's invoices to be numbered in one
  sequence, with no number missing or used twice.
source: Tax law                   # optional: where it comes from
applies: project                  # optional: project or product when it bounds every problem there
---
```

Ask whether it would still apply if the software were rebuilt from scratch,
any way the team liked. A budget, a deadline or a technology the team chose
isn't one. Like a problem, it's a person's call, and it can be written before
anything solves the problem.

- **What it applies to:** the problems that name it in `subject-to`, or
  every problem in its project or product with `applies`. One that does
  neither is an advisory finding.
- **What keeps to it** lists it in `respects`: a rule, capability, mechanism
  or component. A capability or component that keeps to it respects it
  directly. Write a rule only when the software promises something of its
  own, more specific than the constraint, never one that only says it again.
  One nothing respects is an advisory finding.
- **Evidence:** a test, audit or check of the obligation itself says
  `docqet:verifies constraint:<id>`, and a gap can `affect` it. Nothing
  implements one.

## Gaps, tradeoffs and decisions

A persona, problem or constraint never has a gap or tradeoff: the problem
space never names the software, and nobody chose it. A question about one,
such as whether a pain is really one, or what a constraint requires, can be a
product decision `on` it: see [gaps-and-decisions.md](gaps-and-decisions.md).
Each also shows the gaps and decisions of the capabilities serving it.
