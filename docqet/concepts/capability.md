---
docqet: concept
id: capability
name: Capability
description: >-
  The software's ability to produce one particular result, either by itself or
  by letting someone produce it, as part of a feature, solving part of one or
  more problems.
confused-with:
  - concept: "concept:feature"
    summary: >-
      the part of the product a capability is in.
  - concept: "concept:problem"
    summary: >-
      the pain a capability is there to solve, which never names the software.
  - concept: "concept:rule"
    summary: >-
      a promise capabilities keep while they do their jobs, not a result.
  - term: "A step, screen or quality"
    summary: >-
      see [feature, capability or neither?](../areas/authoring.md#feature-capability-or-neither)
---

Room booking is a capability of Reservations. Its result is a guest with a
room held for their stay. Cancellations is another, and its result is a
booking ended and the guest refunded what the policy allows.

## What it says

A capability is its name and its description. The description is one
sentence, in one of two forms:

- **Who does what**: "Clerks book a free room for a guest's stay."
- **What the software does**: "The software reminds each guest of their stay
  the day before they arrive", or "The software closes each business day
  overnight."

The sentence can add a condition that limits it, or to what end, when that
helps: "Clerks move a guest's bill to their company's account at check-out, so
the guest leaves without paying." It names the people it's about the way the
business does. The capability links the [problems](problem.md) it solves,
which is why it exists, and it serves the [personas](persona.md) who have
them. So the sentence reads on its own, and the links carry the exact list.
It also links any [initiatives](initiative.md) it's part of.

A capability that solves no problem yet is shown as one, so the reason it
exists gets written down: `docqet check` reports it as an advisory
[finding](finding.md), which doesn't fail the check, and it serves nobody
until it does. A capability never lists personas: who it serves is whoever
has the problems it solves, and a `personas` field on it is a mistake.

### What it doesn't do

What a capability doesn't do is said elsewhere:

- **What must always or never happen**, every time, is a [rule](rule.md) it
  follows: "a room can't be double-booked".
- **What's missing for now** is a known [gap](gap.md): "the room calendar
  can't be used from the keyboard".
- **What it does a certain way on purpose** is a [tradeoff](tradeoff.md): "a
  booking holds one room, not several".
- **A whole result it doesn't produce yet** is another capability, as a draft
  until work starts on it: the waitlist, beside room booking.

The questions building it is meant to answer, most often while it's a
prototype, are [open decisions](open-decision.md): "Do groups want one booking
with many rooms, or many bookings linked together?"

### What else it includes

The other things people do with it, or the software does for them, when the
description doesn't show them, can be said in its body, each a sentence of its
own: "Clerks move a booking to new dates." Each is something this capability
does that nothing else on it says:

- **It adds to the description**, and never says it again in other words. If
  the description shows everything, the capability includes nothing more.
- **It's something done, not a limit on doing it.** What must or can't
  happen is a rule, even when it's about one action. An item that says
  "only", "never", "can't", "without" or "before they can" is a rule in
  disguise: the capability lists that rule, writing it if there isn't one, and
  the item goes.
- **It's this capability's.** What another capability does is said there, and
  not here as a pointer to it.

The body can also say how we'll know it does its job.

## What makes something a capability

Something is a capability when:

- **It produces a result of value on its own.** If it were the only thing that
  shipped, someone would be better off, or the software would get something
  done for them.
- **Its result is distinct.** The actions that lead to the same result are
  part of one capability. Seeing which rooms are free, booking one, and moving
  a booking to new dates all lead to a guest with a room held for their stay,
  under the same rules. So they're all room booking. Cancelling leads to a
  different result under different rules, so it's a capability of its own.
- **It can be depended on by itself.** People can rely on room booking while
  group bookings is still a prototype. That's why the stability level belongs
  to the capability and not to the feature.

## The unit of dependability

- **It's the only thing with a [stability level](stability-level.md).** When
  you need to know whether you can rely on something, you check the
  capability.
- **It has a level in each project that builds part of it.** A capability
  built in several projects can be further along in one than another:
  check-out is GA in Hotel Bookings, where clerks check guests out, and
  Alpha in Hotel Billing, where settling the bill is still taking shape. Where they differ, its level in
  short is the lowest, since that's what you can count on everywhere.
- **It's in at most one [feature](feature.md)**, which it names. A
  capability in no feature is allowed, and shows on its own.
- **It's what connects rules, concepts and code to the product.** A capability
  lists the rules it must follow and the [concepts](concept.md) it works with.
  Rules and concepts aren't the capability's own: other capabilities can list
  the same ones. It names no code: the [mechanisms](mechanism.md) that apply
  to it and the [components](component.md) that list it say where it's built.
- **It holds the product's known gaps**, and most of its tradeoffs and open
  decisions. The technical gaps of the mechanisms and components it relies on
  show on it too.
- **It can be declared before it's started**, as a **draft**: what we intend
  the software to do, with no work done yet. The waitlist is a draft in
  Reservations. A missing capability is written down this way, so it has its
  people, rules and open decisions from the start.

## Lifecycle

Draft → Prototype → Alpha → Beta → GA

A draft becomes a Prototype when work on it starts. After that, it moves only
when someone decides to promote or demote it.

## How it's written

A capability is a doc whose `docqet` is `capability`. Its frontmatter, in
order, is `docqet`, `id`, `name`, `description`, `stability` (required),
`within`, `solves`, `included-in`, `follows`, `respects`, `uses`, `gaps`,
`tradeoffs` and `decisions`. `within`, optional, names the feature it's in,
`follows` the rules it follows, `respects` the
[constraints](constraint.md) it keeps to itself, and `uses` the concepts it
uses. Its body, which can be left out, is for
anything more about what it does, such as what else it includes or how we'll
know it works.
[`room-booking.md`](../../examples/hotel-bookings/docqet/capabilities/room-booking.md):

```markdown
---
docqet: capability
id: room-booking
name: Room booking
description: Clerks book a free room for a guest's stay.
stability: beta
within: feature:reservations
solves: [problem:room-given-to-two-guests]
follows:
  - rule:no-double-booking
  - rule:minimum-stay
  - rule:same-day-turnover
uses: [concept:booking, concept:room]
gaps:
  - id: calendar-needs-a-mouse
    name: Calendar needs a mouse
    affects:
      - outcome:usability/beta/everyone
    impact: blocking
    likelihood: certain
    reach: all
    description: >-
      The room calendar can't be used from the keyboard, so clerks need a
      mouse to pick dates.
tradeoffs:
  - id: one-room-per-booking
    name: One room per booking
    description: A booking holds one room, not several.
    benefit: >-
      Booking, changing and cancelling stay simple: each booking is one room
      for one stay.
    drawback: >-
      A family that needs two rooms makes two bookings. Group bookings is
      where several rooms under one name is being explored.
---

## Includes

- Clerks see which rooms are free for a stay.
- Clerks move a booking to new dates.

## Success

- The front desk stops keeping the paper diary alongside the app.
```

A draft is written the same way, with `stability: draft`.
[`waitlist.md`](../../examples/hotel-bookings/docqet/capabilities/waitlist.md)
has the problem it solves, its initiative, rules and an open decision before
any code exists:

```markdown
---
docqet: capability
id: waitlist
name: Waitlist
description: >-
  Clerks put a guest on a waitlist when every room is taken, and offer them
  the first room that frees up for their stay.
stability: draft
within: feature:reservations
solves: [problem:full-nights-turn-guests-away]
included-in: [initiative:busy-season]
follows: [rule:no-double-booking]
uses: [concept:booking, concept:room]
decisions:
  - id: who-goes-first
    topic: Who goes first
    question: Whoever asked first, or whoever's stay fits the free nights best?
---
```
