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
and its [gaps](gap.md), rated [open decisions](open-decision.md) and their
[risk](risk.md). Nobody writes it down.

Readiness is the [maturity](maturity.md) of some capabilities less what
their [exposure](exposure.md) puts at stake: how far along the work is, less
what the gaps and decisions still open on it could cost.

Exposure is on [risk's](risk.md#how-its-worked-out) log scale, so it isn't a
share of anything yet. It's turned back first, into the raw score it stands
for, from the least there is, 2, to the most, 36, and that share is what's
taken off:

```text
at stake  = (2 × 18 ^ (exposure ÷ 100) − 2) ÷ 34
readiness = maturity × (1 − at stake)
```

So each verdict takes off what it says: an `acceptable` exposure, fine to
leave open, takes off at most 9%, a `tolerable` one from 9% to 35%, and an
`unacceptable` one from 35% up to all of it:

| Exposure | 0  | 24 | 32 | 48  | 59  | 66  | 84  | 100  |
| -------- | -- | -- | -- | --- | --- | --- | --- | ---- |
| At stake | 0% | 6% | 9% | 18% | 26% | 34% | 61% | 100% |

A feature 60% mature with an exposure of 59, `tolerable`, has 26% at stake,
and is 44% ready. Both are worked out from the same capabilities, each
counted once, at its level, with the same weights and drafts left out, so
readiness can be read from the two numbers shown beside it, and what's at
stake from the exposure.

Taking off the exposure itself would treat a log scale as a share: one
negligible gap on a Beta capability, at 24, would take off a quarter of it,
and a Beta capability with only acceptable gaps could never be Viable.
Undoing the scale makes what's taken off proportional to what's at stake,
as an expected value is, without inventing a curve.

For an area, a project or a product, that's the maturity of its
capabilities themselves, each weighted by its level, not the area's or
project's own [maturity](maturity.md), which weighs features by their
bands. The two can differ: Hotel Bookings is 60% mature, but its readiness
counts its capabilities' 52%.

Gaps and rated open decisions lower it through each capability's exposure,
the riskiest on each most. Impact, likelihood, reach,
stability and broken claims all come in through exposure, so an acceptable
gap or decision barely lowers readiness, a tolerable one lowers it a little,
and an unacceptable one a lot. A
gap lowers it because something falls short; a decision because its answer
could change what people rely on. A decision with no ratings doesn't lower
it.

## What it counts

| Readiness of                                        | Counts                                 |
| --------------------------------------------------- | -------------------------------------- |
| A capability                                        | Itself                                 |
| A feature                                           | Its capabilities                       |
| An area                                             | The capabilities in its features       |
| A project, a product, or several projects shown     | Every capability showing               |
| A problem                                           | Every capability that solves it: those the features solving it rely on |
| A persona                                           | Every capability that serves them      |
| A feature, for a persona                            | The capabilities in it that serve them |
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
  maturity, and can raise exposure where a gap or decision breaks a claim
  the new level makes.
- **Promoting several**: every capability in a feature or an area, where
  that's more than one, each to its own next level, the same way.
- **Closing** a gap, which takes its risk out of the exposure of every
  capability it's on.
- **Answering** a rated decision, the same way.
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

Only what would raise it is listed. A gap or decision scored 0 everywhere
raises nothing, so it isn't one, nor is a lesser one where the riskiest is
already at the top of its band, and a decision with no ratings never is.
One on several capabilities is one step, counting all of them.

There's no finish line. Software that keeps growing is never done, and an
step says what could be done, not what has to be: whether it's
worth doing, and when to stop, is for people to judge. Something with no
steps shows none, without saying it's done. Drafts are listed as
not started.

## Reading it

- **It's a recommendation, not a verdict.** A persona at 60% who can do
  without the one capability whose gaps put most at stake can start using
  the rest. That's for people to judge.
- **Promoting can lower it.** A capability's level counts for more once
  promoted, but where its gaps break a claim the new level makes, its
  exposure goes up too, and can outweigh it. That's what's at stake going
  up.
- **New work lowers it a little.** A new capability at Prototype weighs
  least, so starting one lowers readiness slightly without taking it away:
  five GA capabilities with no gaps and a new Prototype are 95%.
- **It's as good as what's written down.** A gap nobody wrote, or rated too
  low, leaves a capability counting in full. We live with that.

## Example

In Hotel Bookings, the front desk clerk has room booking and check-in at
Beta, cancellations at Alpha, check-out at GA, and group bookings and room
status at Prototype, so what serves them is 59% mature:

```text
(60 × 4 + 60 × 4 + 35 × 3 + 100 × 6 + 15 × 2 + 15 × 2) ÷ 21 = 1245 ÷ 21 ≈ 59%
```

Each capability's exposure is led by its riskiest gap, with the rest filling
its verdict's band. Deployment's migrations going only forward, damaging but
possible, is on all six, and scores more the higher the level, most on
check-out at GA, where it breaks GA's claim of recovery:

```text
room booking    84  calendar needs a mouse, blocking, breaks Beta's claim, 70; migrations, 48
cancellations   66  late cancellations refunded in full, damaging, breaks a rule, 66; migrations, 38
check-in        48  migrations
check-out       76  migrations, which breaks GA's claim of recovery
group bookings  24  migrations
room status     24  migrations

exposure        (84 × 4 + 66 × 3 + 48 × 4 + 76 × 6 + 24 × 2 + 24 × 2) ÷ 21 ≈ 61
at stake        (2 × 18 ^ 0.61 − 2) ÷ 34 ≈ 28%
readiness       59% × (1 − 28%) ≈ 43%
```

That's Partial. Its steps one at a time, most first, are:

```text
 +14%  close deployment's migrations-only-go-forward   exposure 61 → 23, on 6, makes it Viable
  +4%  close calendar-needs-a-mouse                    exposure 61 → 54
  +3%  room booking reaching GA                        maturity 59% → 70%, exposure 66
  +3%  check-in reaching GA                            maturity 59% → 70%, exposure 67
  +2%  close late-cancellations-refunded-in-full       exposure 61 → 57
 +<1%  group bookings reaching Alpha                   maturity 59% → 60%, exposure 61
 +<1%  room status reaching Alpha                      maturity 59% → 60%, exposure 61
```

Closing deployment's gap counts on all six capabilities. Reaching GA raises
exposure as well as maturity, since deployment's gap breaks GA's claim of
recovery, but for room booking and check-in it raises maturity more. For
cancellations reaching Beta, where late cancellations break a rule, it
raises exposure more than maturity, so that isn't a step. Closing
deployment's gap and the calendar's together would leave an exposure of 9,
from late cancellations, and make it 58%, Viable.

Across Hotel, the manager, whom Hotel Bookings declares, has eight
capabilities from both projects, from cancellations and city tax at Alpha to
night audit, extra charges and check-out at GA: 76% mature, less what's open
on them across both projects. Hotel Billing's night auditor has only night
audit, at GA, with no gaps, so they're 100%, Ready.

## How it's written

Nothing is written for it, and it isn't in
[state](state.md): readers work it out, since it
depends on [risk](risk.md), which needs projects put together: another
project's gaps can be on a capability, and its components can serve it.
