---
docqet: concept
id: initiative
name: Initiative
description: >-
  A named body of work the product is taking on, so it can be seen on its own,
  such as the MVP, or what comes after it.
confused-with:
  - term: "Feature"
    summary: >-
      a lasting part of the product that a capability is in at most one of.
  - concept: "concept:area"
    summary: >-
      a lasting part of the product that groups features.
  - concept: "concept:release"
    summary: >-
      a named set of updates users are told about together, not work the team is taking on.
  - term: "Stability level"
    summary: >-
      how much a capability can be counted on.
---

Busy season is an initiative in Hotel Bookings: "handling full nights:
groups, a waitlist, and turning rooms over faster". Book rooms for a group
and Waitlist a guest, in Reservations, and Mark rooms clean, in
Housekeeping, are part of it,
and it's for the front desk clerk and the housekeeper.

- **It's work, not a part of the product.** A [feature](feature.md) is a part
  of the product for good, and owns its capabilities. An initiative groups capabilities for a
  stretch of work. Once that work no longer needs seeing on its own, its
  capabilities drop the link and the doc is deleted.
- **[Capabilities](capability.md) link to it**, and it links to the
  [personas](persona.md) its work is for. It lists no capabilities. Its
  features, areas, rules, [concepts](concept.md), [entries](entry.md), gaps and
  [problems](problem.md) are worked out from its capabilities: a problem is in
  it when one of its capabilities solves it, and a concept or an entry when one
  uses it.
- **It cuts across features and [areas](area.md)**, so like a persona it's
  written once for the whole product. A capability or persona can be part of
  several initiatives, or none.
- **Docqet shows everything, one initiative, or what's part of any
  initiative or of none.** Showing one, only its capabilities and personas
  show, and every number counts only those, the way showing only some
  projects does. A persona's readiness there counts only the initiative's
  capabilities they use. A capability can be used by a persona who isn't
  part of the initiative, and that persona doesn't show in it. Showing any,
  what's part of at least one initiative shows, with the personas any
  initiative is for. Showing none, what's part of no initiative shows, with
  the personas it serves and those no initiative is for, so together any and
  none show everything.
- **It has no [stability level](stability-level.md)**, the same as a feature,
  and no gap, tradeoff or open decision is on it, since they'd go with it
  once its work is done. It has a
  [maturity](maturity.md), an
  [exposure](exposure.md) and a
  [readiness](readiness.md), worked out from its
  capabilities.
- **It doesn't say when.** It has no dates and no order, just as a
  [gap](gap.md) doesn't say when it'll be closed.
- **It isn't a flag.** Being behind a flag is what Prototype and Alpha mean.
  An initiative says what body of work a capability belongs to. The two often
  line up, but neither implies the other.

## How it's written

An initiative is a doc whose `docqet` is `initiative`. Its frontmatter, in
order, is `docqet`, `id`, `name`, `description`, which say what the work is,
and `for`, optional, the personas its work is for, so showing it shows
only its people. Its body, optional, can say more, such as why the work is
being taken on, what it has to cover or reach, and what it leaves out. It's
deleted with the initiative, so what stays true once the work is done is said
in a concept, a rule or a capability instead. It's declared in one project of a product, and capabilities in any of
them name it in `included-in`.
[`busy-season.md`](../../examples/hotel-bookings/docqet/initiatives/busy-season.md):

```markdown
---
docqet: initiative
id: busy-season
name: Busy season
description: >-
  Handling full nights: groups, a waitlist, and turning rooms over faster.
for: [persona:front-desk-clerk, persona:housekeeper]
---
```

A capability says which initiatives it's part of with `included-in`:

```yaml
included-in: [initiative:busy-season]
```
