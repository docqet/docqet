---
docqet: concept
id: readiness
name: Readiness
description: >-
  Whether people can rely on the software today: how far along it is, less
  what the known problems could cost them. It's our recommendation, from the
  engineering judgement written down beside it.
confused-with:
  - concept: "concept:maturity"
    summary: >-
      how far along the work is, for planning. Readiness is maturity less the exposure.
  - concept: "concept:stability-level"
    summary: >-
      how much people can depend on one capability, declared.
  - concept: "concept:exposure"
    summary: >-
      what the open gaps and rated decisions put at stake. Readiness takes it off maturity.
---

That judgement is each capability's [stability level](stability-level.md),
the expected outcomes its [gaps](gap.md) and
[open decisions](open-decision.md) leave unmet, and the [risk](risk.md) of
those that are rated. Nobody writes it down.

Readiness is the [maturity](maturity.md) of some capabilities less what
their [exposure](exposure.md) puts at stake: how far along the work is, less
what the gaps and decisions still open on it could cost. As
[readiness is maturity less what's at stake](../rules/readiness-is-maturity-less-at-stake.md)
says:

```text
at stake  = (exposure ÷ 100)²
readiness = maturity × (1 − at stake)
```

So each verdict takes off what it says: an `acceptable` exposure, fine to
leave open, takes off at most 11%, a `tolerable` one from 11% to 44%, and an
`unacceptable` one from 44% up to all of it:

| Exposure | 0  | 20 | 32  | 50  | 66  | 70  | 85  | 100  |
| -------- | -- | -- | --- | --- | --- | --- | --- | ---- |
| At stake | 0% | 4% | 10% | 25% | 44% | 49% | 72% | 100% |

A feature 60% mature with an exposure of 50, `tolerable`, has 25% at stake,
and is 45% ready. Both are worked out from the same capabilities, each
counted once, at its level, with the same weights and drafts left out, so
readiness can be read from the two numbers shown beside it, and what's at
stake from the exposure.

For an area, a project or a product, that's the maturity of its
capabilities themselves, each weighted by its level, not the area's or
project's own [maturity](maturity.md), which weighs features by their
bands. The two can differ.

Gaps and open decisions lower it two ways, each counted once:

- **Through maturity**, by each expected outcome they leave unmet, rated or
  not. A tradeoff never does: someone chose it.
- **Through exposure**, by what the rated ones could do, from their impact,
  likelihood and reach alone, the riskiest on each capability most. An
  acceptable gap or decision barely lowers it, a tolerable one a little,
  and an unacceptable one a lot.

A gap lowers it because something falls short; a decision because its
answer could change what people rely on.

## What it counts

| Readiness of                                        | Counts                                 |
| --------------------------------------------------- | -------------------------------------- |
| A capability                                        | Itself                                 |
| A feature                                           | Its capabilities                       |
| An area                                             | The capabilities in its features       |
| A project, a product, or several projects shown     | Every capability showing               |
| A problem                                           | Every capability that solves it: those the features solving it rely on |
| A persona                                           | Every capability they use              |
| A feature, for a persona                            | The capabilities in it they use        |
| An initiative                                       | Every capability that lists it         |

Showing one [initiative](initiative.md) narrows every
capability showing to its own, the way showing only some projects does, so
every readiness counts only those.

## Its quarters

Something with no started capabilities has no readiness. Otherwise it falls
in a quarter of its own, named for what it recommends, so it's never
mistaken for maturity.

| Readiness | From | What it recommends                                                                        |
| --------- | ---- | ----------------------------------------------------------------------------------------- |
| Unready   | 0%   | Most of what they need is still being explored, or what's open on it puts a lot at stake. |
| Partial   | 25%  | Some of it can be used, but much of what they need is still taking shape.                 |
| Viable    | 50%  | Enough is settled for them to rely on day to day.                                         |
| Ready     | 75%  | What they need is mostly stable, and little is at stake in what's still open.             |

The quarter comes from the percentage alone. An unacceptable gap or
decision lowers it a lot, through exposure, but doesn't cap it.

## Its steps

Readers show with it what would raise it, and by how much, most first:
its [steps](../capabilities/find-the-next-step.md). Each is one thing
that could be done:

- **Promoting** a started capability to its next level, which raises
  maturity by the outcomes the new level expects that nothing leaves
  unmet. Across several capabilities it weighs the promoted one more, so
  what's open on it counts for more too.
- **Promoting several**: every capability in a feature or an area, where
  that's more than one, each to its own next level, the same way.
- **Closing** a gap, which takes its risk out of the exposure of every
  capability it's on, and gives back the outcomes it left unmet.
- **Answering** a decision, the same way. One with no ratings is a step
  only where it leaves an outcome unmet.
- **Closing or answering several**: every gap, or every decision, that's a
  step in a feature or an area, where that's more than one, all at once.

One capability among many moves readiness little, so readers group
steps by kind, gaps, promotions and decisions, and roll them up by part,
one level below what they're of: a product's or project's areas; an
area's, persona's or initiative's features; a feature's capabilities; and
a capability's own steps. A part's steps of one kind are one step, all of
them done at once, and a part with one of a kind shows that one. A gap or
decision on capabilities in more than one part stays a step of its own.

Three features of ten capabilities each, all at Prototype with no gaps, are
15% ready. Promoting any one capability adds about 1%:

```text
(29 × 15 × 2 + 35 × 3) ÷ (29 × 2 + 3) = 975 ÷ 61 ≈ 16%
```

So each feature shows one promotion, its ten to Alpha, which would make it
24%, adding 9%, rather than ten that add about 1% each:

```text
(20 × 15 × 2 + 10 × 35 × 3) ÷ (20 × 2 + 10 × 3) = 1650 ÷ 70 ≈ 24%
```

What a rolled-up step adds is worked out with all of it done at once, not
added up, since steps overlap. Opening one looks into its part: its steps
one level down, each still adding what it adds to what was being looked
at, and so on down to the single steps.

Only what would raise it is listed. A gap or decision that leaves no
outcome unmet and puts nothing at stake isn't one, nor is a lesser one
where the riskiest is already at the top of its band. One on several
capabilities is one step, counting all of them.

There's no finish line. Software that keeps growing is never done, and an
step says what could be done, not what has to be: whether it's
worth doing, and when to stop, is for people to judge. Something with no
steps shows none, without saying it's done. Drafts are listed as
not started.

## Reading it

- **It's a recommendation, not a verdict.** A persona at 60% who can do
  without the one capability whose gaps put most at stake can start using
  the rest. That's for people to judge.
- **Promoting never lowers a capability's own.** A gap's risk is the same
  at every level, so promoting only adds what the new level earns, as
  [promoting never lowers readiness](../rules/promoting-never-lowers-readiness.md)
  says. Across several capabilities it can, for now: promoting one that's
  less mature than the rest, or with a lot open on it, weighs it more. That's
  [a known gap](../gaps/promoting-can-lower-a-roll-up.md).
- **New work lowers it a little.** A new capability at Prototype weighs
  least, so starting one lowers readiness slightly without taking it away:
  five GA capabilities with no gaps and a new Prototype are 95%.
- **It's as good as what's written down.** A gap nobody wrote, or rated too
  low, leaves a capability counting in full. We live with that.

## Example

In Hotel Bookings, the front desk clerk uses room booking and check-in at
Beta, cancellations at Alpha, check-out at GA, and group bookings at
Prototype. Room status serves them, since they see which rooms are ready
from it, but the housekeeper is who uses it, so it isn't counted. Their
levels would make them 64% mature:

```text
(60 × 4 + 60 × 4 + 35 × 3 + 100 × 6 + 15 × 2) ÷ 19 = 1215 ÷ 19 ≈ 64%
```

They earn 62.8%: deployment's migrations going only forward leave GA's
recovery unmet on check-out, and the calendar needing a mouse leaves one of
Beta's outcomes unmet on room booking.

Each capability's exposure is led by its riskiest gap, with the rest filling
its verdict's band. The migrations, damaging but possible, 50, are on all
five, the same on each:

```text
room booking    80   calendar needs a mouse, 70; migrations, 50; clashes logged as unknown, 20
cancellations  100   late cancellations refunded in full, 100; migrations, 50
check-in        51   migrations, 50; clashes logged as unknown, 20
check-out       50   migrations
group bookings  51   migrations, 50; clashes logged as unknown, 20

at stake        (63% × 4 + 100% × 3 + 26% × 4 + 25% × 6 + 26% × 2) ÷ 19 ≈ 45%, an exposure of 67
readiness       62.8% × (1 − 45%) ≈ 34%
```

That's Partial. Its steps one at a time, most first, are:

```text
 +11%  close deployment's migrations-only-go-forward   exposure 67 → 53, on 5, recovery met
  +7%  close late-cancellations-refunded-in-full       exposure 67 → 58
  +7%  check-in reaching GA                            maturity 63% → 73%
  +5%  close calendar-needs-a-mouse                    exposure 67 → 61
  +4%  room booking reaching GA                        maturity 63% → 73%
```

Closing deployment's gap counts on all five capabilities, and gives back
check-out's recovery. Promoting cancellations to Beta adds very little,
since all of it is at stake while late cancellations are refunded in full,
and Beta weighs it more.

## How it's written

Nothing is written for it, and it isn't in
[state](state.md): readers work it out, since it
depends on [risk](risk.md) and maturity, which need projects put together: another
project's gaps can be on a capability, and its components can serve it.
