---
docqet: concept
id: open-decision
name: Open decision
description: >-
  A question about what's intended that hasn't been settled, recorded so it
  isn't lost or quietly decided in code.
confused-with:
  - concept: "concept:gap"
    summary: >-
      what's intended is settled, and the software doesn't do it yet.
  - concept: "concept:rule"
    summary: >-
      a decision already made.
---

It's not knowing whether the software should do something, or how it should
do it. An open decision is a doc of its own, with its own file, ID and body.
It names the docs it's on, and they never list it. Questions that building
something is meant to answer, such as a prototype's, are open decisions too.

One is written when a question about intention came up in the work, the
work went on with the simplest answer, and another answer would change what
people rely on. A question thought of while exploring, or whether the
software should do something one day, isn't one, as a gap is only what's
[worth writing down](gap.md#whats-worth-writing-down).

## What it's on

A question goes on the docs its answer would change. Does an early arrival's
stay start that day is about Guest stays; who goes first on the waitlist is
about the waitlist. Its `kind`, `product` or `technical`, says which side of
the software the answer is on, as a [gap's](gap.md#product-or-technical)
does, and `on` names one doc or more of the types its kind allows:

| Doc | Decision | Why, and where it goes instead |
| --- | --- | --- |
| [Area](area.md) | Product | A question about that part of the business as a whole, whose answer becomes a rule or a concept. |
| [Feature](feature.md) | Product | One whose answer adds a capability, or rules one out. |
| [Capability](capability.md) | Product | One whose answer changes what it does. |
| [Persona](persona.md), [problem](problem.md), [constraint](constraint.md) | Product | One about the world the software answers to: who someone is, what a pain really costs, or what a constraint really requires. |
| [Mechanism](mechanism.md), [component](component.md) | Technical | One whose answer becomes a tradeoff, a gap, or a mechanism or component. |
| [Initiative](initiative.md) | None | It's deleted once its work is done, and a question on it would go with it. One about its scope, such as whether it includes something, is about the product, so it goes on the feature or area. Order and timing are planning, which Docqet doesn't do. |
| [Rule](rule.md) | None | A rule is decided once its doc exists. Something the business hasn't committed to yet is a question on what it would apply to, not a rule. |
| [Concept](concept.md) | None | A meaning that isn't settled is a question on what uses the word. |
| [Archetype](archetype.md) | None | A question about a kind of component goes on a mechanism, or on the components. |

A doc in `on` that its kind doesn't allow, or an `on` that mixes kinds, is
`invalid-frontmatter`.

Open decisions on a capability show on every persona it serves, every
initiative it's part of, and on its feature and area, but they're written
once.

## What's at stake

A question doesn't happen to anyone, but the change its answer may bring
does. People rely on what the software does now, and an answer that changes
it changes what they relied on. A decision says how much that could cost
them with the same three ratings a [gap](gap.md#whats-at-stake) has,
`impact`, `likelihood` and `reach`, and has a
[risk](risk.md) worked out from them the same way.

The ratings are optional, but all or none. A decision with none has no
risk: answering it changes nothing anyone relies on, such as what the
format is called. That's the only reason to leave one unrated: never that
what it's on is early, since maturity says that, or that it reaches few,
since reach weighs the people. A decision with only one or two is
`invalid-frontmatter`.

### Read about the change, not the question

The scales are a gap's, with the same values, but each is read about what
the answer could change rather than about something biting:

| Rating         | On a gap                                       | On a decision                                                                |
| -------------- | ---------------------------------------------- | ---------------------------------------------------------------------------- |
| **Impact**     | How bad it is for those it reaches, if it bit. | How bad it is for those it reaches, if the answer changes what they rely on. |
| **Likelihood** | How likely it is to bite within a year.        | How likely it is that the answer changes what the software does now.         |
| **Reach**      | How many of the people served it would reach.  | How many of the people served the change would reach.                        |

**Impact** asks a gap's four questions, in order, of the change:

1. Could the change leave something wrong that can't be fully put right, or
   that someone acted on without knowing, at a cost, such as data kept in a
   shape the answer rules out, or money worked out on terms it reverses?
   It's `damaging`.
2. Could it stop someone getting done what they relied on it for, until
   something else is built? It's `blocking`.
3. Would people adapt, with extra time, a new step or a new way of working,
   while what they get still comes out right? It's `inconvenient`.
4. Otherwise, nothing anyone relies on changes, and it's `negligible`. A
   decision that would be `negligible`, `unlikely` and `few` is usually one
   with no ratings at all.

**Likelihood** has no year: it's how likely the answer is to mean changing
what the software does, whenever it's given.

| Likelihood | The test                                                                           |
| ---------- | ---------------------------------------------------------------------------------- |
| `certain`  | Whatever the answer, what it does now changes, such as a placeholder or a stopgap. |
| `expected` | You'd bet the answer changes what it does now.                                     |
| `possible` | It could go either way.                                                            |
| `unlikely` | You'd expect the answer to confirm what it does now.                               |

**Reach** is a gap's, of the people the change would reach.

Like a gap's, the ratings are about what the change could do, never lowered
or raised for the levels of what it counts on. A decision on a Prototype is
rated, and scores, as it would on GA. One only on drafts counts toward no
exposure, since nobody relies on a draft yet.

### Where it counts

A decision is scored on every capability the docs it's on cover, each
counted once:

| On                          | Counts on                                                                                                              |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [Capability](capability.md) | Itself                                                                                                                 |
| [Feature](feature.md)       | Its capabilities                                                                                                       |
| [Area](area.md)             | The capabilities in its features                                                                                       |
| [Persona](persona.md)       | The capabilities they use                                                                                              |
| [Problem](problem.md)       | The capabilities solving it                                                                                            |
| [Constraint](constraint.md) | The capabilities it bears on: those following it, following a rule that respects it or relying on a component that does, or applied to by a mechanism that does |
| [Component](component.md)   | The capabilities relying on it                                                                                         |
| [Mechanism](mechanism.md)   | Every capability it applies to                                                                                         |

On a capability it's on, or one built on what it's on, an outcome it
affects that the capability's level expects is unmet, rated or not: whether
it's met isn't settled, so nobody can vouch for it yet, and the capability
earns none of its share of [maturity](maturity.md#what-a-capability-earns).

A rated decision counts in [exposure](exposure.md)
beside gaps, so answering it can be one of the
[steps](../capabilities/find-the-next-step.md) that would
make something more ready.

## What it affects

What a decision [affects](gap.md#affects) is the
[stability rubric](rubric.md) outcomes it leaves open: whether to meet one,
or whether it applies, isn't settled, so it's unmet until it's answered, as
above. Its risk comes from its own ratings alone.

A decision affects nothing else: the docs it's on are already what it's
about, and it's never about the same thing as a gap or a tradeoff.

## Never a gap or tradeoff too

A decision, a gap and a tradeoff are three answers to one question, whether
the software should do something: not sure, yes and it doesn't, or no by
choice. So one thing is only ever one of them, as
[one thing, one doc](doc.md#one-thing-one-doc) lays out:

- **If it's settled the software should, it's a gap**, and what's still
  unsure about how to close it goes in the gap's body: every answer closes
  the same gap. A decision about how is for something the software already
  does, which people rely on now, or for a draft capability.
- **If it's settled the software shouldn't, it's a tradeoff.** A tradeoff
  someone questions is deleted, and becomes the decision, whose body says
  what the choice is now.

Writing both would count what's at stake twice, once as what falls short
and once as the answer changing it, though only one can happen.

## Lifecycle

A decision has no state: every decision written down is open, and shows
with the gaps as what's open. Once it's answered, it's deleted, and git has its history. Its answer
is written where it belongs, as whatever it became, written as any other
is, with no link back to the question.

One answer can become several things, such as a capability and a gap for
what its first version leaves out. What it can become stays on the decision's
side:

- **A product decision**: rules, concepts, capabilities, features, problems,
  personas, constraints, and product gaps or tradeoffs.
- **A technical decision**: mechanisms, components, and technical gaps or
  tradeoffs.

Product docs never link to technical docs, and a question whose answer is a
mechanism or component is about how it's built, so it's a technical decision
in the first place.

## How it's written

An open decision is a doc whose `docqet` is `decision`, recommended in
`docqet/decisions/`. Its frontmatter, in order, is:

- **`docqet`** and **`id`**: its ID, one across the product, as a product
  doc's is, so its reference is `decision:<id>`. It's declared in one
  project, and its `on` names that project's components and mechanisms.
- **`name`**: what it's about, in a few words, such as `Early arrivals`.
- **`kind`**: `product` or `technical`.
- **`on`**: the docs its answer would change, one or more.
- **Optionally, `affects`**: the outcomes it leaves open.
- **Optionally, `impact`, `likelihood` and `reach`**: all three or none.
- **`question`**: the question itself, in a sentence or two of at most 200
  characters, like a description. A longer one is `invalid-frontmatter`.

Its body, if it has one, is anything more, such as the background, the
questions within it, and the options and what each would mean. A question written in another doc's body isn't counted as one.
On the [Guest stays area](../../examples/hotel-bookings/docqet/areas/guest-stays.md),
[`early-arrivals.md`](../../examples/hotel-bookings/docqet/decisions/early-arrivals.md):

```markdown
---
docqet: decision
id: early-arrivals
name: Early arrivals
kind: product
on: [area:guest-stays]
question: >-
  When a guest arrives before the room's usual check-in time, does their stay
  start that day, or is the night before part of it?
---
```

Another project of the product doesn't write it again: it's declared once,
as [product](product.md#declared-once) says.

On the [waitlist](../../examples/hotel-bookings/docqet/capabilities/waitlist.md),
a draft capability:

```yaml
docqet: decision
id: who-goes-first
name: Who goes first
kind: product
on: [capability:waitlist]
question: Whoever asked first, or whoever's stay fits the free nights best?
```

One question can be on several docs, such as one that both group bookings and
cancellations wait on:

```yaml
docqet: decision
id: cancelling-part-of-a-group
name: Cancelling part of a group
kind: product
on: [capability:group-bookings, capability:cancellations]
question: >-
  When some of a group's rooms are cancelled, are the rest still held at the
  group's rate?
```

None of those is rated, so none has risk. A rated one says what its answer
could change for the people relying on what's there now. On a group
bookings capability at Beta, where clerks book a block of rooms on one bill:

```yaml
docqet: decision
id: one-bill-or-one-each
name: One bill or one each
kind: product
on: [capability:group-bookings]
impact: damaging
likelihood: expected
reach: some
question: >-
  Does a group stay on one bill paid by its organiser, or does each guest pay
  for their own room?
```

It's one bill today. If each guest pays, bills organisers have already
settled were worked out on terms the answer reverses, so it's `damaging`.
Organisers keep asking for it, so you'd bet on the change: `expected`. Only
groups' guests are reached, so it's `some`. On Beta, it scores
4 × ¾ × ½ × 4 = 6, so 38, `tolerable`: OK to leave for now, but worth
answering, and answering it would raise readiness wherever group bookings
counts. The same question on a Prototype scores 3, so 14, `acceptable`.
