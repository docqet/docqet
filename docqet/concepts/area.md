---
docqet: concept
id: area
name: Area
description: >-
  A part of the product that groups the features belonging together, such as
  Guest stays or Billing. It's a plain grouping: it has no language of its
  own.
confused-with:
  - concept: "concept:feature"
    summary: >-
      a part of what the product offers, that someone comes to and would name. An area groups features, and offers nothing of its own.
  - concept: "concept:project"
    summary: >-
      a source of state, such as a repository or a package in one. An area can have features from several projects.
  - term: "A domain, or bounded context"
    summary: >-
      a part of the business with a language of its own, in domain-driven design's terms. Docqet keeps no language boundaries: a word that means two things is two concepts.
---

Guest stays is an area: "looking after guests from their booking to their
check-out", with Reservations and Front desk in it. Billing is another:
"charging guests for their stays, and getting paid", with Guest bills and
Payments.

- **It's named for the part of the business it serves**, not for an app, a
  service or a team: Guest stays, not "the guest app" or "the front-office
  suite".
- **It doesn't follow how the software is packaged.** Several
  [projects](project.md) can have features in one area, and one project can
  have features in several. Front desk is in Guest stays, with check-in from
  Hotel Bookings and settling the bill from Hotel Billing. Repackaging the
  software, or reorganizing the teams that build it, never creates, removes
  or splits an area.
- **Features name it.** A [feature](feature.md) says which area it's in, if
  any, and the area doesn't list them: its features are worked out. A feature
  in no area is allowed, and shows on its own.
- **It's one level.** An area holds features, never other areas.
- **It can follow product rules**, for all its features at once, as
  [rules every feature keeps to](#rules-every-feature-keeps-to) says. Most
  areas follow none.
- **It has no language of its own.** [Rules](rule.md) and
  [concepts](concept.md) aren't in an area, and each ID names one across the
  product. A word that means two things in two parts of the business is two
  concepts with different IDs, each saying it's easily confused with the
  other: the booking app's booking, "a guest's hold on one room for a stay",
  and billing's billed stay, "what a guest is charged for a stay".
- **Open decisions and tradeoffs can be on it**, about that part of the
  business as a whole. See [open decision](open-decision.md) and
  [tradeoff](tradeoff.md). A gap can't: a shortfall across an area is a gap
  on each of its capabilities that falls short, or a rule.
- **It provides value only through its features.** An area with no features
  is a part of the business the software doesn't serve yet.
- **It has no stability level.** It has a [maturity](maturity.md), worked
  out from its features, and a [readiness](readiness.md), from their
  capabilities.

## Rules every feature keeps to

Some rules are about every feature of an area, such as the design rules every
game in an arcade keeps to. The area says so once, in `follows`, and each of
its features keeps to them:

- **It's each feature as a whole that keeps to them**, not each of its
  capabilities. "A sound never plays alone" holds in a game as long as
  nothing in the game breaks it.
- **A feature added later keeps to them too**, with nothing more to write.
- **There's no opting out.** Where a rule doesn't bind some feature, either
  the exception is part of the rule, or the rule isn't the area's, and the
  capabilities it binds follow it.
- **A capability can still follow one of them itself**, where the rule is
  about that capability in particular. It doesn't have to.
- **Each feature has a [standing](rule.md#following-it-claims-it-holds) on
  each rule**, so a reader sees which features keep to which.

A rule that only some capabilities keep to is theirs to follow, as always.

## How it's written

An area is a doc whose `docqet` is `area`. Its frontmatter, in order, is
`docqet`, `id`, `name`, `description` and, optionally, `follows`, the product
rules every feature in it keeps to. Its body, if it has one, is
anything more about the part of the business. Its tradeoffs and decisions are
docs of their own that name it in `on`.
[`guest-stays.md`](../../examples/hotel-bookings/docqet/areas/guest-stays.md),
with the decision
[`early-arrivals`](../../examples/hotel-bookings/docqet/decisions/early-arrivals.md)
on it:

```markdown
---
docqet: area
id: guest-stays
name: Guest stays
description: Looking after guests from their booking to their check-out.
follows: [rule:no-double-booking]
---
```

A feature in any project of the product names it with
`within: area:guest-stays`, without declaring it again, as
[product](product.md#declared-once) says.
