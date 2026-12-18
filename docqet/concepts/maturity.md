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
      maturity less what's at stake in the same capabilities, with its steps.
---

It's a percentage, derived from capabilities'
[stability levels](stability-level.md) and the expected outcomes they meet,
and nobody writes it down. It's for seeing where the work is heading. How
ready people can rely on it being, with what's at stake in its gaps taken
into account, is [readiness](readiness.md): maturity is readiness before
what's at stake, 100% less what's short of GA and the outcomes left
unmet.

Maturity says how close the work under way is to being stable and supported.
Higher means more of it is stable and supported: 75% or more, Established, is
healthy for most businesses. Each maturity falls in a [band](band.md), which
says what to expect from it.

## What it tells you

- **It's about the whole, not each part.** It's an indication, not a verdict.
  Before depending on something, check its [readiness](readiness.md).
- **New work shows by its share.** Starting a new capability lowers the
  maturity of what counts it, without anything having got worse: one new
  capability among ten moves it a tenth as much as one alone would.
- **Promoting always raises it**, as
  [promoting raises maturity and readiness](../rules/promoting-raises-readiness.md)
  says, by less where gaps or decisions leave the new level's outcomes
  unmet.
- **It isn't a finish line, and 100% isn't the goal.** 100% means everything
  under way is GA with every outcome met. Software that keeps growing
  usually has newer parts settling in, and stays Established as it does.

## How it's worked out

Each capability's level declares how far along it is, and its outcomes earn
it:

| Level     | Rise | Declared | Each outcome first expected there |
| --------- | ---- | -------- | --------------------------------- |
| Prototype | 15%  | 15%      | 1/6, of 6                         |
| Alpha     | 20%  | 35%      | 3.6%, of 16                       |
| Beta      | 25%  | 60%      | 1.5%, of 27                       |
| GA        | 40%  | 100%     | 1.7%, of 24                       |

### What a capability earns

As [maturity is earned](../rules/maturity-is-earned.md) says, a capability
earns what its level declares, less each unmet outcome's share of what's
left. An outcome's share is its level's rise, split evenly across every
[outcome](rubric.md) first expected at that level, out of what that level
declares:

- **An outcome is unmet** when a [gap](gap.md) or
  [open decision](open-decision.md) on the capability, or on what it's built
  on, [affects](gap.md#affects) it, rated or not. It earns nothing until
  that's closed or answered.
- **An outcome a [tradeoff](tradeoff.md) affects counts as met.** Someone
  weighed it and chose. So does one held on trust, and one the capability's
  level no longer expects.
- **The rules it follows count as one outcome**, "Holds to
  its rules" (`outcome:functionality/alpha/holds-its-rules`), first expected
  at Alpha. Nobody names it: it's unmet when a gap affects any rule
  the capability follows, or its [area](area.md#rules-every-feature-keeps-to)
  does, and costs its share once, however many
  there are. A tradeoff or decision can't affect a rule, so only a gap can
  leave it unmet.

An unmet outcome's share comes off what the capability's level declares, so
the same shortfall costs more the further along it is: "Holds to its rules"
unmet costs 1.25 points on Alpha, 2.1 on Beta and 3.6 on GA. A GA capability
with GA's recovery unmet earns 100% × (1 − 1.7%) = 98.3%. Each unmet outcome
takes only part of what's left, so nothing ever earns 0, and promoting
always earns something. What its level would give with every outcome met is
its declared maturity, shown beside what it earns. Readers draw the earned
one, as a ring, and the levels behind it as bars.

### Several capabilities

As [a roll-up's maturity is the average of its capabilities'](../rules/maturity-averages-capabilities.md)
says, several capabilities' maturity is the plain average of what each
earns, rounded to a whole percentage. What makes dependable work count for
more is what its level declares, 100% against a Prototype's 15%, not a
weight. Each capability counts once, however many projects build it, and
drafts are left out, since no work has started on them. As
[a roll-up is worked out from its capabilities alone](../rules/roll-ups-come-from-capabilities.md)
says, every maturity comes from the capabilities it counts, never from its
parts' figures, so the same capabilities read the same wherever they're
shown.

### A feature

Reservations has room booking at Beta, cancellations at Alpha, group bookings
at Prototype, and the waitlist as a draft. Their levels declare:

```text
(60 + 35 + 15) ÷ 3 ≈ 37%
```

Book a room's calendar needing a mouse and clashes logged as unknown leave
two of Beta's outcomes unmet, so it earns 58.2%, and late cancellations
refunded in full leave Cancel a booking not holding to its rules, so it
earns 33.8%. Reservations earns (58.2 + 33.8 + 15) ÷ 3 ≈ 36%, Emerging.
Without group bookings it would be 46%. Starting group bookings lowered it,
but nothing got worse: something new started.

### An area

An area's maturity is the average of the capabilities in its features,
directly. Shown on its own, Hotel Bookings puts Reservations' three and
Front desk's two, check-in at Beta earning 59.1% and check-out at GA
earning 98.3%, in Guest stays:

```text
(58.2 + 33.8 + 15 + 59.1 + 98.3) ÷ 5 ≈ 53%
```

That's Promising. Reservations (35.6%, three capabilities) and Front desk
(78.7%, two) give the same, each weighted by how many it counts. Property
has only Housekeeping's two Prototypes, so it's 15%, Experimental.

Check-out earns all but GA's recovery, left unmet by deployment's migrations
going only forward. Shown with Hotel Billing, check-out is still GA: Hotel
Billing contributes to it rather than declaring a level of its own, and its
part's gaps count on check-out, in [exposure](exposure.md), and in maturity
where they leave an outcome unmet.

### A project or a product

A project's maturity is the average of every started capability it shows,
in a feature or not. Hotel Bookings has eight, setting nightly rates among
them, which is in no feature yet:

```text
(58.2 + 33.8 + 15 + 59.1 + 98.3 + 15 + 15 + 15) ÷ 8 ≈ 39%
```

That's Emerging. Several projects shown together, such as a
[product's](product.md), have a maturity too, worked out from all their
capabilities the same way, as if they were one project. Showing only some
projects works out each feature's and area's maturity from the capabilities
those projects declare.

### A persona or an initiative

What a [persona](persona.md) uses has a maturity
worked out as a feature's is, from the capabilities they use, each
counted once. An [initiative's](initiative.md) is worked out the same
way, from the capabilities that list it.

Showing one initiative narrows every capability showing to its own, the way
showing only some projects does, so every maturity counts only those.
Showing what's part of any initiative, or of none, narrows them the same
way.

## How it's written

Nothing is written for it in a doc, and it isn't in
[state](state.md). Readers work out maturity and
bands, since a feature's capabilities can be declared in several projects.
