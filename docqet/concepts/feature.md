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
- **Its problems are its capabilities'.** It solves no
  [problem](problem.md) of its own: one problem often needs capabilities in
  several features, so a feature's problems are those its capabilities solve.
- **It's in at most one [area](area.md)**, which it names. One in none is
  allowed, and shows on its own. Reservations and Front desk are in Guest
  stays.
- **It can have capabilities from several projects.** Each project that
  writes a doc of the feature contributes to it. Front desk has check-in and
  check-out from Hotel Bookings, and settling the bill at check-out from
  Hotel Billing.
- **It has no stability level.** Each of its capabilities has its own. It has
  a [maturity](maturity.md), how far along it is, and
  a [readiness](readiness.md), how ready people can
  rely on it being, both worked out from its capabilities. Nobody writes them
  down.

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
`docqet`, `id`, `name`, `description` and `within`. `within`, optional,
names the area it's in. Its body, if it has one, is anything more about what
it offers. Its [tradeoffs](tradeoff.md) and
[open decisions](open-decision.md) are docs of their own that name it in
`on`.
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
---
```

Book a room, Cancel a booking, Book rooms for a group and Waitlist a guest each name it
with `within: feature:reservations`. A feature lists no capabilities, no
rules, and no tradeoffs or decisions: its rules are the ones its
capabilities follow. Its maturity and
readiness are worked out, never written here.
