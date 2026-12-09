---
docqet: concept
id: capability
name: Capability
description: >-
  The software's ability to produce one particular result, either by itself or
  by letting someone produce it, as part of a feature and of how it solves
  its problems.
confused-with:
  - concept: "concept:feature"
    summary: >-
      the part of the product a capability is in.
  - concept: "concept:problem"
    summary: >-
      the pain its feature is there to solve, which never names the software.
  - concept: "concept:rule"
    summary: >-
      a promise capabilities keep while they do their jobs, not a result.
  - term: "A step, screen or quality"
    summary: >-
      see [feature, capability or neither?](../areas/intent-as-code.md#feature-capability-or-neither)
---

Book a room is a capability of Reservations. Its result is a guest with a
room held for their stay. Cancel a booking is another, and its result is a
booking ended and the guest refunded what the policy allows.

## What it says

A capability is its name and its description.

**Its name is a verb phrase**: what someone can do in its feature, or what
the software does there, said as an imperative. Book a room, Cancel a
booking, Run the night audit. Its feature is the noun, the part of the
product it's in, and the capability is what's done there, so the two read
together: Reservations: Book a room.

| Not                    | But                                   | Because                                        |
| ---------------------- | ------------------------------------- | ---------------------------------------------- |
| Room booking           | Book a room                           | A noun names a thing; a capability is something done |
| Reservations           | Book a room, Cancel a booking         | Reservations is the feature they're in         |
| The booking screen     | Book a room                           | A screen is how it's delivered                 |
| Pick dates             | Book a room                           | Picking dates is a step toward the result      |
| Fast booking           | Book a room, with a gap if it's slow  | Being fast is a quality, not a result          |
| Manage bookings        | Book a room, Move a booking, Cancel a booking | Each action is a capability of its own  |

**Its description says in more detail how it's used**: who does it, what
they can do with it, and what they get. It's a sentence or two, in one of
these forms:

- **Who does what**: "Clerks book a free room for a guest's stay, picking
  the dates and seeing which rooms are free."
- **What can be done with it**: "Gaps can be viewed together, searched, and
  sorted by the risk they carry."
- **What the software does**: "The software reminds each guest of their stay
  the day before they arrive", or "The software closes each business day
  overnight."

It can add a condition that limits it, or to what end, when that
helps: "Clerks move a guest's bill to their company's account at check-out, so
the guest leaves without paying." It names the people it's about the way the
business does. It links any [initiatives](initiative.md) it's part of.

### Who uses it

It names the [personas](persona.md) who use it: those who take its action
themselves, such as the clerk who books a room. Someone who only gets its
result is served by it, not a user: the clerk who sees a room is ready is
served by the housekeeper marking it clean, and the guest reminded of their
stay by the reminder. One the software runs names none. A persona's [readiness](readiness.md) counts the
capabilities they use, and nothing else, so it says how ready what they
themselves rely on is.

Why it exists is its feature's: the [problems](problem.md) a feature solves
are solved by its capabilities together, so the feature
[says which it solves](feature.md#what-it-solves), and how. A capability
solves the problems of the claims that rely on it, every claim its feature
makes unless one names others in `through`, and it serves the
[personas](persona.md) who have them, whether they use it or not: posting
an update on a job serves the client reading it as well as the engineer who
posts it. It lists neither: `solves` or `personas` on a capability is a
mistake, and who uses it is a different thing, in `used-by`. One that solves nothing, because
it's in no feature or every `through` leaves it out, is shown as one, so the
reason it exists gets written down: `docqet check` reports it as an
advisory [finding](finding.md), which doesn't fail the check.

### What it doesn't do

What a capability doesn't do is said elsewhere:

- **What must always or never happen**, every time, is a [rule](rule.md) it
  follows: "a room can't be double-booked", or a
  [constraint](constraint.md), a rule from outside: "invoice numbers run in
  sequence".
- **What's missing for now** is a known [gap](gap.md): "the room calendar
  can't be used from the keyboard".
- **What it gives up on purpose** is a [tradeoff](tradeoff.md): "a booking
  holds one room, not several".
- **A whole result it doesn't produce yet** is another capability, as a draft
  until work starts on it: the waitlist, beside room booking.

The questions building it is meant to answer, most often while it's a
prototype, are [open decisions](open-decision.md): "Do groups want one booking
with many rooms, or many bookings linked together?"

### What else it includes

The other things people do with it, or the software does for them, when the
description doesn't show them, can be said in its body, each a sentence of its
own: "Clerks book a room for a guest on the phone, as they would at the desk." Each is the same action in another situation, never
another action, which is a capability of its own, and nothing else on it
says it:

- **It adds to the description**, and never says it again in other words. If
  the description shows everything, the capability includes nothing more.
- **It's something done, not a limit on doing it.** An item that says
  "only", "never", "can't", "without" or "before they can" is a limit, and
  goes where limits go. Ask: if the software did otherwise, would that be a
  bug, or better in some way we gave up for something we value more? A bug,
  in the business's words, is a [rule](rule.md): the capability lists it,
  writing it if there isn't one. Better, given up by choice, is a
  [tradeoff](tradeoff.md). One we mean to lift is a [gap](gap.md). Whichever it is, the item goes, so the limit is
  said once.
- **It's what, never how.** It says what people can do and what they get,
  never the screen, layout or code that delivers it. How it's shown or built
  is said in the body of the [component](component.md) that builds it.
- **It's this capability's.** What another capability does is said there, and
  not here as a pointer to it.

The body can also say how we'll know it does its job.

## What makes something a capability

Something is a capability when:

- **It produces a result of value on its own.** If it were the only thing that
  shipped, someone would be better off, or the software would get something
  done for them.
- **It's one action.** It's named for what someone does, or what the
  software does, and the steps toward it are part of it: seeing which rooms
  are free is part of booking one. Another action is another capability,
  even on the same thing: booking a room, moving a booking to new dates and
  cancelling one are three, never one called Manage bookings. Lumped
  together, they'd hide who does each, under which rules, and how ready each
  is. Adding, changing and removing something are usually three.
- **It can be depended on by itself.** People can rely on room booking while
  group bookings is still a prototype. That's why the stability level belongs
  to the capability and not to the feature.

## The unit of dependability

- **It's the only thing with a [stability level](stability-level.md).** When
  you need to know whether you can rely on something, you check the
  capability.
- **It has one level, however many projects build it.** It's declared in
  one project, with its level, and other projects
  [contribute](contribution.md) their part. Check-out is GA, as Hotel
  Bookings declares it. Hotel Billing's part, settling the bill, doesn't
  meet that yet, so Hotel Billing writes a [gap](gap.md) on check-out
  rather than a level of its own.
- **It's in at most one [feature](feature.md)**, which it names. A
  capability in no feature is allowed, and shows on its own.
- **It's what connects rules, concepts and code to the product.** A capability
  lists the rules it must follow and the [concepts](concept.md) it works with.
  Rules and concepts aren't the capability's own: other capabilities can list
  the same ones. It names no code: the [mechanisms](mechanism.md) that apply
  to it and the [components](component.md) that list it say where it's built.
- **It can depend on other capabilities**: those whose results it needs to
  deliver its own, so if one changed or stopped, it would too. Check-in
  depends on room booking, since there's no guest to check in without a
  booking. Sharing a feature, a concept, code, or a place in someone's
  journey isn't depending: check-out comes after check-in, but needs nothing
  from it. Nor is what every capability sits on, such as signing in, which
  is a [mechanism](mechanism.md) that applies to them all. From Alpha, a
  capability claims it depends on nothing less stable than itself, so one it
  depends on at a lower level is an
  [unstable dependency](risk.md#unstable-dependencies), with a risk that
  counts in its [exposure](exposure.md).
- **The product's known gaps are on capabilities**, and most of its
  tradeoffs and open decisions. Each is a doc of its own that names the
  capabilities it's on, and the capability lists none of them. The technical
  gaps of the mechanisms and components it relies on show on it too.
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
`within`, `used-by`, `included-in`, `follows`, `uses` and `depends-on`. `within`,
optional, names the feature it's in, `used-by` the personas who use it,
`follows` the [rules](rule.md) and
[constraints](constraint.md) it keeps to, in one list, `uses` the
concepts it uses, and `depends-on` the capabilities it depends on, in this
project or another of its product's. Its body, which can be left out, is for anything
more about what it does, such as what else it includes or how we'll know it
works. Its [gaps](gap.md), [tradeoffs](tradeoff.md) and
[open decisions](open-decision.md) are docs of their own, each naming it in
`on`, so it lists none of them.
[`room-booking.md`](../../examples/hotel-bookings/docqet/capabilities/room-booking.md),
with the gap
[`calendar-needs-a-mouse`](../../examples/hotel-bookings/docqet/gaps/calendar-needs-a-mouse.md)
and the tradeoff
[`one-room-per-booking`](../../examples/hotel-bookings/docqet/tradeoffs/one-room-per-booking.md)
on it:

```markdown
---
docqet: capability
id: room-booking
name: Book a room
description: Clerks book a free room for a guest's stay.
stability: beta
within: feature:reservations
used-by: [persona:front-desk-clerk]
follows:
  - rule:no-double-booking
  - rule:minimum-stay
  - rule:same-day-turnover
uses: [concept:booking, concept:room]
---

## Includes

- Clerks see which rooms are free for a stay.
- Clerks book a room for a guest on the phone, as they would at the desk.

## Success

- The front desk stops keeping the paper diary alongside the app.
```

A draft is written the same way, with `stability: draft`.
[`waitlist.md`](../../examples/hotel-bookings/docqet/capabilities/waitlist.md)
has its initiative and rules before any code exists, and Reservations names
it in `through` for the problem it's there to solve,
with the open decision
[`who-goes-first`](../../examples/hotel-bookings/docqet/decisions/who-goes-first.md)
on it:

```markdown
---
docqet: capability
id: waitlist
name: Waitlist a guest
description: >-
  Clerks put a guest on a waitlist when every room is taken, and offer them
  the first room that frees up for their stay.
stability: draft
within: feature:reservations
used-by: [persona:front-desk-clerk]
included-in: [initiative:busy-season]
follows: [rule:no-double-booking]
uses: [concept:booking, concept:room]
---
```
