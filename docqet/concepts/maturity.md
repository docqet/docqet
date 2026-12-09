---
docqet: concept
id: maturity
name: Maturity
description: >-
  How far along the work on a feature, an area, a project, an initiative, or
  what a persona uses is: what its capabilities earn of their stability
  levels, taken together.
confused-with:
  - concept: "concept:stability-level"
    summary: >-
      how much you can depend on one capability. Maturity is about the whole.
  - concept: "concept:exposure"
    summary: >-
      what the gaps open on the same capabilities put at stake. It's to risk what maturity is to stability.
  - concept: "concept:readiness"
    summary: >-
      maturity less the same capabilities' exposure, with its steps.
---

It's a percentage, derived from capabilities'
[stability levels](stability-level.md) and the expected outcomes they meet,
and nobody writes it down. It's for seeing where the work is heading. How
ready people can rely on it being, with what's at stake in its gaps taken
into account, is [readiness](readiness.md).

Maturity says how close the work under way is to being stable and supported.
Higher means more of it is stable and supported: 75% or more, Established, is
healthy for most businesses. Each maturity falls in a [band](band.md), which
says what to expect from it.

## What it tells you

- **It's about the whole, not each part.** It's an indication, not a verdict.
  Before depending on something, check its [readiness](readiness.md).
- **New work shows on its feature.** Starting a new capability lowers that
  feature's maturity, without anything having got worse. An established
  area moves only a little, because what's already stable counts most.
- **It isn't a finish line, and 100% isn't the goal.** 100% means everything
  under way is GA. Software that keeps growing usually has newer parts
  settling in, and stays Established as it does.

## How it's worked out

Each capability has a score for how far along it is, and a weight for how
much it counts. Its level declares the score, and its outcomes earn it:

| Level     | Rise | Declared score | Weight |
| --------- | ---- | -------------- | ------ |
| Prototype | 15%  | 15%            | 2      |
| Alpha     | 20%  | 35%            | 3      |
| Beta      | 25%  | 60%            | 4      |
| GA        | 40%  | 100%           | 6      |

### What a capability earns

As [maturity is earned](../rules/maturity-is-earned.md) says, each level's
rise is split evenly across the [outcomes](rubric.md) first expected at that
level that the capability's level still expects, and the capability earns
each outcome's share unless it's unmet:

- **An outcome is unmet** when a [gap](gap.md) or
  [open decision](open-decision.md) on the capability, or on what it's built
  on, [affects](gap.md#affects) it, rated or not. It earns nothing until
  that's closed or answered.
- **An outcome a [tradeoff](tradeoff.md) affects counts as met.** Someone
  weighed it and chose. So does one held on trust.
- **The rules and constraints it follows count as one outcome**, "Holds to
  its rules" (`outcome:functionality/alpha/holds-its-rules`), first expected
  at Alpha. Nobody names it: it's unmet when a gap affects any rule or
  constraint the capability follows, and costs its share once, however many
  there are. A tradeoff or decision can't affect a rule, so only a gap can
  leave it unmet.

So a GA capability with every outcome met earns 100%, and one with a gap
leaving GA's recovery unmet earns 100% less that outcome's share of GA's
40%. What its level would give with every outcome met is its declared
maturity, shown beside what it earns. Readers draw the earned one, as a
ring, and the levels behind it as bars.

As [roll-ups weigh by level](../rules/roll-ups-weigh-by-level.md) says, the
more stable a capability is, the more it counts: one GA capability counts
as much as 1.5 Betas, 2 Alphas or 3 Prototypes. That's enough that dependable
work lifts a feature, but not so much that a little of it carries a feature
that's mostly early work. Drafts are left out, since no work has started on
them.

### A feature

A feature's maturity is the weighted average of what its capabilities earn,
rounded to a whole percentage. Each capability counts once, at its level,
however many projects build it. Each score sits inside
its level's band, so a feature never shows as more mature than it is. A
feature with no capabilities but drafts has no maturity.

Reservations has room booking at Beta, cancellations at Alpha, group bookings
at Prototype, and the waitlist as a draft:

```text
(60 × 4 + 35 × 3 + 15 × 2) ÷ (4 + 3 + 2) = 375 ÷ 9 ≈ 42%
```

That's what its levels declare. Book a room's calendar needing a mouse
leaves one of Beta's outcomes unmet, so it earns 41%, Emerging. Without group bookings it would be 345 ÷ 7 ≈ 49%. Starting
group bookings lowered it, but nothing got worse: something new started.

### An area

An area's maturity is the weighted average of its features' maturities,
worked out the same way:

- **Each feature counts as a capability in its band would**, so an
  Established feature counts for a lot and an Experimental one for little,
  however many capabilities it has.
- **Features with no maturity don't count.**
- **An area with no feature that has a maturity has none.**
- **Each feature's maturity is rounded first**, to a whole percentage, and
  the area's average is rounded again.

Shown on its own, Hotel Bookings puts Reservations (41%, Emerging), which
weighs 3, and Front desk (83%, Established), which weighs 6, in Guest stays:

```text
(41 × 3 + 83 × 6) ÷ (3 + 6) = 621 ÷ 9 = 69%
```

That's Promising. Property has only Housekeeping, so it's 15%, Experimental.

Front desk's 83% counts check-in at Beta and check-out at GA, which earns
all but GA's recovery, left unmet by deployment's migrations going only
forward. Shown with Hotel Billing, check-out is still GA: Hotel Billing
contributes to it rather than declaring a level of its own, and its part's
gaps count on check-out, in [exposure](exposure.md), and in maturity where
they leave an outcome unmet.

### A project or a product

A project's maturity is worked out the same way from its features, each
rounded first. Hotel
Bookings has Reservations (41%), Front desk (83%) and Housekeeping (15%):

```text
(41 × 3 + 83 × 6 + 15 × 2) ÷ (3 + 6 + 2) = 651 ÷ 11 ≈ 59%
```

That's Promising. Several projects shown together, such as a
[product's](product.md), have a maturity too, worked out from all their
features the same way, as if they were one project. Showing only some
projects works out each feature's and area's maturity from the capabilities
those projects declare.

### A persona or an initiative

What a [persona](persona.md) uses has a maturity
worked out as a feature's is, from the capabilities they use, each
counted once, at its level. An
[initiative's](initiative.md) is worked out the same
way, from the capabilities that list it.

Showing one initiative narrows every capability showing to its own, the way
showing only some projects does, so every maturity counts only those.
Showing what's part of any initiative, or of none, narrows them the same
way.

## How it's written

Nothing is written for it in a doc, and it isn't in
[state](state.md). Readers work out maturity and
bands, since a feature's capabilities can be declared in several projects.
