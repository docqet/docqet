---
docqet: concept
id: entry
name: Entry
description: >-
  One of the known things a concept names, such as card, a payment method.
  The concept says what the kind is, and its entries are which ones there are.
confused-with:
  - concept: "concept:concept"
    summary: >-
      what a word means. Payment method is a concept, and card is one of the
      things it names.
  - concept: "concept:capability"
    summary: >-
      something the product can do. Taking a deposit is a capability, and card
      is what it's taken with.
  - term: "What people add while using the software"
    summary: >-
      its data, such as a booking or room 204. Adding an entry is a decision
      about the product.
---

Entries are the other half of the product's language. A
[concept](concept.md) says what a kind of thing is, and its entries are the
known ones: the payment methods a hotel takes, or the topics a learning game
teaches. They're there so people can understand what's within a concept: what
each one takes in, how they relate to each other, and which
[capabilities](capability.md) use them.

Most products need none. They help when there are many of a kind, and people
ask where in the product each one comes up. Anything short of that is a list
in the body of the concept they are.

- **It's there to be read, not tracked.** Like a concept, it has no
  [stability level](stability-level.md), [maturity](maturity.md),
  [readiness](readiness.md) or [exposure](exposure.md), and no gap, tradeoff
  or open decision is on it. Those go on the capabilities that use it.
- **Adding one is a decision about the product**, made by its people, not by
  those using it.
- **It's a noun an action is about**, never an action. What people can do is a
  capability, which names the entries it uses.
- **The people served would choose it, or ask for it by name.** A vendor or
  service the software is built with, that they never choose, is in the
  technical docs.

## How it's written

An entry is a doc whose `docqet` is `entry`. Its frontmatter, in order, is
`docqet`, `id`, `name`, `description`, `is` and `within`:

- **`name`** is what people call it, without its kind: Card, not Card payment
  method.
- **`is`**, required, names the one concept that says what kind of thing it
  is.
- **`within`**, optional, names the one bigger entry it's part of, as addition
  is part of math. One that's only related, or comes first, isn't part of it.

Its body can say what it includes and leaves out, and list smaller things
that need no doc of their own.
[`card.md`](../../examples/hotel-billing/docqet/entries/card.md):

```markdown
---
docqet: entry
id: card
name: Card
description: Paying with a credit or debit card, at the desk or by link.
is: concept:payment-method
---
```

A capability names the entries it uses beside its concepts:

```yaml
uses: [concept:payment, entry:card]
```

## What relates to it

An entry never lists what uses it. That's worked out from its capabilities:
the [features](feature.md) they're in, and the
[initiatives](initiative.md) they're part of. An initiative's entries are
those its capabilities use. A bigger entry shows what uses the entries within
it too.
