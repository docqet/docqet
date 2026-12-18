---
docqet: concept
id: feature
name: Feature
description: >-
  A part of what the software offers its users or the business, with an
  identity that lasts: the part of the software someone comes to, and would
  name.
confused-with:
  - concept: "concept:capability"
    summary: >-
      one result the feature produces. The part of the software someone comes to is a feature; what they get done while they're there is a capability.
  - concept: "concept:problem"
    summary: >-
      why someone needs the software at all, said without naming it. A feature is part of the answer.
  - concept: "concept:area"
    summary: >-
      a grouping of features. A feature is in at most one area, and offers something itself; an area offers nothing but its features.
---

Reservations is a feature: "taking bookings and handling changes to them,
before the guest arrives". So is Housekeeping: "keeping rooms ready for the
next guest".

- **It's named with a noun**: the part of the product it is, the concept or
  job people know it by. Reservations, Housekeeping, Payments. Not a verb
  phrase, such as "Take bookings", which is one of its
  [capabilities](capability.md), and not how it's delivered, such as "the
  booking screen" or "the bookings service".
- **It provides value only through its [capabilities](capability.md).** The
  feature is the part of the product, and its capabilities are what the
  software can do in it, such as cancelling a booking. Each capability names
  its feature, and the feature lists none: its capabilities are worked out.
  A feature with no capabilities is a part the software doesn't have yet.
- **It keeps its identity** as its capabilities and implementation come, go
  and change. Adding group bookings means Reservations offers more. It's
  still Reservations.
- **A capability is in at most one feature.** One in none is allowed, and
  shows on its own.
- **What it won't do is a [tradeoff](tradeoff.md) on it**: a capability we've
  decided never to build. Reservations takes bookings at the front desk, not
  from online travel agencies.
- **What it should do but doesn't yet is a draft capability**, never a gap on
  the feature. The waitlist is a draft in Reservations.
- **It says which [problems](problem.md) it solves**, and how. A problem
  is solved by a feature as a whole: recording gaps, marking them in code
  and viewing them answer a problem together, and none of them does on its
  own. One problem often needs several features, each solving part of it.
  [What it solves](#what-it-solves) says more.
- **It serves the [personas](persona.md) who have the problems it solves.**
  Nobody lists a feature's personas.
- **It's in at most one [area](area.md)**, which it names. One in none is
  allowed, and shows on its own. Reservations and Front desk are in Guest
  stays.
- **It can have capabilities from several projects.** It's declared in
  one, and a capability in any project of the product names it in `within`.
  Front desk has check-in and check-out from Hotel Bookings, and Hotel
  Billing's part of check-out, settling the bill, is a
  [contribution](contribution.md) to that capability.
- **It has no stability level.** Each of its capabilities has its own. It has
  a [maturity](maturity.md), how far along it is, and
  a [readiness](readiness.md), how ready people can
  rely on it being, both worked out from its capabilities. Nobody writes them
  down.

## What it solves

Each problem a feature solves is a claim: the problem, and optionally how
the feature solves it and which of its capabilities the answer relies on.

- **`how`** is a sentence saying how the feature solves the problem: "Clerks
  see every night of a stay at once before they book a room." It's what a
  reader of the problem sees beside the feature, so several features
  solving one problem read as one answer, each doing its part.
- **`through`** names the capabilities the answer relies on, when it's not
  all of them: the one that answers the problem, and those it needs.
  Reservations solves full nights turning guests away through Waitlist a
  guest and Book a room, since a waitlisted guest is offered a room by
  booking it. Cancelling a booking and booking for a group play no part.

Which capabilities a claim relies on decides which capabilities solve the
problem, and so whose [readiness](readiness.md) it counts:

- **Without `through`, every capability in the feature.** A feature's
  capabilities are parts of one answer, so the problem is only as solved as
  all of them are. Drafts are left out of readiness, as always, so planning
  more for a feature doesn't make what it already solves look less ready.
- **With `through`, the capabilities it names.** While any of them is a
  draft, the claim waits on its drafts, and only they solve the problem: an
  answer that needs something not started yet isn't an answer. The waitlist
  is a draft, so full nights shows as waiting on it, not as solved by Book a
  room.

A capability solves the problems of the claims that rely on it, and serves
their personas. It's in every claim its feature makes without `through`, so
a capability that no claim relies on, in a feature that solves something,
was left out of every `through`. A capability in no feature solves nothing.
A feature that solves no problem yet, in any project, is shown as one, so
the reason it exists gets written down, or it's taken out if nothing needs
it: `docqet check` reports it as an advisory [finding](finding.md), and it
serves nobody until it does.

A feature is declared in one project, and says what it solves with any
project's capabilities. Front desk, which Hotel Bookings declares, solves
guests leaving owing through check-out, and settling up holding guests up,
a problem Hotel Billing declares, through check-out too, with Hotel
Billing's part of it.

## Feature or capability

To tell them apart, ask whether the work produces a new result in a part of
the product that's already there, or gives the product a part it didn't
have. The first is a capability of that feature, and the second is a new
feature. Work that only changes how something is built is
neither. Their names show the difference: a feature is a noun, the part
someone comes to, such as Reservations, and a capability is a verb phrase,
what they can do there, such as Book a room or Cancel a booking. The full test is in
[feature, capability or neither?](../areas/intent-as-code.md#feature-capability-or-neither)

## How it's written

A feature is a doc whose `docqet` is `feature`. Its frontmatter, in order, is
`docqet`, `id`, `name`, `description`, `within` and `solves`:

- **`within`**, optional, names the area it's in.
- **`solves`**, optional, lists the problems it solves. Each is a
  mapping with `problem`, the problem it solves, and optionally `how` and
  `through`, or just the problem's reference when there's nothing more to
  say. `through` names capabilities in this feature.

Its body, if it has one, is anything more about what it offers. Its
[tradeoffs](tradeoff.md) and [open decisions](open-decision.md) are docs of
their own that name it in `on`.
[`reservations.md`](../../examples/hotel-bookings/docqet/features/reservations.md),
with the tradeoff
[`front-desk-bookings-only`](../../examples/hotel-bookings/docqet/tradeoffs/front-desk-bookings-only.md)
on it:

```markdown
---
docqet: feature
id: reservations
name: Reservations
description: Taking bookings and handling changes to them, before the guest arrives.
within: area:guest-stays
solves:
  - problem: problem:room-given-to-two-guests
    how: Clerks see every night of a stay at once before they book a room.
    through: [capability:room-booking]
  - problem: problem:late-cancellations-leave-rooms-empty
    how: >-
      A late cancellation is charged what the policy allows, and its room can
      be booked again at once.
    through: [capability:cancellations, capability:room-booking]
  - problem: problem:groups-hard-to-keep-together
    how: A group's rooms are booked, and changed, together under one name.
    through: [capability:group-bookings, capability:room-booking]
  - problem: problem:full-nights-turn-guests-away
    how: >-
      Clerks waitlist a guest when every room is taken, and book them the
      first room that frees up.
    through: [capability:waitlist, capability:room-booking]
---
```

Book a room, Cancel a booking, Book rooms for a group and Waitlist a guest each name it
with `within: feature:reservations`. A feature lists no capabilities, no
rules, and no tradeoffs or decisions: its rules are the ones its
capabilities follow, and those its [area](area.md#rules-every-feature-keeps-to)
follows for every feature in it. Its maturity and
readiness are worked out, never written here.
